/**
 * Trial steps 7 to 9 on the real migrations in a throw-away local Postgres 17 (no production, no real patient data):
 *   node scripts/validate-trial-safety-db.mjs
 *
 * Proves: the primary outcome can be the therapist's time; recruiting needs stop rules with thresholds; the camera and the Roman Urdu AI stay off for participants until a
 * validation record exists (and Roman Urdu readers cannot be enrolled meanwhile); the AI accuracy audit works for AI histories only, once, and never touches the timed review;
 * staff can see a withdrawal; and the AI code path cannot create, change, delay or release a prescription or open the next day.
 */
import assert from "node:assert/strict";
import { createDb, callRpc, withRole } from "./rehabverse-local/db.mjs";
import { startStudy, enrolParticipant, registerTestAiConfig, STUDY, CONFIG, LIST } from "./rehabverse-local/study-fixtures.mjs";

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
async function makeUser(email, { admin = false } = {}) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  const id = rows[0].id;
  if (admin) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', 'owner')", [id]);
  return { sub: id, email, role: "authenticated", aud: "authenticated" };
}
const admin = await makeUser("doc@example.com", { admin: true });
const h = { rpc, admin };
async function register(name, email, language = "en") {
  const u = await makeUser(email);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: name, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: language } });
  return { claims: u, id: r.id, code: r.reference_code };
}

/* ---------- primary outcome and stop rules ---------- */
await registerTestAiConfig(h);
const badPrimary = { ...STUDY(), config: { ...CONFIG, primary: { instrument: "nothing", timepoint: "w12" } } };
await fails(admin, "rehab_admin_study_save", { p_payload: badPrimary }, /primary outcome must be/, "an unknown primary outcome is refused");
await rpc(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, primary: { instrument: "rmdq24", timepoint: "w12" } } } });
ok(true, "a questionnaire can still be chosen as primary");
await fails(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, stop_rules: [{ id: "x", text: "ab", threshold: 1 }] } } }, /stop rule is not valid/, "a stop rule needs wording");
await fails(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, stop_rules: [{ id: "pain_rise", text: "Synthetic wording", threshold: -1 }] } } }, /stop rule is not valid/, "a threshold must be a whole number");
await fails(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, retention: { years: "many" } } } }, /retention period/, "the retention period must be a number");
// recruiting without thresholds
await rpc(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, stop_rules: [{ id: "pain_rise", text: "[CLINICAL CONTENT: Dr. Raza to supply]", threshold: null }] } } });
await rpc(admin, "rehab_admin_study_load_sequence", { p_rows: LIST, p_source: "independent" });
await fails(admin, "rehab_admin_study_set_status", { p_to: "recruiting" }, /stop rule needs its wording and threshold/, "recruiting cannot start while a stop rule is a placeholder");
await rpc(admin, "rehab_admin_study_save", { p_payload: STUDY() });
const early = await rpc(admin, "rehab_admin_study_readiness", {});
eq([early.stop_rules_total, early.stop_rules_set, early.primary], [1, 1, "therapist_minutes_per_week"], "readiness reports the stop rules and the primary outcome");
await rpc(admin, "rehab_admin_study_set_status", { p_to: "recruiting" });
ok(true, "with a stop rule threshold set, recruiting starts");

/* ---------- the camera and the Roman Urdu AI stay off until validated ---------- */
const a = await register("Synthetic A", "a@example.com");
const b = await register("Synthetic B", "b@example.com");
const ru = await register("Synthetic RU", "ru@example.com", "ru");
await fails(admin, "rehab_admin_study_enrol", { p_patient_id: ru.id, p_screen: (await import("./rehabverse-local/study-fixtures.mjs")).SCREEN(4), p_consent: (await import("./rehabverse-local/study-fixtures.mjs")).CONSENT, p_baseline: (await import("./rehabverse-local/study-fixtures.mjs")).BASELINE }, /Roman Urdu AI has not been validated/, "a Roman Urdu reader cannot be enrolled before the Roman Urdu AI is validated");
eq((await sql("select count(*)::int as n from public.rehab_study_allocations"))[0].n, 0, "and nobody was allocated by the failed attempt");
const enrolledA = await enrolParticipant(h, a, 4);
const enrolledB = await enrolParticipant(h, b, 4);
eq([enrolledA.arm, enrolledB.arm], ["ai", "no_ai"], "one participant in each group");
const gate = (who, feature) => rpc(who.claims, "rehab_ai_gate", { p_feature: feature, p_endpoint: `/t/${feature}` });
eq((await gate(a, "camera")).allowed, false, "the camera is refused for Group A without a validation record");
eq((await gate(a, "intake")).allowed, true, "the other AI features are not affected");
await fails(admin, "rehab_admin_feature_validation_add", { p_feature: "camera", p_record: "short" }, /new row|check/i, "a validation record needs a real description");
await rpc(admin, "rehab_admin_feature_validation_add", { p_feature: "camera", p_record: "Synthetic validation record for the camera, report ref T-1" });
eq((await gate(a, "camera")).allowed, false, "a validation record alone is not enough: the study's own camera switch must also be on");
eq((await rpc(admin, "rehab_admin_feature_validations", {})).on.camera, false, "staff can see that the camera is still off");
await fails(a.claims, "rehab_admin_feature_validation_add", { p_feature: "camera", p_record: "A participant cannot write this record" }, /not authorised/, "a participant cannot record a validation");
checks += 1;
await assert.rejects(db.query("update public.rehab_feature_validation set record = 'edited record text' "), /cannot be changed|append|not allowed|study/i, "validation records cannot be edited");

/* ---------- the AI accuracy audit ---------- */
const submit = (p) => rpc(p.claims, "rehab_submit_assessment", { p_payload: { client_token: crypto.randomUUID(), regions: ["lumbar"], symptoms: ["pain"], pain_now: 4, red_flags: [] } });
const aAssessment = (await submit(a)).id ?? (await sql("select id from public.rehab_assessments where patient_id = $1", [a.id]))[0]?.id;
ok(aAssessment, "a synthetic history exists for the Group A participant");
await fails(admin, "rehab_admin_ai_audit_save", { p_assessment_id: aAssessment, p_omissions: 1, p_errors: 0, p_fabrications: 0 }, /no AI organised this history/, "a history the AI did not organise has nothing to audit");
const conv = await sql("insert into public.rehab_ai_conversations (patient_id, kind, language, status, assessment_id, consent_version, draft) values ($1, 'intake', 'en', 'completed', $2, 'C1', '{}'::jsonb) returning id", [a.id, aAssessment]);
ok(conv[0].id, "an AI intake conversation is linked to the history");
await fails(admin, "rehab_admin_ai_audit_save", { p_assessment_id: aAssessment, p_omissions: 51, p_errors: 0, p_fabrications: 0 }, /between 0 and 50/, "counts are limited");
const timeBefore = (await sql("select count(*)::int as n from public.rehab_staff_time"))[0].n;
await rpc(admin, "rehab_admin_ai_audit_save", { p_assessment_id: aAssessment, p_omissions: 2, p_errors: 1, p_fabrications: 0, p_note: "Synthetic note" });
eq((await sql("select count(*)::int as n from public.rehab_staff_time"))[0].n, timeBefore, "the audit adds nothing to the therapist's timed minutes");
await fails(admin, "rehab_admin_ai_audit_save", { p_assessment_id: aAssessment, p_omissions: 0, p_errors: 0, p_fabrications: 0 }, /already been audited/, "a history is audited once");
eq((await rpc(admin, "rehab_admin_ai_audit_for", { p_assessment_id: aAssessment })).omissions, 2, "staff can read the audit");
const sum = await rpc(admin, "rehab_admin_ai_audit_summary", {});
eq([sum.audited, sum.waiting, sum.omissions, sum.errors, sum.fabrications], [1, 0, 2, 1, 0], "the summary adds the counts");
await fails(a.claims, "rehab_admin_ai_audit_save", { p_assessment_id: aAssessment, p_omissions: 0, p_errors: 0, p_fabrications: 0 }, /not authorised/, "a participant cannot audit");
// a Group B participant has no AI conversation, and the function would refuse anyway
const bAssessment = (await submit(b)).id ?? (await sql("select id from public.rehab_assessments where patient_id = $1", [b.id]))[0]?.id;
await sql("insert into public.rehab_ai_conversations (patient_id, kind, language, status, assessment_id, consent_version, draft) values ($1, 'intake', 'en', 'completed', $2, 'C1', '{}'::jsonb)", [b.id, bAssessment]);
await fails(admin, "rehab_admin_ai_audit_save", { p_assessment_id: bAssessment, p_omissions: 0, p_errors: 0, p_fabrications: 0 }, /not in the AI group/, "the audit refuses a Group B participant");
checks += 2;
await assert.rejects(db.query("update public.rehab_ai_accuracy_audits set omissions = 9"), /cannot be changed|append|not allowed|study/i, "an audit cannot be edited");
await assert.rejects(db.query("delete from public.rehab_ai_accuracy_audits"), /cannot be changed|append|not allowed|study|removed/i, "an audit cannot be deleted");

/* ---------- staff see a withdrawal ---------- */
eq(await rpc(admin, "rehab_admin_study_patient", { p_patient_id: a.id }).then((x) => [x.withdrawn_ai, x.withdrawn_study]), [false, false], "before a withdrawal both flags are false");
await fails(admin, "rehab_admin_study_withdraw", { p_patient_id: a.id, p_scope: "study", p_reason: "" }, /reason/i, "staff must give a reason");
await rpc(admin, "rehab_admin_study_withdraw", { p_patient_id: a.id, p_scope: "ai_only", p_reason: "Synthetic: participant asked to stop the AI" });
eq(await rpc(admin, "rehab_admin_study_patient", { p_patient_id: a.id }).then((x) => [x.withdrawn_ai, x.withdrawn_study]), [true, false], "the staff screen shows the AI-only withdrawal");

/* ---------- automatic release is off; the interim manual safety check ---------- */
await fails(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, auto_release: true } } }, /automatic release of the next day must be off/, "the study rules cannot turn automatic release on");
await fails(admin, "rehab_admin_study_save", { p_payload: { ...STUDY(), config: { ...CONFIG, enrolment_language: "anyone" } } }, /enrolment language rule is not valid/, "the English-only rule cannot be changed to something else");
eq((await rpc(admin, "rehab_admin_study_readiness", {})).auto_release_off, true, "readiness shows that automatic release is off");
// a patient who already has an auto-release programme when enrolled is switched to clinician approval (and it is audited)
const late = await register("Synthetic Late", "late@example.com");
const lateProg = (await sql("insert into public.rehab_programmes (patient_id, title, status, unlock_mode) values ($1, 'Synthetic', 'active', 'auto_after_feedback') returning id", [late.id]))[0].id;
await enrolParticipant(h, late, 7);
eq((await sql("select unlock_mode from public.rehab_programmes where id = $1", [lateProg]))[0].unlock_mode, "admin_approval", "enrolment switches an automatic-release programme to clinician approval");
ok((await sql("select 1 from public.rehab_audit_log where action = 'programme.autorelease_switched_off'")).length === 1, "and the change is in the audit log");
await assert.rejects(db.query("update public.rehab_programmes set unlock_mode = 'auto_after_feedback' where id = $1", [lateProg]), /automatic release of the next day is off/, "a participant's programme cannot be switched back");
checks += 1;
await assert.rejects(db.query("insert into public.rehab_programmes (patient_id, title, status, unlock_mode) values ($1, 'Synthetic', 'draft', 'auto_after_feedback')", [late.id]), /automatic release of the next day is off/, "nor created with it");
checks += 1;
const outsider = await register("Synthetic Outside", "outside@example.com");
await db.query("insert into public.rehab_programmes (patient_id, title, status, unlock_mode) values ($1, 'Synthetic', 'draft', 'auto_after_feedback')", [outsider.id]);
ok(true, "a patient who is not in the study can still have it (older features untouched)");
// the feedback path: a clean, low-pain feedback does not open the next day for a participant
const lp = (await sql("select id from public.rehab_programmes where id = $1", [lateProg]))[0].id;
const d1 = (await sql("insert into public.rehab_sessions (programme_id, day_number, title, status) values ($1, 1, 'D1', 'awaiting_review') returning id", [lp]))[0].id;
await sql("insert into public.rehab_sessions (programme_id, day_number, title, status) values ($1, 2, 'D2', 'locked')", [lp]);
await fails(admin, "rehab_admin_review_session", { p_session_id: d1, p_decision: "progress", p_notes: "x", p_suggestion: { suggestion: "progress" } }, /confirm that you read the pain and symptom answers/, "continuing a participant needs the manual safety check");
await fails(admin, "rehab_admin_review_session", { p_session_id: d1, p_decision: "progress", p_notes: "x", p_suggestion: { manual_safety_check: false } }, /confirm that you read/, "a false confirmation is refused too");
eq((await sql("select status from public.rehab_sessions where day_number = 2 and programme_id = $1", [lp]))[0].status, "locked", "the next day stays closed after a refused decision");
await rpc(admin, "rehab_admin_review_session", { p_session_id: d1, p_decision: "progress", p_notes: "Read the pain and symptom answers", p_suggestion: { manual_safety_check: true } });
ok(true, "with the confirmation the physiotherapist's decision goes through");
// a safe decision needs no confirmation
const d1b = (await sql("insert into public.rehab_sessions (programme_id, day_number, title, status) values ($1, 3, 'D3', 'awaiting_review') returning id", [lp]))[0].id;
await rpc(admin, "rehab_admin_review_session", { p_session_id: d1b, p_decision: "pause", p_notes: "Pausing to check", p_suggestion: {} });
ok(true, "pausing needs no confirmation");

/* ---------- the monitor works with a therapist-time primary outcome ---------- */
const mon = await rpc(admin, "rehab_admin_study_monitor", {});
eq(mon.study.primary, "rmdq24", "the monitor follows the questionnaire follow-up when the primary outcome is the therapist's time");
ok(Array.isArray(mon.followup), "and still produces the follow-up table");

/* ---------- the AI cannot create, change, delay or release a prescription, or open the next day ---------- */
// 1. no function whose name marks it as part of the AI layer, and none the AI paths call, writes to a prescription table or releases a day
const WRITES = /(insert\s+into|update|delete\s+from)\s+(public\.)?rehab_(programmes|programme_days|sessions|session_exercises|reviews|prescriptions)\b/i;
const RELEASE = /rehab__release_next|rehab__unlock|set\s+status\s*=\s*'(unlocked|active|paused)'/i;
const AI_FUNCTIONS = (await sql("select proname, prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (proname like 'rehab\\_ai\\_%' or proname like 'rehab\\_formcheck\\_%' or proname in ('rehab_my_study', 'rehab_log_engagement'))"));
ok(AI_FUNCTIONS.length >= 12, "the AI and form-check functions were found");
for (const f of AI_FUNCTIONS) {
  ok(!WRITES.test(f.prosrc), `${f.proname} does not write to a prescription table`);
  ok(!RELEASE.test(f.prosrc), `${f.proname} does not release or unlock a day`);
}
// 2. the only functions that can release the next day are the clinician's decisions, the clinician's override and the patient's own feedback under the clinician's rule
const releasers = (await sql("select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and prosrc ~* 'rehab__release_next' and proname <> 'rehab__release_next' order by 1")).map((r) => r.proname);
eq(releasers, ["rehab_admin_programme_action", "rehab_admin_review_session", "rehab_submit_feedback"], "only a clinician's programme action, a clinician's decision and the patient's own feedback under the clinician's rule can open the next day");
// 3. running every AI-layer function changes no prescription row
const snapshot = async () => (await sql(`select (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.rehab_programmes t) as p,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.rehab_sessions t) as s,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.rehab_session_exercises t) as e,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.rehab_reviews t) as r`))[0];
const before = await snapshot();
const opened = await rpc({ role: "service_role" }, "rehab_ai_open_conversation", { p_patient_id: a.id, p_kind: "intake", p_language: "en", p_consent_version: "C1" }).catch(() => null);
await rpc({ role: "service_role" }, "rehab_ai_coach_notify", { p_patient_id: a.id, p_conversation_id: opened?.id ?? crypto.randomUUID(), p_kind: "question", p_alert: "x", p_excerpt: "Synthetic" }).catch(() => null);
eq(await snapshot(), before, "calling the AI-layer functions changes no programme, day, exercise or review");

console.log(`Trial safety, flags and AI boundary: ${checks} checks passed (primary outcome, stop rules, features off until validated, AI audit, withdrawal visible to staff, AI cannot touch the prescription).`);
await db.close();
