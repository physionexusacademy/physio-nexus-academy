#!/usr/bin/env node
// Runs the RehabVerse database validators against the single standalone bundle (a real Postgres 17 in WebAssembly), and checks the shipped defaults.
import { spawnSync } from "node:child_process";
const env = { ...process.env, REHABVERSE_BUNDLE: "supabase/rehabverse-standalone/bundle.sql", REHABVERSE_BUNDLE_RESEARCH: "on" };
let failed = 0;
for (const v of ["validate-rehabverse-db", "validate-research-mode-db", "validate-research-room-db", "validate-research-phase2-db", "validate-research-phase3-db", "validate-formcheck-db"]) {
  const r = spawnSync("node", [`scripts/${v}.mjs`], { env, encoding: "utf8" });
  console.log(`${r.status === 0 ? "ok  " : "FAIL"} ${v}`);
  if (r.status !== 0) { failed++; console.log((r.stdout + r.stderr).split("\n").filter((l) => !/^\s+at /.test(l)).slice(-8).join("\n")); }
}
import fs from "node:fs";
{
  const dir = "supabase/rehabverse-standalone/parts";
  const joined = fs.readdirSync(dir).sort().map((f) => fs.readFileSync(`${dir}/${f}`, "utf8")).join("\n\n");
  const same = joined === fs.readFileSync("supabase/rehabverse-standalone/bundle.sql", "utf8");
  console.log(`${same ? "ok  " : "FAIL"} the parts, run in order, are exactly the bundle`);
  if (!same) failed++;
}
const { createDb } = await import("../rehabverse-local/db.mjs");
process.env.REHABVERSE_BUNDLE = env.REHABVERSE_BUNDLE;
delete process.env.REHABVERSE_BUNDLE_RESEARCH;
const db = await createDb();
const one = async (sql) => (await db.query(sql)).rows[0];
const checks = [
  ["research is OFF by default", (await one("select is_on from public.rehab_research_mode")).is_on === false],
  ["no study is registered", (await one("select count(*)::int n from public.rehab_studies")).n === 0],
  ["no student, league or daily-challenge tables", (await one("select count(*)::int n from information_schema.tables where table_schema='public' and (table_name like 'student%' or table_name like 'league%' or table_name like 'daily%')")).n === 0],
  ["the AI pilot is not open to everyone", (await one("select open_to_all from public.rehab_ai_pilot")).open_to_all === false],
  ["the reminder claim runs (nothing due)", JSON.stringify((await one("select public.pna_reminders_claim() r")).r) === "[]"],
  ["the women's log table exists", Boolean((await one("select to_regclass('public.rehab_women_logs') t")).t)],
];
for (const [name, ok] of checks) { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) failed++; }
process.exit(failed ? 1 : 0);
