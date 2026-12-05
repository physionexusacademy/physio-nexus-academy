/**
 * Schema snapshot + a database built only up to a given migration. Used to generate and to test the rollback scripts.
 * The snapshot is everything a rollback must put back: function bodies and permissions, tables, columns, constraints, indexes, triggers, row security, policies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, "../..");

/** The migrations in the order createDb() loads them (read from db.mjs so the two cannot drift). */
export function migrationOrder() {
  const src = fs.readFileSync(path.join(here, "db.mjs"), "utf8");
  const out = [];
  for (const m of src.matchAll(/supabase\/migrations\/([0-9A-Za-z_]+\.sql)/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}
export const TRIAL_MIGRATIONS = [
  "20261208120000_rehab_ai_gate.sql", "20261208130000_rehab_ai_config.sql", "20261208140000_rehab_study_baseline.sql",
  "20261209120000_rehab_trial_measures.sql", "20261210120000_rehab_trial_safety_flags.sql", "20261211120000_rehab_dp_assessment.sql",
];

/** A fresh database with the stub roles and every migration up to and including `last` (null = all). */
export async function dbUpTo(last) {
  const db = new PGlite();
  await db.waitReady;
  await db.exec(fs.readFileSync(path.join(here, "stub-supabase.sql"), "utf8"));
  for (const f of migrationOrder()) {
    await db.exec(fs.readFileSync(path.join(root, "supabase/migrations", f), "utf8"));
    if (f === last) break;
  }
  return db;
}

export async function snapshot(db) {
  const q = async (sql) => (await db.query(sql)).rows;
  const functions = {};
  for (const r of await q(`select p.oid::regprocedure::text as id, pg_get_functiondef(p.oid) as def, p.prosecdef as secdef,
        coalesce((select string_agg(distinct (case a.grantee when 0 then 'public' else a.grantee::regrole::text end) || ':' || a.privilege_type, ',' order by (case a.grantee when 0 then 'public' else a.grantee::regrole::text end) || ':' || a.privilege_type) from aclexplode(p.proacl) a), 'default') as acl
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`))
    functions[r.id] = { def: r.def, acl: r.acl, secdef: r.secdef };
  const tables = {};
  for (const t of await q(`select c.relname, c.relrowsecurity as rls, coalesce((select string_agg(distinct a.grantee::regrole::text || ':' || a.privilege_type, ',' order by a.grantee::regrole::text || ':' || a.privilege_type) from aclexplode(c.relacl) a where a.grantee <> c.relowner), 'default') as acl
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`)) {
    tables[t.relname] = { rls: t.rls, acl: t.acl, columns: {}, constraints: {}, indexes: {}, triggers: {}, policies: {} };
  }
  for (const c of await q(`select table_name, column_name, data_type, udt_name, is_nullable, column_default from information_schema.columns where table_schema = 'public' order by ordinal_position`))
    if (tables[c.table_name]) tables[c.table_name].columns[c.column_name] = { type: c.udt_name, notnull: c.is_nullable === "NO", default: c.column_default };
  for (const c of await q(`select c.relname as t, k.conname as n, pg_get_constraintdef(k.oid) as d from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r'`))
    if (tables[c.t]) tables[c.t].constraints[c.n] = c.d;
  for (const i of await q(`select tablename as t, indexname as n, indexdef as d from pg_indexes where schemaname = 'public'`))
    if (tables[i.t]) tables[i.t].indexes[i.n] = i.d;
  for (const g of await q(`select c.relname as t, g.tgname as n, pg_get_triggerdef(g.oid) as d from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and not g.tgisinternal`))
    if (tables[g.t]) tables[g.t].triggers[g.n] = g.d;
  for (const p of await q(`select tablename as t, policyname as n, cmd, roles::text as r, qual, with_check from pg_policies where schemaname = 'public'`))
    if (tables[p.t]) tables[p.t].policies[p.n] = `${p.cmd}|${p.r}|${p.qual}|${p.with_check}`;
  return { functions, tables };
}

export async function rowCount(db, table) {
  return Number((await db.query(`select count(*)::int as n from public.${table}`)).rows[0].n);
}
