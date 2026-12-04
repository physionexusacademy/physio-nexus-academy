/**
 * Writes supabase/rollbacks/<migration>.down.sql for each trial migration.
 * Method (no hand copying): build the database up to the migration before, snapshot it, apply the migration, snapshot again,
 * and write SQL that turns the second snapshot back into the first. validate-rollbacks-db.mjs then proves the round trip.
 */
import fs from "node:fs";
import path from "node:path";
import { dbUpTo, snapshot, migrationOrder, TRIAL_MIGRATIONS, root } from "./rehabverse-local/schema-snapshot.mjs";

const q = (s) => s.replace(/'/g, "''");
const idName = (id) => id.replace(/^[^.]*\./, "");   // public.f(args) -> f(args)

function aclSql(id, acl) {
  const out = [`revoke all on function public.${idName(id)} from public, anon, authenticated, service_role;`];
  if (acl === "default") { out.push(`grant execute on function public.${idName(id)} to public;`); return out; }
  for (const part of acl.split(",")) {
    const [who, priv] = part.split(":");
    if (priv === "EXECUTE" && who !== "postgres") out.push(`grant execute on function public.${idName(id)} to ${who};`);
  }
  return out;
}

async function build(file) {
  const order = migrationOrder();
  const prev = order[order.indexOf(file) - 1];
  const before = await snapshot(await dbUpTo(prev));
  const after = await snapshot(await dbUpTo(file));
  const down = [];
  const warn = [];
  const newTables = Object.keys(after.tables).filter((t) => !before.tables[t]);

  // 1. triggers: drop the new or changed ones first (they may point at functions we are about to drop)
  for (const [t, tb] of Object.entries(after.tables)) {
    if (!before.tables[t]) continue;
    for (const [n, d] of Object.entries(tb.triggers)) if (before.tables[t].triggers[n] !== d) down.push(`drop trigger if exists ${n} on public.${t};`);
  }
  // 2. policies, constraints, indexes on tables that already existed
  for (const [t, tb] of Object.entries(after.tables)) {
    const b = before.tables[t]; if (!b) continue;
    for (const [n, d] of Object.entries(tb.policies)) if (b.policies[n] !== d) down.push(`drop policy if exists "${n}" on public.${t};`);
    for (const [n, d] of Object.entries(tb.constraints)) if (b.constraints[n] !== d) down.push(`alter table public.${t} drop constraint if exists "${n}";`);
    for (const [n, d] of Object.entries(tb.indexes)) if (b.indexes[n] !== d && !tb.constraints[n]) down.push(`drop index if exists public."${n}";`);
  }
  // 3. new tables (data is lost: the guard at the top refuses unless the operator confirmed an export)
  for (const t of newTables) down.push(`drop table if exists public.${t} cascade;`);
  // 4. columns added to old tables
  for (const [t, tb] of Object.entries(after.tables)) {
    const b = before.tables[t]; if (!b) continue;
    for (const c of Object.keys(tb.columns)) if (!b.columns[c]) down.push(`alter table public.${t} drop column if exists ${c};`);
    for (const [c, def] of Object.entries(tb.columns)) {
      const old = b.columns[c]; if (!old) continue;
      if (old.type !== def.type) warn.push(`column ${t}.${c} changed type ${old.type} -> ${def.type}: write this step by hand`);
      if (old.default !== def.default) down.push(old.default === null ? `alter table public.${t} alter column ${c} drop default;` : `alter table public.${t} alter column ${c} set default ${old.default};`);
      if (old.notnull !== def.notnull) down.push(`alter table public.${t} alter column ${c} ${old.notnull ? "set" : "drop"} not null;`);
    }
    for (const c of Object.keys(b.columns)) if (!tb.columns[c]) warn.push(`column ${t}.${c} was removed by the migration: write this step by hand`);
  }
  // 5. functions: drop the ones that did not exist, restore old bodies and permissions for changed or removed ones
  const fnDrops = [], fnRestores = [];
  for (const id of Object.keys(after.functions)) if (!before.functions[id]) fnDrops.push(`drop function if exists public.${idName(id)};`);
  for (const [id, f] of Object.entries(before.functions)) {
    const a = after.functions[id];
    if (!a || a.def !== f.def || a.acl !== f.acl) {
      fnRestores.push(`${f.def.trim()};`);
      fnRestores.push(...aclSql(id, f.acl));
    }
  }
  down.push(...fnDrops);
  // 6. restore table-level things on old tables: constraints, indexes, policies that the migration changed or removed
  for (const [t, b] of Object.entries(before.tables)) {
    const a = after.tables[t]; if (!a) { warn.push(`table ${t} was removed by the migration: write this step by hand`); continue; }
    for (const [n, d] of Object.entries(b.constraints)) if (a.constraints[n] !== d) fnRestores.push(`alter table public.${t} add constraint "${n}" ${d};`);
    for (const [n, d] of Object.entries(b.indexes)) if (a.indexes[n] !== d && !b.constraints[n]) fnRestores.push(`${d};`);
    if (a.rls !== b.rls) fnRestores.push(`alter table public.${t} ${b.rls ? "enable" : "disable"} row level security;`);
  }
  down.push(...fnRestores);
  // 7. restore old triggers last (their functions exist again)
  for (const [t, b] of Object.entries(before.tables)) {
    const a = after.tables[t]; if (!a) continue;
    for (const [n, d] of Object.entries(b.triggers)) if (a.triggers[n] !== d) down.push(`${d};`);
  }

  const guard = newTables.length ? `do $guard$
declare t text; n bigint;
begin
  -- these tables are created by the migration; dropping them destroys what is in them
  foreach t in array array[${newTables.map((x) => `'${q(x)}'`).join(", ")}] loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I', t) into n;
      if n > 0 and coalesce(current_setting('rehab.confirm_data_loss', true), '') <> 'yes' then
        raise exception 'rollback refused: public.% holds % rows. Export them first (ROLLBACK_STEPS.md), then run: set rehab.confirm_data_loss = ''yes'';', t, n;
      end if;
    end if;
  end loop;
end
$guard$;
` : "";
  const header = `-- ROLLBACK for supabase/migrations/${file}
-- Generated by scripts/build-rollbacks.mjs from a before/after schema snapshot, and proved by scripts/validate-rollbacks-db.mjs.
-- Read ROLLBACK_STEPS.md first. Run the rollbacks in REVERSE order (newest migration first).
-- New tables created by the migration: ${newTables.length ? newTables.join(", ") : "none"} (their rows are lost: export first).
${warn.length ? warn.map((w) => `-- WARNING: ${w}`).join("\n") + "\n" : ""}`;
  const body = `${header}\nbegin;\n${guard}\n${down.join("\n")}\n${migrationMarker(file)}\ncommit;\n`;
  fs.writeFileSync(path.join(root, "supabase/rollbacks", file.replace(/\.sql$/, ".down.sql")), body);
  console.log(`${file}: ${down.length} statements, ${newTables.length} new tables${warn.length ? ", " + warn.length + " WARNINGS" : ""}`);
}
function migrationMarker() { return ""; }

for (const f of TRIAL_MIGRATIONS) await build(f);
