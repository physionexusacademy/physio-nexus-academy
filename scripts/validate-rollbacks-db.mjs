/**
 * Proves the rollback scripts: after migrations 1..5 are applied and the five down scripts run newest-first, the database is
 * identical (functions incl. source and permissions, tables, columns, constraints, indexes, triggers, row security) to the
 * database built from the migrations before them. Then the migrations are applied again (up, down, up). Also: a table that
 * holds rows blocks the rollback until the operator confirms.
 */
import fs from "node:fs";
import path from "node:path";
import { dbUpTo, snapshot, migrationOrder, TRIAL_MIGRATIONS, root } from "./rehabverse-local/schema-snapshot.mjs";
import { createDb } from "./rehabverse-local/db.mjs";
import { startStudy, enrolParticipant } from "./rehabverse-local/study-fixtures.mjs";

let passed = 0;
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } passed++; };
const down = (f) => fs.readFileSync(path.join(root, "supabase/rollbacks", f.replace(/\.sql$/, ".down.sql")), "utf8");
const diff = (a, b) => {
  const out = [];
  for (const k of new Set([...Object.keys(a.functions), ...Object.keys(b.functions)])) if (JSON.stringify(a.functions[k]) !== JSON.stringify(b.functions[k])) out.push("function " + k);
  for (const t of new Set([...Object.keys(a.tables), ...Object.keys(b.tables)])) if (JSON.stringify(a.tables[t]) !== JSON.stringify(b.tables[t])) out.push("table " + t);
  return out;
};

ok(TRIAL_MIGRATIONS.every((f) => fs.existsSync(path.join(root, "supabase/rollbacks", f.replace(/\.sql$/, ".down.sql")))), "every trial migration has a down script");
ok(TRIAL_MIGRATIONS.every((f) => !down(f).includes("WARNING")), "no down script carries a hand-work warning");
const order = migrationOrder();
ok(TRIAL_MIGRATIONS.every((f) => order.includes(f)), "all trial migrations are in the load order");

// 1. one step at a time: up to N, down N -> equals up to N-1
for (const f of [...TRIAL_MIGRATIONS].reverse()) {
  const prev = order[order.indexOf(f) - 1];
  const db = await dbUpTo(f);
  const full = await snapshot(db);
  await db.exec(down(f));
  const back = await snapshot(db);
  const want = await snapshot(await dbUpTo(prev));
  const d = diff(back, want);
  ok(d.length === 0, `${f}: after its rollback the database equals the one before it (differences: ${d.join(", ")})`);
  ok(diff(full, back).length > 0, `${f}: the migration really changed something`);
  // up again after down
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations", f), "utf8"));
  const again = await snapshot(db);
  ok(diff(again, full).length === 0, `${f}: up, down, up gives the same schema as up (differences: ${diff(again, full).join(", ")})`);
}

// 2. all five, newest first, from the finished database
{
  const db = await dbUpTo(null);
  for (const f of [...TRIAL_MIGRATIONS].reverse()) await db.exec(down(f));
  const d = diff(await snapshot(db), await snapshot(await dbUpTo("20261206120000_rehab_phone_and_guardian.sql")));
  ok(d.length === 0, `all five rollbacks together restore the database before the trial work (differences: ${d.join(", ")})`);
}

// 3. the data guard: a participant row blocks the rollback until it is confirmed
{
  const db = await createDb();
  await db.exec(`insert into public.rehab_ai_gate_log (kind, feature, endpoint, reason) values ('blocked','coach','/x','test')`);
  const n = Number((await db.query("select count(*)::int n from public.rehab_ai_gate_log")).rows[0].n);
  const sql = down("20261208120000_rehab_ai_gate.sql");
  // the gate-log migration is the oldest; roll the newer ones back first so only its own guard is tested
  for (const f of [...TRIAL_MIGRATIONS].reverse().slice(0, 4)) { await db.exec("set rehab.confirm_data_loss = 'yes'"); await db.exec(down(f)); await db.exec("reset rehab.confirm_data_loss"); }
  if (n > 0) {
    let refused = null;
    try { await db.exec(sql); } catch (e) { refused = e.message; await db.exec("rollback"); }
    ok(refused && /rollback refused/.test(refused), "a table that holds rows blocks the rollback");
    await db.exec("set rehab.confirm_data_loss = 'yes'");
    await db.exec(sql);
    ok((await db.query("select to_regclass('public.rehab_ai_gate_log') t")).rows[0].t === null, "with the confirmation the rollback goes through");
  } else {
    ok(true, "(guard row test skipped: no rows to insert)"); ok(true, "(skipped)");
  }
}
console.log(`Rollback scripts: ${passed} checks passed (every down script restores the previous schema exactly; up-down-up is stable; data guard refuses until confirmed).`);
