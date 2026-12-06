/**
 * Research mode switch, tested on the real migrations in a throw-away local Postgres (synthetic data only):
 *   node scripts/validate-research-mode-db.mjs
 */
import assert from "node:assert/strict";
import { createDb, callRpc } from "./rehabverse-local/db.mjs";
import { startStudy, enrolParticipant } from "./rehabverse-local/study-fixtures.mjs";

const db = await createDb();
let checks = 0;
const ok = (c, m) => { checks += 1; assert.ok(c, m); };
const eq = (a, b, m) => { checks += 1; assert.deepEqual(a, b, m); };
const sql = (text, params = []) => db.query(text, params).then((r) => r.rows);
const rpc = async (claims, fn, args) => (await callRpc(db, claims, fn, args)).value;
async function fails(claims, fn, args, pattern, message) {
  checks += 1;
  try { await callRpc(db, claims, fn, args); } catch (error) { assert.match(String(error.message), pattern, `${message} (got: ${error.message})`); return; }
  assert.fail(`${message}: expected an error matching ${pattern}`);
}
async function makeUser(email, role) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  if (role) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', $2)", [rows[0].id, role]);
  return { sub: rows[0].id, email, role: "authenticated", aud: "authenticated" };
}
const admin = await makeUser("doc@example.com", "owner");
const h = { rpc, admin };
async function register(name, email) {
  const u = await makeUser(email);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: name, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  return { claims: u, id: r.id };
}

await startStudy(h);
const enrolled = await register("Synthetic Enrolled", "e@example.com");
const waiting = await register("Synthetic Waiting", "w@example.com");
const demo = await register("Synthetic Demo", "d@example.com");
const late = await register("Synthetic Late", "l@example.com");
const arm = (await enrolParticipant(h, enrolled, 4)).arm;

// default ON: the old rule holds
eq((await rpc(admin, "rehab_admin_research_mode", {})).on, true, "research mode is ON by default");
await fails(admin, "rehab_admin_decide_patient", { p_patient_id: waiting.id, p_decision: "approve" }, /a study is recruiting/, "while ON a waiting account must go through enrolment");

// only an admin; a reason is required
await fails(waiting.claims, "rehab_admin_set_research_mode", { p_on: false, p_reason: "demo for supervisors" }, /not authorised/, "a patient cannot change it");
await fails(admin, "rehab_admin_set_research_mode", { p_on: false, p_reason: "  " }, /short reason/, "a reason is required");

// OFF: paused
await rpc(admin, "rehab_admin_set_research_mode", { p_on: false, p_reason: "Demo for supervisors" });
eq((await rpc(admin, "rehab_admin_research_mode", {})).on, false, "now OFF");
const approved = await rpc(admin, "rehab_admin_decide_patient", { p_patient_id: waiting.id, p_decision: "approve" });
eq(approved.status, "active", "while OFF a waiting account is approved as an ordinary patient");
eq((await sql("select count(*)::int n from public.rehab_study_allocations where patient_id = $1", [waiting.id]))[0].n, 0, "and is not allocated to the study");
await fails(admin, "rehab_admin_study_enrol", { p_patient_id: demo.id, p_screen: { region: "low_back", nprs: 4, answers: {} }, p_consent: {}, p_baseline: {} }, /./, "enrolment is refused while OFF");
const stillPending = (await sql("select status from public.rehab_patients where id = $1", [demo.id]))[0].status;
eq(stillPending, "pending", "a refused enrolment leaves the account waiting");

// enrolled participants keep their rules
const gate = await rpc(enrolled.claims, "rehab_ai_gate", { p_feature: "coach", p_endpoint: "/t" });
eq(gate.in_study, true, "an enrolled participant is still in the study while OFF");
eq(gate.allowed, arm === "ai", "and the AI gate still follows the locked group");
const g2 = await rpc(waiting.claims, "rehab_ai_gate", { p_feature: "public_assistant", p_endpoint: "/t" }).catch(() => null);
ok(g2 === null || g2.in_study === false, "a non-enrolled patient is outside the study");

// log
const log = await sql("select is_on, reason from public.rehab_research_mode_log order by changed_at");
eq(log.map((r) => r.is_on), [false], "the change is logged");
await assertAppendOnly();
async function assertAppendOnly() {
  checks += 1;
  await assert.rejects(db.query("update public.rehab_research_mode_log set reason = 'x'"), /cannot be changed or removed/, "the log is append-only");
}
ok((await sql("select count(*)::int n from public.rehab_audit_log where action = 'research_mode.off'"))[0].n === 1, "the change is in the audit log");

// back ON: enrolment works again, approval goes through enrolment again
await rpc(admin, "rehab_admin_set_research_mode", { p_on: true, p_reason: "Recruitment resumes" });
await fails(admin, "rehab_admin_decide_patient", { p_patient_id: demo.id, p_decision: "approve" }, /a study is recruiting/, "ON again: approval goes through enrolment");
const again = await enrolParticipant(h, late, 4);
ok(["ai", "no_ai"].includes(again.arm), "ON again: enrolment works");

console.log(`research mode: ${checks} checks passed`);
await db.close?.();
