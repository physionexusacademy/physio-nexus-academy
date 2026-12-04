/**
 * The AI configuration register, on the real migrations in a throw-away local Postgres (no production, no real data):
 *   node scripts/validate-ai-config-db.mjs
 */
import assert from "node:assert/strict";
import { createDb, callRpc, withRole } from "./rehabverse-local/db.mjs";
import { STUDY, LIST, TEST_AI_CONFIG, SCREEN, CONSENT } from "./rehabverse-local/study-fixtures.mjs";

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
const cfg = (over = {}) => ({ ...TEST_AI_CONFIG, ...over });

/* nothing registered yet: no study can start recruiting */
ok((await rpc(null, "rehab_ai_config_current", {}).catch(() => "denied")) === "denied", "anonymous cannot read the register");
eq(await rpc(admin, "rehab_ai_config_current", {}), null, "nothing is registered at first");
await rpc(admin, "rehab_admin_study_save", { p_payload: STUDY() });
await rpc(admin, "rehab_admin_study_load_sequence", { p_rows: LIST, p_source: "independent" });
await fails(admin, "rehab_admin_study_set_status", { p_to: "recruiting" }, /register the frozen AI configuration/, "recruiting cannot start without a registered configuration");

/* refusals */
await fails(admin, "rehab_admin_ai_config_register", cfg({ p_model_id: "[MODEL ID: Dr. Raza to supply]" }), /check|violates|model_id/i, "the placeholder is refused");
for (const bad of ["latest", "claude-latest", "claude-*", "my-alias"]) await fails(admin, "rehab_admin_ai_config_register", cfg({ p_model_id: bad }), /check|violates|model_id/i, `"${bad}" is refused`);
await fails(admin, "rehab_admin_ai_config_register", cfg({ p_reason: "short" }), /reason/, "a short reason is refused");
await fails(admin, "rehab_admin_ai_config_register", cfg({ p_version: 2 }), /next AI configuration version must be 1/, "the version must be the next number");
await fails(admin, "rehab_admin_ai_config_register", cfg({ p_config_hash: "xyz" }), /check|violates/i, "a malformed hash is refused");
const patientUser = await makeUser("p@example.com");
await fails(patientUser, "rehab_admin_ai_config_register", cfg(), /not authorised/, "a non-staff user cannot register");
await fails(null, "rehab_admin_ai_config_register", cfg(), /permission denied|not authorised/, "anonymous cannot register");
eq((await sql("select count(*)::int n from public.rehab_ai_config_log"))[0].n, 0, "nothing was stored by the refused attempts");

/* a valid registration */
const r1 = await rpc(admin, "rehab_admin_ai_config_register", cfg());
eq(r1, { version: 1, while_recruiting: false }, "version 1 registered");
await rpc(admin, "rehab_admin_study_set_status", { p_to: "recruiting" });
const cur = await rpc(admin, "rehab_ai_config_current", {});
eq([cur.version, cur.model_id, cur.config_hash], [1, "claude-test-model-20260101", "a".repeat(64)], "the register returns the latest version");

/* a change after recruiting began: next number, reason, flagged */
await fails(admin, "rehab_admin_ai_config_register", cfg(), /next AI configuration version must be 2/, "the same version cannot be registered twice");
const r2 = await rpc(admin, "rehab_admin_ai_config_register", cfg({ p_version: 2, p_config_hash: "c".repeat(64), p_model_id: "claude-test-model-20260202", p_reason: "Provider retired the old model id" }));
eq(r2, { version: 2, while_recruiting: true }, "a change while recruiting is registered and marked as such");
eq((await rpc(admin, "rehab_ai_config_current", {})).version, 2, "the latest version is now 2");
const hist = await rpc(admin, "rehab_admin_ai_config_history", {});
eq(hist.map((h) => h.version), [2, 1], "history lists every version, newest first");
ok(hist[0].reason === "Provider retired the old model id" && hist[0].registered_by === admin.sub, "history shows the reason and who registered it");
const audit = await sql("select action, details from public.rehab_audit_log where action = 'ai_config.registered' order by id");
eq(audit.length, 2, "each registration is audited");
ok(audit[1].details.while_recruiting === true, "the audit row records that it was done while recruiting");
await fails(patientUser, "rehab_admin_ai_config_history", {}, /not authorised/, "a non-staff user cannot read the history");

/* append-only, closed to the API */
checks += 2;
await assert.rejects(db.query("update public.rehab_ai_config_log set reason = 'edited edited' where version = 1"), /cannot be changed|append|not allowed|study|removed/i, "a version cannot be edited");
await assert.rejects(db.query("delete from public.rehab_ai_config_log where version = 1"), /cannot be changed|append|not allowed|study|removed/i, "a version cannot be deleted");
for (const who of [patientUser, null]) {
  checks += 1;
  let blocked = false;
  try { await withRole(db, who, (tx) => tx.query("select * from public.rehab_ai_config_log")); } catch { blocked = true; }
  ok(blocked, "the register cannot be read through the API");
}

/* every AI turn stores the configuration it ran under */
const p = await rpc(patientUser, "rehab_register_patient", { p_payload: { full_name: "Synthetic A", age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
await sql("update public.rehab_patients set ai_assist = 'on', status = 'active' where id = $1", [p.id]);
const conv = (await sql("insert into public.rehab_ai_conversations (patient_id, kind, consent_version) values ($1, 'intake', 'T1') returning id", [p.id]))[0];
const turn = (args) => callRpc(db, { role: "service_role" }, "rehab_ai_append_turn", { p_patient_id: p.id, p_conversation_id: conv.id, p_patient_text: "my back hurts", p_assistant_text: "How long?", p_draft: {}, p_model: "claude-test-model-20260202", p_fallback: false, p_status: "open", ...args });
await turn({ p_config_version: 2, p_config_hash: "c".repeat(64) });
const saved = (await sql("select messages, config_version, config_hash, participant_code from public.rehab_ai_conversations where id = $1", [conv.id]))[0];
eq([saved.config_version, saved.config_hash, saved.participant_code], [2, "c".repeat(64), p.reference_code], "the conversation stores version, hash and participant code");
ok(saved.messages.every((m) => m.config_version === 2 && m.config_hash === "c".repeat(64) && m.participant_code === p.reference_code && m.at), "each turn stores version, hash, participant code and time");
ok(saved.messages[1].model === "claude-test-model-20260202", "the answering model is stored with the reply");
checks += 1;
await assert.rejects(turn({ p_config_hash: "bad" }), /bad configuration hash/, "a malformed hash is refused");
await sql("update public.rehab_patients set ai_assist = 'off' where id = $1", [p.id]);
checks += 1;
await assert.rejects(turn({ p_config_version: 2, p_config_hash: "c".repeat(64) }), /AI assistance is not enabled/, "a participant whose AI is off cannot have a turn stored");
for (const who of [patientUser, admin]) {
  checks += 1;
  let blocked = false;
  try { await withRole(db, who, (tx) => tx.query("select public.rehab_ai_append_turn($1,$2,'a','b',null,'m',false,'open')", [p.id, conv.id])); } catch { blocked = true; }
  ok(blocked, "a signed-in user cannot call the turn writer (server only)");
}

console.log(`AI configuration database: ${checks} checks passed (placeholder and aliases refused, versioned and append-only, recruiting needs a registration, every turn stores its configuration).`);
await db.close();
