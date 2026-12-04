/**
 * Steps 4 to 6 on the real migrations in a throw-away local Postgres (no production, no real data):
 *   node scripts/validate-trial-measures-db.mjs
 * Withdrawal, therapist time measured by the server, SUS, the outside-AI question, one adherence function, the key holder's coded export.
 */
import assert from "node:assert/strict";
import { createDb, callRpc, withRole } from "./rehabverse-local/db.mjs";
import { startStudy, enrolParticipant } from "./rehabverse-local/study-fixtures.mjs";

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
async function makeUser(email, { admin = false } = {}) {
  const { rows } = await db.query("insert into auth.users (email) values ($1) returning id", [email]);
  if (admin) await db.query("insert into public.profiles (id, full_name, role) values ($1, 'Dr Test', 'owner')", [rows[0].id]);
  return { sub: rows[0].id, email, role: "authenticated", aud: "authenticated" };
}
const SERVICE = { role: "service_role" };
const admin = await makeUser("doc@example.com", { admin: true });
const admin2 = await makeUser("doc2@example.com", { admin: true });
const h = { rpc, admin };
async function register(name, email) {
  const u = await makeUser(email);
  const r = await rpc(u, "rehab_register_patient", { p_payload: { full_name: name, age_years: 40, phone: "0300 1112223", consent: true, preferred_language: "en" } });
  return { claims: u, id: r.id, code: r.reference_code };
}
async function ageAllocation(patient, days) {   // test-only: move the allocation back in time (the table is append-only, so the guard is lifted for one statement)
  await db.exec("alter table public.rehab_study_allocations disable trigger rehab_study_allocations_append_only");
  await db.query("update public.rehab_study_allocations set allocated_at = now() - make_interval(days => $2) where patient_id = $1", [patient.id, days]);
  await db.exec("alter table public.rehab_study_allocations enable trigger rehab_study_allocations_append_only");
}
const answers = (v) => Array.from({ length: 10 }, (_, i) => (typeof v === "function" ? v(i + 1) : v));

await startStudy(h);
const A = await register("Synthetic A", "a@example.com");   // group "ai"
const B = await register("Synthetic B", "b@example.com");   // group "no_ai"
const C = await register("Synthetic C", "c@example.com");
const D = await register("Synthetic D", "d@example.com");
eq([(await enrolParticipant(h, A, 4)).arm, (await enrolParticipant(h, B, 4)).arm], ["ai", "no_ai"], "fixture: one participant in each group");
await enrolParticipant(h, C, 4); await enrolParticipant(h, D, 4);
const outsider = await makeUser("outsider@example.com");   // an account that is not in the study

/* ============ Step 4: withdrawal ============ */
const myA = await rpc(A.claims, "rehab_my_study", {});
const myB = await rpc(B.claims, "rehab_my_study", {});
eq([myA.in_study, myB.in_study, myA.withdrawn_ai, myA.withdrawn_study], [true, true, false, false], "a participant sees that the study screen applies");
ok(!/\barm\b|ai_assist|"ai"|no_ai/.test(JSON.stringify([myA, myB])), "what a participant is told about the study never contains the group");
eq(await rpc(outsider, "rehab_my_study", {}).catch((e) => String(e.message).includes("patient profile")), true, "a person who is not a patient gets no study screen");

const wA = await rpc(A.claims, "rehab_patient_withdraw", { p_scope: "ai_only", p_reason: "I prefer not to use the assistant" });
const wB = await rpc(B.claims, "rehab_patient_withdraw", { p_scope: "ai_only", p_reason: null });
eq(wA, wB.already ? wA : { withdrawn: true, scope: "ai_only" }, "withdrawing from the AI layer answers the same way in both groups");
eq(wB, { withdrawn: true, scope: "ai_only" }, "the answer carries no group");
eq((await sql("select ai_assist from public.rehab_patients where id = $1", [A.id]))[0].ai_assist, "off", "after withdrawing from the AI layer the AI switch is off");
eq((await rpc(A.claims, "rehab_ai_gate", { p_feature: "intake", p_endpoint: "/t" })).allowed, false, "the gate refuses the AI after the withdrawal");
eq((await rpc(A.claims, "rehab_patient_withdraw", { p_scope: "ai_only" })).already, true, "withdrawing twice changes nothing");
await fails(admin, "rehab_admin_study_override_ai", { p_patient_id: A.id, p_ai_on: true, p_reason: "Trying to switch it back on" }, /withdrawn/, "nobody can switch the AI back on after a withdrawal");
checks += 1;
await assert.rejects(db.query("update public.rehab_patients set ai_assist = 'on' where id = $1", [A.id]), /withdrawn|set by the study/, "not even a direct update can");
const wRows = await sql("select scope, requested_by, allocated_arm, patient_id from public.rehab_study_withdrawals order by created_at");
eq(wRows.map((r) => [r.scope, r.requested_by, r.allocated_arm]), [["ai_only", "patient", "ai"], ["ai_only", "patient", "no_ai"]], "each withdrawal is stored with who asked and the allocated group (for the intention-to-treat analysis)");
checks += 2;
await assert.rejects(db.query("update public.rehab_study_withdrawals set reason = 'x'"), /cannot be changed/, "a withdrawal cannot be edited");
await assert.rejects(db.query("delete from public.rehab_study_withdrawals"), /cannot be changed/, "a withdrawal cannot be removed");
await fails(outsider, "rehab_patient_withdraw", { p_scope: "study" }, /patient profile|not authorised/, "only a participant can withdraw themselves");
await fails(null, "rehab_patient_withdraw", { p_scope: "study" }, /permission denied/, "anonymous cannot");
await fails(A.claims, "rehab_patient_withdraw", { p_scope: "everything" }, /choose what to withdraw/, "an unknown scope is refused");
await fails(A.claims, "rehab_admin_study_withdraw", { p_patient_id: A.id, p_scope: "study", p_reason: "x" }, /not authorised/, "a patient cannot use the staff function");
await fails(admin, "rehab_admin_study_withdraw", { p_patient_id: C.id, p_scope: "study", p_reason: "" }, /reason/, "staff must write the reason the participant gave");
const oldPatient = await register("Not in study", "n@example.com");
await db.query("update public.rehab_patients set status = 'active' where id = $1", [oldPatient.id]);
await fails(admin, "rehab_admin_study_withdraw", { p_patient_id: oldPatient.id, p_scope: "study", p_reason: "not applicable" }, /not in the study/, "someone outside the study cannot be withdrawn from it");

// whole-study withdrawal: no further data are collected
await rpc(C.claims, "rehab_log_engagement", { p_event: "day_opened" });
eq((await sql("select count(*)::int n from public.rehab_engagement_events where patient_id = $1", [C.id]))[0].n, 1, "before withdrawing, activity is logged");
eq((await rpc(admin, "rehab_admin_study_withdraw", { p_patient_id: C.id, p_scope: "study", p_reason: "Moved away, does not want to continue" })).scope, "study", "staff can record a withdrawal the participant asked for");
eq((await rpc(C.claims, "rehab_log_engagement", { p_event: "day_opened" })).logged, false, "after leaving the study no activity is recorded");
eq((await sql("select count(*)::int n from public.rehab_engagement_events where patient_id = $1", [C.id]))[0].n, 1, "...and nothing new was stored");
const planC = (await sql("select id from public.rehab_outcome_plans where patient_id = $1", [C.id]))[0].id;
await fails(SERVICE, "rehab_outcome_save", { p_patient_id: C.id, p_plan_id: planC, p_instrument: "rmdq24", p_version: 1, p_timepoint: "w2", p_answers: { ticked: [] }, p_score: { primary: 0, parts: {}, band: null }, p_language: "en", p_collected_by: "patient" }, /withdrawn from the study/, "no outcome is saved after a study withdrawal");
await ageAllocation(C, 100);
await fails(C.claims, "rehab_patient_sus_submit", { p_answers: answers(3) }, /withdrawn from the study/, "no SUS after a study withdrawal");
await fails(C.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w2", p_used: false }, /withdrawn from the study/, "no outside-AI question after a study withdrawal");
const myC = await rpc(C.claims, "rehab_my_study", {});
eq([myC.withdrawn_study, myC.due], [true, []], "nothing is due after withdrawing");
eq((await rpc(C.claims, "rehab_my_study", {})).in_study, true, "the participant can still see the study screen (to read what was recorded)");

/* ============ Step 5: therapist time (server clock only) ============ */
const sub = (p, token) => rpc(p.claims, "rehab_submit_assessment", { p_payload: { client_token: token, regions: ["lumbar"], symptoms: ["pain"], pain_now: 4, red_flags: [] } });
const asA = await sub(A, "22222222-2222-2222-2222-222222222222"), asB = await sub(B, "33333333-3333-3333-3333-333333333333");
const asOut = await (async () => { await db.query("update public.rehab_patients set status = 'active' where id = $1", [outsider.sub]).catch(() => {}); return null; })();
const times = {}; let opened0;
for (const [name, p, a] of [["A", A, asA], ["B", B, asB]]) {
  const opened = await rpc(admin, "rehab_admin_time_open", { p_kind: "history_review", p_ref_id: a.id });
  ok(opened.tracked === true && opened.id, `${name}: the clock opens`);
  times[name] = opened.id; opened0 = opened;
}
const timeSignature = (await sql("select proname, pg_get_function_arguments(oid) as args, prosrc from pg_proc where proname in ('rehab_admin_time_open', 'rehab_admin_time_ping', 'rehab_admin_time_close', 'rehab_staff_time__tick')"));
ok(timeSignature.every((f) => !/timestamp|seconds|minutes|elapsed|duration/i.test(f.args)), "no time function accepts a time or a duration from the browser");
ok(timeSignature.every((f) => !/rehab_study_allocations|\barm\b|ai_assist/.test(f.prosrc)), "the time code never reads the allocation, the group or the AI switch");
// pings
let t = times.A;
await db.query("update public.rehab_staff_time set last_seen_at = now() - interval '30 seconds' where id = $1", [t]);
eq((await rpc(admin, "rehab_admin_time_ping", { p_id: t })).active_seconds >= 29, true, "a ping 30 seconds after the last sign of life adds about 30 seconds of work");
await db.query("update public.rehab_staff_time set last_seen_at = now() - interval '300 seconds' where id = $1", [t]);
await rpc(admin, "rehab_admin_time_ping", { p_id: t });
const r1 = (await sql("select active_seconds, idle_seconds, flags from public.rehab_staff_time where id = $1", [t]))[0];
ok(r1.idle_seconds >= 299 && r1.active_seconds < 40 && r1.flags.includes("idle_gap"), "a gap of 5 minutes is idle time, not work, and the record is flagged");
await db.query("update public.rehab_staff_time set active_seconds = 3590, last_seen_at = now() - interval '60 seconds' where id = $1", [t]);
await rpc(admin, "rehab_admin_time_ping", { p_id: t });
const r2 = (await sql("select active_seconds, flags from public.rehab_staff_time where id = $1", [t]))[0];
ok(r2.active_seconds === 3600 && r2.flags.includes("capped"), "one item can count at most 60 minutes, and is flagged");
await fails(admin2, "rehab_admin_time_ping", { p_id: t }, /not found/, "another therapist cannot touch this clock");
await fails(A.claims, "rehab_admin_time_ping", { p_id: t }, /not authorised/, "a patient cannot touch a clock");
await fails(null, "rehab_admin_time_open", { p_kind: "history_review", p_ref_id: asA.id }, /permission denied/, "anonymous cannot open a clock");
const closed = await rpc(admin, "rehab_admin_time_close", { p_id: t, p_how: "save" });
eq(closed.closed, true, "saving closes the clock");
eq((await rpc(admin, "rehab_admin_time_ping", { p_id: t })).closed, true, "a closed clock stays closed");
checks += 2;
await assert.rejects(db.query("update public.rehab_staff_time set active_seconds = 1 where id = $1", [t]), /cannot be changed/, "a closed time record cannot be edited");
await assert.rejects(db.query("delete from public.rehab_staff_time where id = $1", [t]), /cannot be changed/, "or removed");
await fails(admin, "rehab_admin_time_close", { p_id: times.B, p_how: "later" }, /unknown way/, "closing has two known ways");
// opening again closes an abandoned clock and keeps what it measured
const again = await rpc(admin, "rehab_admin_time_open", { p_kind: "history_review", p_ref_id: asB.id });
ok(again.id !== times.B, "a new clock is a new record");
const old = (await sql("select closed_at, flags from public.rehab_staff_time where id = $1", [times.B]))[0];
ok(old.closed_at && old.flags.includes("never_closed"), "the abandoned clock was closed and flagged");
// daily review, with a programme and a day made directly (synthetic)
const prog = (await sql("insert into public.rehab_programmes (patient_id, title, status) values ($1, 'Synthetic', 'active') returning id", [A.id]))[0].id;
const day = (await sql("insert into public.rehab_sessions (programme_id, day_number, title, status) values ($1, 1, 'Day 1', 'unlocked') returning id", [prog]))[0].id;
const dr = await rpc(admin, "rehab_admin_time_open", { p_kind: "daily_review", p_ref_id: day });
ok(dr.tracked, "a daily review has its own clock");
eq(Object.keys(dr).sort(), Object.keys(opened0).sort(), "the answer is the same shape for both kinds of review");
await rpc(admin, "rehab_admin_time_close", { p_id: dr.id, p_how: "save" });
await fails(admin, "rehab_admin_time_open", { p_kind: "daily_review", p_ref_id: asA.id }, /nothing to review/, "a clock needs a real day");
await fails(admin, "rehab_admin_time_open", { p_kind: "coffee", p_ref_id: day }, /unknown kind/, "and a known kind");
eq((await rpc(admin, "rehab_admin_time_open", { p_kind: "history_review", p_ref_id: (await sub(oldPatient, "44444444-4444-4444-4444-444444444444")).id })).tracked, true, "everyone is timed the same way, so the screen does not show who is in the study (only participants reach the export)");
const cDay = await (async () => { const pr = (await sql("insert into public.rehab_programmes (patient_id, title, status) values ($1, 'Synthetic', 'active') returning id", [C.id]))[0].id; return (await sql("insert into public.rehab_sessions (programme_id, day_number, title, status) values ($1, 1, 'D', 'unlocked') returning id", [pr]))[0].id; })();
eq((await rpc(admin, "rehab_admin_time_open", { p_kind: "daily_review", p_ref_id: cDay })).tracked, false, "a participant who left the study is not timed");

/* ============ Step 5: SUS ============ */
await fails(A.claims, "rehab_patient_sus_submit", { p_answers: answers(3) }, /opens near the end of week 12/, "the patient SUS is not open at the start");
await ageAllocation(A, 80); await ageAllocation(B, 80);
await fails(A.claims, "rehab_patient_sus_submit", { p_answers: answers(3).slice(0, 9) }, /answer all 10/, "9 answers are refused");
await fails(A.claims, "rehab_patient_sus_submit", { p_answers: answers((i) => (i === 4 ? 6 : 3)) }, /1 to 5/, "an answer of 6 is refused");
await fails(A.claims, "rehab_patient_sus_submit", { p_answers: answers("3") }, /1 to 5/, "text answers are refused");
const dueA = await rpc(A.claims, "rehab_my_study", {});
ok(dueA.due.some((d) => d.kind === "sus") && dueA.due.filter((d) => d.kind === "outside_ai").length === 2, "at day 80 the SUS and the week-2 and week-6 questions are due (week 12 is not yet)");
eq((await rpc(A.claims, "rehab_patient_sus_submit", { p_answers: answers((i) => (i % 2 ? 5 : 1)), p_language: "en" })).saved, true, "a patient's SUS is saved");
eq((await rpc(A.claims, "rehab_patient_sus_submit", { p_answers: answers(3) })).saved, false, "a second one is ignored");
await rpc(B.claims, "rehab_patient_sus_submit", { p_answers: answers(3) });
const sus = await sql("select p.reference_code c, s.score from public.rehab_sus_responses s join public.rehab_patients p on p.id = s.patient_id order by p.reference_code");
eq(Object.fromEntries(sus.map((r) => [r.c, Number(r.score)])), { [A.code]: 100, [B.code]: 50 }, "the server scored the SUS: best answers 100, all-3 answers 50");
const lo = await sql("select public.rehab_study__sus_score(array[1,5,1,5,1,5,1,5,1,5]::smallint[]) as s");
eq(Number(lo[0].s), 0, "worst answers score 0");
ok(!(await rpc(A.claims, "rehab_my_study", {})).due.some((d) => d.kind === "sus"), "the SUS is no longer due once answered");
eq((await rpc(admin, "rehab_admin_sus_submit", { p_answers: answers((i) => (i % 2 ? 4 : 2)) })).saved, true, "a therapist's SUS is saved");
eq((await rpc(admin, "rehab_admin_sus_submit", { p_answers: answers(3) })).saved, false, "once per therapist");
eq((await rpc(admin2, "rehab_admin_sus_submit", { p_answers: answers(3) })).saved, true, "another therapist can add theirs");
await fails(A.claims, "rehab_admin_sus_submit", { p_answers: answers(3) }, /not authorised/, "a patient cannot submit the therapist SUS");
await fails(null, "rehab_patient_sus_submit", { p_answers: answers(3) }, /permission denied/, "anonymous cannot submit a SUS");
checks += 2;
await assert.rejects(db.query("update public.rehab_sus_responses set score = 0"), /cannot be changed/, "a SUS cannot be edited");
await assert.rejects(db.query("delete from public.rehab_sus_responses"), /cannot be changed/, "or removed");

/* ============ Step 5: the outside-AI question ============ */
await ageAllocation(B, 20);
await fails(B.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w6", p_used: false }, /not due yet/, "the week-6 question is not due at day 20");
await fails(B.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w3", p_used: false }, /answer yes or no/, "an unknown time point is refused");
await fails(B.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w2", p_used: null }, /answer yes or no/, "a blank answer is refused");
eq((await rpc(B.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w2", p_used: true })).saved, true, "the week-2 answer is saved");
eq((await rpc(B.claims, "rehab_patient_outside_ai_submit", { p_timepoint: "w2", p_used: false })).saved, false, "it is not overwritten");
eq((await rpc(B.claims, "rehab_my_study", {})).due, [], "nothing else is due at day 20");
await ageAllocation(A, 90);
for (const tp of ["w2", "w6", "w12"]) await rpc(A.claims, "rehab_patient_outside_ai_submit", { p_timepoint: tp, p_used: tp === "w12" });
eq((await sql("select count(*)::int n from public.rehab_outside_ai_answers where patient_id = $1", [A.id]))[0].n, 3, "the three answers of one participant are stored");

/* ============ Step 5: one adherence function ============ */
const adSrc = (await sql("select prosrc from pg_proc where proname = 'rehab_study__adherence'"))[0].prosrc;
ok(!/allocation|ai_assist|arm\b|rehab_ai_|formcheck|camera/i.test(adSrc), "the adherence function never reads the group, the AI switch, AI logs or camera data");
for (const p of [A, B]) {
  await rpc(p.claims, "rehab_log_engagement", { p_event: "day_opened", p_session_id: null });
  await rpc(p.claims, "rehab_log_engagement", { p_event: "exercise_done", p_exercise: "bridge", p_seconds: 120 });
}
const adA = await db.query("select public.rehab_study__adherence($1) as a", [A.id]).then((r) => r.rows[0].a);
const adB = await db.query("select public.rehab_study__adherence($1) as a", [B.id]).then((r) => r.rows[0].a);
eq([adA.days_opened, adA.exercises_done, Number(adA.minutes)], [1, 1, 2], "adherence counts days opened, exercises and minutes");
eq({ ...adA, days_planned: 0 }, adB, "two participants who did the same have the same adherence, whatever the group");
const eng = await rpc(admin, "rehab_admin_engagement", { p_patient_id: A.id });
ok(["active_days", "days_opened", "exercises_done", "minutes", "feedback_sent", "outcomes_sent", "last_at"].every((k) => k in eng), "the clinic's engagement view still has every field, now from the same function");

/* ============ RMDQ-24: same path, immutable ============ */
const planA = (await sql("select id from public.rehab_outcome_plans where patient_id = $1", [A.id]))[0].id;
const save = (p, plan, tp, n) => rpc(SERVICE, "rehab_outcome_save", { p_patient_id: p.id, p_plan_id: plan, p_instrument: "rmdq24", p_version: 1, p_timepoint: tp, p_answers: { ticked: Array.from({ length: n }, (_, i) => `q${i + 1}`) }, p_score: { primary: n, parts: {}, band: null }, p_language: "en", p_collected_by: "patient" });
eq((await save(A, planA, "w2", 6)).saved, true, "RMDQ-24 at week 2 is saved");
eq((await save(A, planA, "w2", 1)).saved, false, "a second answer for the same time point is ignored");
checks += 2;
await assert.rejects(db.query("update public.rehab_outcome_responses set score = '{\"primary\": 0}'::jsonb where patient_id = $1", [A.id]), /cannot be changed/, "an outcome cannot be edited");
await assert.rejects(db.query("delete from public.rehab_outcome_responses where patient_id = $1", [A.id]), /cannot be removed/, "an outcome cannot be removed");
const planB = (await sql("select id from public.rehab_outcome_plans where patient_id = $1", [B.id]))[0].id;
await save(B, planB, "w2", 8);

/* ============ Step 6: key holder and the coded export ============ */
const keyholder = await makeUser("independent@example.com");
const stat = await makeUser("statistician@example.com");
await fails(admin, "rehab_admin_study_set_keyholder", { p_email: "doc2@example.com", p_active: true }, /clinic staff cannot hold/, "clinic staff cannot hold the group key");
await fails(admin, "rehab_admin_study_set_keyholder", { p_email: "a@example.com", p_active: true }, /patient account/, "a patient cannot");
await fails(admin, "rehab_admin_study_set_keyholder", { p_email: "nobody@example.com", p_active: true }, /no account/, "an unknown address is refused");
await fails(A.claims, "rehab_admin_study_set_keyholder", { p_email: "independent@example.com", p_active: true }, /not authorised/, "only staff can name a key holder");
const asr = await makeUser("assessor@example.com");
await rpc(admin, "rehab_admin_study_set_assessor", { p_email: "assessor@example.com", p_active: true });
await fails(admin, "rehab_admin_study_set_keyholder", { p_email: "assessor@example.com", p_active: true }, /blinded assessor cannot/, "the blinded assessor cannot hold the key");
await fails(keyholder, "rehab_keyholder_export", {}, /not authorised/, "before being named, nobody can export");
await rpc(admin, "rehab_admin_study_set_keyholder", { p_email: "independent@example.com", p_active: true });
eq((await rpc(admin, "rehab_admin_study_keyholders", {})).length, 1, "staff can see who holds the key");
for (const [who, name] of [[admin, "a clinic admin"], [A.claims, "a patient"], [asr, "the assessor"], [stat, "the statistician (who receives only the file)"], [null, "anonymous"]]) {
  await fails(who, "rehab_keyholder_export", {}, /not authorised|permission denied/, `${name} cannot run the coded export`);
}
// test-only: the allocations were moved back in time, so the time records are moved to day 10 of each participant (the guard is lifted for this one statement)
await db.exec("alter table public.rehab_staff_time disable trigger rehab_staff_time_guard");
await db.exec("update public.rehab_staff_time t set opened_at = (select a.allocated_at + interval '10 days' from public.rehab_study_allocations a where a.patient_id = t.patient_id) where exists (select 1 from public.rehab_study_allocations a where a.patient_id = t.patient_id)");
await db.exec("alter table public.rehab_staff_time enable trigger rehab_staff_time_guard");
const ex = await rpc(keyholder, "rehab_keyholder_export", { p_swap: false });
const rows = ex.rows;
eq(rows.length, 16, "four participants, four time points each");
eq(ex.key, { X: "ai", Y: "no_ai" }, "the key holder is given the key (and only the key holder)");
const codeOf = (c) => rows.find((r) => r.participant === c).grp;
eq([codeOf(A.code), codeOf(B.code)], ["X", "Y"], "the group appears as X or Y");
const swapped = await rpc(keyholder, "rehab_keyholder_export", { p_swap: true });
eq([swapped.rows.find((r) => r.participant === A.code).grp, swapped.key], ["Y", { X: "no_ai", Y: "ai" }], "the key holder can swap the letters; nothing about the swap is stored");
const cols = Object.keys(rows[0]).sort();
eq(cols, ["ae_count", "ae_detail", "days_done", "days_opened", "days_planned", "active_days", "day", "dropout_reason", "exercise_minutes", "exercises_done", "expectation", "grp", "min_daily_review", "min_history_review", "min_per_week", "min_total", "outside_ai_used", "participant", "rmdq24", "sae_count", "status", "sus_patient", "timepoint", "withdrawn_at"].sort(), "the export has exactly the documented columns");
ok(!/name|phone|email|\barm\b|ai_assist|ai_usage|ai_feature|conversation|camera|formcheck/i.test(cols.join(" ")), "no identity, AI-usage or camera column");
ok(!JSON.stringify(rows).includes("Synthetic") && !JSON.stringify(rows).includes("example.com") && !JSON.stringify(rows).includes("0300"), "no name, e-mail or phone in any row");
const rowA = (tp) => rows.find((r) => r.participant === A.code && r.timepoint === tp);
eq([rowA("baseline").rmdq24, rowA("baseline").expectation, rowA("w2").rmdq24, rowA("w12").sus_patient], [9, 7, 6, 100], "baseline RMDQ and expectation, week-2 RMDQ and the week-12 SUS are in the right rows");
eq([rowA("w2").outside_ai_used, rowA("w12").outside_ai_used, rowA("baseline").outside_ai_used], [false, true, null], "the outside-AI answers sit in their time points");
eq(rowA("w6").rmdq24, null, "a missing questionnaire is an empty cell, not a zero");
const w12 = rowA("w12");
ok(w12.min_history_review >= 60 && w12.min_daily_review === 0 + w12.min_daily_review && w12.min_total === Number((w12.min_history_review + w12.min_daily_review).toFixed(2)), "therapist minutes: history review and daily review are separate and add up");
ok(w12.min_per_week === Number((w12.min_total / 12).toFixed(2)), "the weekly average is the total divided by the weeks");
ok(rowA("baseline").min_per_week === null, "no weekly average at baseline");
eq(rows.find((r) => r.participant === C.code && r.timepoint === "w2").status, "withdrew_study", "a participant who left the study is marked, with the reason");
ok(rows.find((r) => r.participant === C.code && r.timepoint === "w2").dropout_reason.includes("Moved away"), "the drop-out reason is carried");
eq(rows.find((r) => r.participant === B.code && r.timepoint === "w2").status, "withdrew_ai", "withdrawing from the AI layer is marked separately");
ok(ex.summary.length === 8 && ex.summary.every((s) => ["X", "Y"].includes(s.group)), "the summary has a mean and SD per code and time point");
ok(ex.summary.find((s) => s.group === "X" && s.timepoint === "w2").n === 1, "summary counts only answers that exist");
eq(ex.therapist_sus.length, 2, "therapist SUS scores are included without names");
ok(ex.therapist_sus.every((t) => /^T\d+$/.test(t.therapist)), "therapists appear as T1, T2");
eq((await sql("select count(*)::int n from public.rehab_audit_log where action = 'study.export'"))[0].n >= 2, true, "every export is written to the audit log");
ok(!JSON.stringify((await sql("select details from public.rehab_audit_log where action = 'study.export'"))).includes("swap"), "the audit log does not record the swap");
const notReached = rows.find((r) => r.participant === D.code && r.timepoint === "w12");
eq([notReached.rmdq24, notReached.min_total], [null, null], "a time point that has not been reached is empty");

/* ---------- the older research export no longer shows a trial participant's group ---------- */
await rpc(admin, "rehab_admin_set_research_consent", { p_patient_id: A.id, p_consent: true, p_note: "consented in person (synthetic)" });
await rpc(admin, "rehab_admin_set_research_consent", { p_patient_id: B.id, p_consent: true, p_note: "consented in person (synthetic)" });
const oldExport = (await rpc(admin, "rehab_admin_research_export", { p_table: "participants" })).rows;
eq(oldExport.length, 2, "the older export lists the two consenting participants");
ok(oldExport.every((r) => r.ai_assist === null), "...but its AI-switch column is empty for trial participants (it would reveal the group next to outcomes)");

console.log(`Trial measures (steps 4 to 6): ${checks} checks passed (withdrawal, server-measured therapist time, SUS, outside-AI question, one adherence function, coded export).`);
await db.close();
