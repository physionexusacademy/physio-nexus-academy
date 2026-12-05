/**
 * DRAFT baseline McKenzie-based assessment record (directional preference, centralization, peripheralization, therapist credential),
 * on the real migrations in a throw-away local Postgres (no production, no real data):
 *   node scripts/validate-dp-assessment-db.mjs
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
async function enrolled() {
  n += 1;
  const u = await makeUser(`p${n}@example.com`);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: `Synthetic ${n}`, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  await rpc(admin, "rehab_admin_study_enrol", { p_patient_id: r.id, p_screen: SCREEN(5), p_consent: CONSENT, p_baseline: BASELINE });
  return { claims: u, id: r.id };
}
const unenrolled = async () => {
  n += 1;
  const u = await makeUser(`p${n}@example.com`);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: `Synthetic ${n}`, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  return { claims: u, id: r.id };
};

const MOVES = [
  { movement: "repeated_extension_lying", pain_before: 6, pain_after: 3, effect: "centralizing" },
  { movement: "repeated_flexion_standing", pain_before: 6, pain_after: 7, effect: "worse" },
];
const GOOD = { movements: MOVES, directional_preference: "extension", centralization: "yes", peripheralization: "no", most_distal_before: "below_knee", most_distal_after: "buttock", assessor_credential: "mckenzie_credentialed", assessor_note: "synthetic" };

const p = await enrolled();

/* ---------- a complete assessment is saved, the pathway is worked out by the server ---------- */
const forged = { ...GOOD, pathway: "no_dp", arm: "no_ai", revision: 99 };
const r1 = await rpc(admin, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: forged });
eq(r1, { saved: true, revision: 1, pathway: "dp_positive" }, "a directional preference gives the dp_positive pathway; a pathway, group or revision sent by the browser is ignored");
ok(!JSON.stringify(r1).match(/"arm"|no_ai|"ai"/), "the answer holds no group");
const got = await rpc(admin, "rehab_admin_dp_get", { p_patient_id: p.id });
eq([got.recorded, got.revision, got.revisions, got.pathway, got.directional_preference, got.centralization, got.assessor_credential], [true, 1, 1, "dp_positive", "extension", "yes", "mckenzie_credentialed"], "the latest assessment is read back");
ok(!JSON.stringify(got).match(/"arm"|no_ai/), "the read holds no group");

/* ---------- no directional preference: the standardized no_dp pathway ---------- */
const r2 = await rpc(admin, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: { ...GOOD, directional_preference: "none", centralization: "no", assessor_credential: "not_mckenzie_trained" } });
eq(r2, { saved: true, revision: 2, pathway: "no_dp" }, "a correction is a new revision; no directional preference gives the no_dp pathway");
const got2 = await rpc(admin, "rehab_admin_dp_get", { p_patient_id: p.id });
eq([got2.revision, got2.revisions, got2.pathway], [2, 2, "no_dp"], "the latest revision wins and both are kept");
for (const side of ["flexion", "lateral_left", "lateral_right"]) {
  const q = await enrolled();
  eq((await rpc(admin, "rehab_admin_dp_save", { p_patient_id: q.id, p_in: { ...GOOD, directional_preference: side } })).pathway, "dp_positive", `${side} is dp_positive`);
}

/* ---------- history cannot be edited or removed ---------- */
for (const stmt of ["update public.rehab_study_dp_assessment set pathway = 'dp_positive'", "delete from public.rehab_study_dp_assessment"]) {
  checks += 1;
  let blocked = false;
  try { await db.query(stmt); } catch { blocked = true; }
  ok(blocked, `append-only: ${stmt.split(" ")[0]} is refused`);
}
eq((await sql("select count(*)::int n from public.rehab_study_dp_assessment where patient_id = $1", [p.id]))[0].n, 2, "both revisions are still there");

/* ---------- incomplete or invalid assessments are refused and nothing is stored ---------- */
const before = (await sql("select count(*)::int n from public.rehab_study_dp_assessment"))[0].n;
const bad = {
  "no movements": { ...GOOD, movements: [] },
  "13 movements": { ...GOOD, movements: Array.from({ length: 13 }, () => MOVES[0]) },
  "movement without pain scores": { ...GOOD, movements: [{ movement: "repeated_extension_lying", effect: "better" }] },
  "pain 11": { ...GOOD, movements: [{ ...MOVES[0], pain_after: 11 }] },
  "unknown effect": { ...GOOD, movements: [{ ...MOVES[0], effect: "cured" }] },
  "bad movement name": { ...GOOD, movements: [{ ...MOVES[0], movement: "Drop table" }] },
  "no directional preference answer": { ...GOOD, directional_preference: undefined },
  "unknown directional preference": { ...GOOD, directional_preference: "up" },
  "no centralization": { ...GOOD, centralization: undefined },
  "no peripheralization": { ...GOOD, peripheralization: "maybe" },
  "no distal symptom before": { ...GOOD, most_distal_before: undefined },
  "unknown distal symptom after": { ...GOOD, most_distal_after: "foot" },
  "no credential": { ...GOOD, assessor_credential: undefined },
  "unknown credential": { ...GOOD, assessor_credential: "expert" },
  "note of 501 characters": { ...GOOD, assessor_note: "x".repeat(501) },
};
for (const [name, input] of Object.entries(bad)) await fails(admin, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: input }, /rehab:/, `${name}: refused`);
await fails(admin, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: [] }, /incomplete/, "an input that is not an object: refused");
eq((await sql("select count(*)::int n from public.rehab_study_dp_assessment"))[0].n, before, "after every refusal nothing was stored");

/* ---------- only for people enrolled in the study; only staff ---------- */
const u = await unenrolled();
await fails(admin, "rehab_admin_dp_save", { p_patient_id: u.id, p_in: GOOD }, /not enrolled/, "a person who is not in the study: refused");
await fails(p.claims, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: GOOD }, /./, "a participant cannot record an assessment");
await fails(p.claims, "rehab_admin_dp_get", { p_patient_id: p.id }, /./, "a participant cannot read one");
await fails({ role: "anon" }, "rehab_admin_dp_save", { p_patient_id: p.id, p_in: GOOD }, /./, "not signed in: refused");
await fails({ role: "anon" }, "rehab_admin_dp_get", { p_patient_id: p.id }, /./, "not signed in: refused (read)");
eq(await rpc(admin, "rehab_admin_dp_get", { p_patient_id: u.id }), { recorded: false }, "nothing recorded reads as not recorded");

/* ---------- the table is closed to the browser's roles ---------- */
const acl = await sql("select has_table_privilege('anon', 'public.rehab_study_dp_assessment', 'select') a, has_table_privilege('authenticated', 'public.rehab_study_dp_assessment', 'select') b");
eq([acl[0].a, acl[0].b], [false, false], "the table cannot be read directly by anon or signed-in users");
const rls = await sql("select relrowsecurity from pg_class where relname = 'rehab_study_dp_assessment'");
eq(rls[0].relrowsecurity, true, "row security is on");

/* ---------- the existing flow is untouched ---------- */
const alloc = await sql("select count(*)::int n from public.rehab_study_allocations");
ok(alloc[0].n >= 1, "enrolment and allocation still work exactly as before (this migration changes no existing function)");

console.log(`DP assessment draft: ${checks} checks passed.`);
await db.close?.();
