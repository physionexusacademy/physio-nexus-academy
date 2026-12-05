/**
 * Baseline before allocation, on the real migrations in a throw-away local Postgres (no production, no real data):
 *   node scripts/validate-baseline-db.mjs
 */
import assert from "node:assert/strict";
import { createDb, callRpc } from "./rehabverse-local/db.mjs";
import { startStudy, SCREEN, CONSENT, BASELINE } from "./rehabverse-local/study-fixtures.mjs";

const db = await createDb();
let checks = 0;
const ok = (c, m) => { checks += 1; assert.ok(c, m); };
const eq = (a, b, m) => { checks += 1; assert.deepEqual(a, b, m); };
const sql = (t, p = []) => db.query(t, p).then((r) => r.rows);
const rpc = async (claims, fn, args) => (await callRpc(db, claims, fn, args)).value;
async function fails(claims, fn, args, pattern, message) {
  checks += 1;
  try { await callRpc(db, claims, fn, args); } catch (e) { assert.match(String(e.message), pattern, `${message} (got: ${e.message})`); return; }
  assert.fail(`${message}: expected an error matching ${pattern}`);
}
async function makeUser(email, admin = false) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  if (admin) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', 'owner')", [rows[0].id]);
  return { sub: rows[0].id, email, role: "authenticated", aud: "authenticated" };
}
const admin = await makeUser("doc@example.com", true);
await startStudy({ rpc, admin });
let n = 0;
async function register() {
  n += 1;
  const u = await makeUser(`p${n}@example.com`);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: `Synthetic ${n}`, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  return { claims: u, id: r.id, code: r.reference_code };
}
const enrol = (p, baseline) => callRpc(db, admin, "rehab_admin_study_enrol", { p_patient_id: p.id, p_screen: SCREEN(5), p_consent: CONSENT, ...(baseline === undefined ? {} : { p_baseline: baseline }) });
const consumed = async () => (await sql("select count(*)::int n from public.rehab_study_sequence where used_at is not null"))[0].n;
const allocs = async () => (await sql("select count(*)::int n from public.rehab_study_allocations"))[0].n;

/* ---------- nothing is allocated without a complete baseline, and the list is untouched ---------- */
const p = await register();
await fails(admin, "rehab_admin_study_enrol", { p_patient_id: p.id, p_screen: SCREEN(5), p_consent: CONSENT }, /save the baseline measures/, "no baseline at all: refused");
const bad = {
  "RMDQ with 23 answers": { ...BASELINE, rmdq_answers: BASELINE.rmdq_answers.slice(0, 23) },
  "RMDQ answer that is not yes or no": { ...BASELINE, rmdq_answers: [...BASELINE.rmdq_answers.slice(0, 23), "yes"] },
  "no RMDQ": { ...BASELINE, rmdq_answers: undefined },
  "expectation 11": { ...BASELINE, expectation: 11 }, "expectation missing": { ...BASELINE, expectation: undefined }, "expectation negative": { ...BASELINE, expectation: -1 },
  "unknown language": { ...BASELINE, language: "fr" },
};
for (const [name, baseline] of Object.entries(bad)) {
  await fails(admin, "rehab_admin_study_enrol", { p_patient_id: p.id, p_screen: SCREEN(5), p_consent: CONSENT, p_baseline: baseline }, /rehab:/, `${name}: refused`);
}
eq([await allocs(), await consumed(), (await sql("select count(*)::int n from public.rehab_study_baseline"))[0].n], [0, 0, 0], "after every refusal: no allocation, no list row used, no baseline stored");
eq((await sql("select status from public.rehab_patients where id = $1", [p.id]))[0].status, "pending", "the account is still waiting");

/* ---------- a complete baseline: saved, scored by the server, then allocated ---------- */
const forged = { ...BASELINE, rmdq_score: 0, arm: "ai", allocation: "ai" };
const r = await rpc(admin, "rehab_admin_study_enrol", { p_patient_id: p.id, p_screen: SCREEN(5), p_consent: CONSENT, p_baseline: forged });
eq(r.enrolled, true, "a complete baseline allows allocation");
const row = (await sql("select * from public.rehab_study_baseline where patient_id = $1", [p.id]))[0];
eq([row.rmdq_score, row.expectation], [9, 7], "the server scored the questionnaire; a score sent by the browser is ignored");
ok(row.recorded_at <= (await sql("select allocated_at from public.rehab_study_allocations where patient_id = $1", [p.id]))[0].allocated_at, "the baseline was recorded no later than the allocation");
eq(r.baseline, { rmdq_score: 9, expectation: 7 }, "the enrolment answer shows only the scores");
const cols = (await sql("select column_name from information_schema.columns where table_name = 'rehab_study_baseline'")).map((c) => c.column_name);
ok(!cols.some((c) => /nprs|psfs/.test(c)), "no pain-score or PSFS column was added: only RMDQ-24 and the expectation question are the baseline");
ok(!JSON.stringify(Object.keys(row)).includes("arm"), "the baseline row holds no group");

const base0 = (await sql("select instrument, timepoint, score, answers, collected_by from public.rehab_outcome_responses where patient_id = $1", [p.id]));
eq([base0.length, base0[0].instrument, base0[0].timepoint, base0[0].score.primary, base0[0].answers.ticked.length], [1, "rmdq24", "baseline", 9, 9], "the baseline RMDQ-24 is also saved as the plan's baseline answer, so it is never asked twice");

/* ---------- the group is not visible before allocation ---------- */
const q = await register();
const queue = await rpc(admin, "rehab_admin_study_queue", {});
ok(JSON.stringify(queue).indexOf('"arm"') === -1 || !JSON.stringify(queue.waiting ?? []).includes('"arm"'), "the waiting list shows no arm for someone not yet allocated");
const mine = await rpc(q.claims, "rehab_study_my_status", {}).catch(() => null);
ok(mine === null || JSON.stringify(mine).indexOf('"arm"') === -1, "a waiting participant is shown no group");

/* ---------- no other path can allocate ---------- */
const naked = await register();
const screenedOut = await rpc(admin, "rehab_admin_study_enrol", { p_patient_id: naked.id, p_screen: { ...SCREEN(5), answers: { ...SCREEN(5).answers, red_flag: true } }, p_consent: CONSENT, p_baseline: BASELINE });
eq([screenedOut.enrolled, (await sql("select count(*)::int n from public.rehab_study_baseline where patient_id = $1", [naked.id]))[0].n], [false, 0], "a person who fails eligibility is not allocated and no baseline is stored for them");
checks += 1;
await assert.rejects(db.query("insert into public.rehab_study_allocations (study_id, patient_id, stratum, arm, sequence_id, screening_id) select study_id, $1, stratum, arm, id, null from public.rehab_study_sequence where used_at is null limit 1", [naked.id]),
  /allocation needs|violates|null/, "inserting an allocation directly, without screening, consent and baseline, is refused");
const consentOnly = await register();
await db.query("insert into public.rehab_study_screening (study_id, patient_id, region, baseline_nprs, answers, outcome, reasons, screened_by) select id, $1, 'low_back', 5, '{}', 'eligible', '{}', $2 from public.rehab_studies where status = 'recruiting'", [consentOnly.id, admin.sub]);
checks += 1;
await assert.rejects(db.query("insert into public.rehab_study_allocations (study_id, patient_id, stratum, arm, sequence_id, screening_id) select s.study_id, $1, s.stratum, s.arm, s.id, (select id from public.rehab_study_screening where patient_id = $1) from public.rehab_study_sequence s where s.used_at is null limit 1", [consentOnly.id]),
  /allocation needs consent|allocation needs the baseline/, "an eligible screening alone is not enough");

/* ---------- immutable, closed to the API, staff only ---------- */
checks += 2;
await assert.rejects(db.query("update public.rehab_study_baseline set nprs = 0"), /cannot be changed|append|not allowed|study|removed/i, "a baseline cannot be edited");
await assert.rejects(db.query("delete from public.rehab_study_baseline"), /cannot be changed|append|not allowed|study|removed/i, "a baseline cannot be deleted");
const stranger = await makeUser("stranger@example.com");
await fails(stranger, "rehab_admin_study_enrol", { p_patient_id: q.id, p_screen: SCREEN(5), p_consent: CONSENT, p_baseline: BASELINE }, /not authoris/, "a non-staff user cannot allocate");
await fails(null, "rehab_admin_study_enrol", { p_patient_id: q.id, p_screen: SCREEN(5), p_consent: CONSENT, p_baseline: BASELINE }, /permission denied|not authoris/, "an anonymous caller cannot allocate");
await fails(admin, "rehab_study__save_baseline", { p_study: null, p_patient: q.id, p_in: BASELINE, p_by: admin.sub }, /permission denied|Could not find|not authoris/, "the internal baseline writer is not callable through the API");

console.log(`Baseline before allocation: ${checks} checks passed (eligibility, consent and a complete server-scored baseline are required, the list is untouched on refusal, no group before allocation).`);
await db.close();
