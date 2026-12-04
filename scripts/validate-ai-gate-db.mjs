/**
 * The AI gate, tested on the real migrations in a throw-away local Postgres 17 (no production, no real patient data):
 *   node scripts/validate-ai-gate-db.mjs
 *
 * Proves: a Group B participant is refused by every study AI feature and each refusal is logged (participant code, endpoint, time, no message text); Group A passes and
 * leaves no refusal; the public assistant is closed to anyone enrolled in the study but open to an anonymous visitor; a clinician cannot use the AI to polish a message for a
 * Group B participant; nothing a client sends can change the group; the log cannot be written, changed or read through the API.
 */
import assert from "node:assert/strict";
import { createDb, callRpc, withRole } from "./rehabverse-local/db.mjs";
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
async function apiFails(claims, text, message) {
  checks += 1;
  let blocked = false;
  try { await withRole(db, claims, (tx) => tx.query(text)); } catch { blocked = true; }
  assert.ok(blocked, message);
}
async function makeUser(email, { admin = false } = {}) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  const id = rows[0].id;
  if (admin) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', 'owner')", [id]);
  return { sub: id, email, role: "authenticated", aud: "authenticated" };
}
const admin = await makeUser("doc@example.com", { admin: true });
const h = { rpc, admin };
async function register(name, email) {
  const u = await makeUser(email);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: name, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  return { claims: u, id: r.id, code: r.reference_code };
}

/* ---------- a study with one participant in each group ---------- */
await startStudy(h);
const a = await register("Synthetic A", "a@example.com");
const b = await register("Synthetic B", "b@example.com");
const enrolledA = await enrolParticipant(h, a, 4);   // the first row of group 3-5 is "ai"
const enrolledB = await enrolParticipant(h, b, 4);   // the second is "no_ai"
eq([enrolledA.arm, enrolledB.arm], ["ai", "no_ai"], "the fixture puts one participant in each group");
const FEATURES = ["intake", "coach", "checkin", "camera"];
const logRows = () => sql("select * from public.rehab_ai_gate_log order by id");

/* ---------- Group B: refused everywhere, logged every time ---------- */
for (const f of FEATURES) {
  const out = await rpc(b.claims, "rehab_ai_gate", { p_feature: f, p_endpoint: `/test/${f}` });
  eq(out.allowed, false, `Group B is refused by ${f}`);
}
const afterB = await logRows();
eq(afterB.length, 4, "one log row for each refused call");
ok(afterB.every((r) => r.participant_code === b.code && r.kind === "blocked" && r.reason === "allocated_to_group_b"), "each row names the participant code and the reason");
eq(afterB.map((r) => r.endpoint), FEATURES.map((f) => `/test/${f}`), "each row names the endpoint");
ok(afterB.every((r) => Math.abs(Date.now() - new Date(r.created_at).getTime()) < 120_000), "each row has the server time");
const columns = (await sql("select column_name from information_schema.columns where table_name = 'rehab_ai_gate_log' order by ordinal_position")).map((r) => r.column_name);
eq(columns, ["id", "patient_id", "participant_code", "actor_id", "feature", "endpoint", "kind", "reason", "config_version", "created_at"], "the log has no column that could hold message text");
// what the browser learns is only "allowed": no group, no reason
const seenByClient = await rpc(b.claims, "rehab_ai_gate", { p_feature: "intake", p_endpoint: "/test/intake" });
ok(!("reason" in seenByClient) || seenByClient.reason === undefined, "the answer carries no reason text");

/* ---------- Group A: allowed, no refusal ---------- */
const before = (await logRows()).length;
for (const f of FEATURES.filter((x) => x !== "camera")) eq((await rpc(a.claims, "rehab_ai_gate", { p_feature: f, p_endpoint: `/test/${f}` })).allowed, true, `Group A passes ${f}`);
eq((await logRows()).length, before, "Group A leaves no refusal");
// the camera stays off for participants until a validation record exists (tested in validate-trial-safety-db.mjs)
eq((await rpc(a.claims, "rehab_ai_gate", { p_feature: "camera", p_endpoint: "/test/camera" })).allowed, false, "Group A is refused the camera until it is validated");
eq((await logRows()).at(-1).reason, "camera_not_validated", "and the reason is logged");

/* ---------- a client cannot change its group, or pose as another participant ---------- */
await apiFails(b.claims, `update public.rehab_patients set ai_assist = 'on' where id = '${b.id}'`, "a participant cannot update their own AI switch through the API");
await fails(b.claims, "rehab_patient_ai_choice", { p_want: true }, /Could not find the function/, "there is no patient function to ask for the AI (it was removed; only the study sets it)");
await fails(a.claims, "rehab_patient_ai_choice", { p_want: false }, /Could not find the function/, "nor to switch it off (a withdrawal will go through the study, step 4)");
eq((await rpc(b.claims, "rehab_ai_gate", { p_feature: "intake", p_endpoint: "/test/pose", p_patient_id: a.id })).allowed, false, "Group B cannot pass by naming a Group A patient");
eq((await sql("select ai_assist from public.rehab_patients where id = $1", [b.id]))[0].ai_assist, "off", "the switch of a Group B participant is still off");
await fails(b.claims, "rehab_ai_gate", { p_feature: "intake", p_endpoint: "/x", p_group: "ai" }, /Could not find the function/, "the gate takes no group from the client");
eq((await rpc(b.claims, "rehab_ai_gate", { p_feature: "anything-else", p_endpoint: "/x" })).allowed, false, "an unknown feature is refused");
await fails(null, "rehab_ai_gate", { p_feature: "intake", p_endpoint: "/x" }, /permission denied/, "an anonymous caller cannot call the gate at all");

/* ---------- the public assistant ---------- */
const beforePublic = (await logRows()).length;
await fails(null, "rehab_ai_gate", { p_feature: "public_assistant", p_endpoint: "/api/physio-nexus-ai" }, /permission denied/, "an anonymous visitor makes no database call (the server lets them through itself)");
eq((await rpc(admin, "rehab_ai_gate", { p_feature: "public_assistant", p_endpoint: "/api/physio-nexus-ai" })).allowed, true, "a signed-in person who is not a participant can too");
for (const who of [a, b]) eq((await rpc(who.claims, "rehab_ai_gate", { p_feature: "public_assistant", p_endpoint: "/api/physio-nexus-ai" })).allowed, false, "an enrolled participant is refused by the public assistant (either group)");
const publicRows = (await logRows()).slice(beforePublic);
eq(publicRows.map((r) => [r.participant_code, r.feature, r.reason]), [[a.code, "public_assistant", "enrolled_participant"], [b.code, "public_assistant", "enrolled_participant"]], "both refusals are logged with the participant code");

/* ---------- a clinician cannot use the AI for a Group B participant ---------- */
const beforePolish = (await logRows()).length;
eq((await rpc(admin, "rehab_ai_gate", { p_feature: "staff_polish", p_endpoint: "/admin/polish", p_patient_id: b.id })).allowed, false, "polishing a message for a Group B participant is refused");
eq((await rpc(admin, "rehab_ai_gate", { p_feature: "staff_polish", p_endpoint: "/admin/polish", p_patient_id: a.id })).allowed, true, "polishing for a Group A participant is allowed");
const polishRows = (await logRows()).slice(beforePolish);
eq(polishRows.length, 1, "only the refusal is logged");
eq([polishRows[0].participant_code, polishRows[0].actor_id, polishRows[0].reason], [b.code, admin.sub, "allocated_to_group_b"], "the refusal names the participant and who asked");
eq((await rpc(b.claims, "rehab_ai_gate", { p_feature: "staff_polish", p_endpoint: "/admin/polish", p_patient_id: a.id })).allowed, false, "a patient cannot use the clinician's polish function");

/* ---------- the model self-test ---------- */
eq((await rpc(admin, "rehab_ai_gate", { p_feature: "selftest", p_endpoint: "/api/rehabverse/ai/selftest" })).allowed, true, "staff may run the model self-test");
eq((await rpc(a.claims, "rehab_ai_gate", { p_feature: "selftest", p_endpoint: "/api/rehabverse/ai/selftest" })).allowed, false, "a patient may not");

/* ---------- other events, and who can read or write the log ---------- */
await rpc(a.claims, "rehab_ai_log_event", { p_kind: "config", p_feature: "intake", p_endpoint: "/test/intake", p_reason: "config_invalid", p_config_version: 1 });
const last = (await logRows()).at(-1);
eq([last.kind, last.participant_code, last.config_version], ["config", a.code, 1], "a configuration failure is logged with the participant code and the version");
await fails(a.claims, "rehab_ai_log_event", { p_kind: "blocked", p_feature: "intake", p_endpoint: "/x", p_reason: "x" }, /unknown event kind/, "a client cannot write a 'blocked' row itself");
const n = (await logRows()).length;
await fails(null, "rehab_ai_log_event", { p_kind: "config", p_feature: "intake", p_endpoint: "/x", p_reason: "x" }, /permission denied/, "an anonymous caller cannot write an event");
eq((await logRows()).length, n, "nothing was logged");
for (const who of [a.claims, b.claims, null]) {
  await apiFails(who, "select * from public.rehab_ai_gate_log", "the log cannot be read through the API");
  await apiFails(who, "insert into public.rehab_ai_gate_log (feature, endpoint, kind, reason) values ('intake', 'x', 'blocked', 'x')", "the log cannot be written through the API");
}
checks += 2;
await assert.rejects(db.query("update public.rehab_ai_gate_log set reason = 'edited' where id = 1"), /cannot be changed|append|not allowed|study/i, "a row cannot be edited");
await assert.rejects(db.query("delete from public.rehab_ai_gate_log where id = 1"), /cannot be changed|append|not allowed|study|removed/i, "a row cannot be deleted");
const seen = await rpc(admin, "rehab_admin_ai_gate_log", { p_limit: 5 });
ok(Array.isArray(seen) && seen.length === 5 && seen[0].id > seen[1].id, "staff can read the most recent rows, newest first");
ok(seen.every((r) => !("message" in r) && !("text" in r)), "the report holds no message text");
await fails(a.claims, "rehab_admin_ai_gate_log", {}, /not authorised/, "a patient cannot open the report");
await fails(null, "rehab_admin_ai_gate_log", {}, /permission denied|not authorised/, "anonymous cannot open the report");

console.log(`AI gate database: ${checks} checks passed (Group B refused and logged by every feature, public assistant closed to participants, group cannot be changed by a client, log append-only).`);
await db.close();
