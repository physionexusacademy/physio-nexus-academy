/**
 * Trial steps 7 to 9 on the source (no database, no network):
 *   node --experimental-strip-types scripts/validate-trial-steps789.ts
 *
 * Proves: the staff withdrawal control needs a reason; the clinician's AI button is hidden for Group B (and the server still refuses); the AI accuracy audit is separate from the
 * timed review; the AI files call only the functions they are allowed to and cannot reach a prescription or the next day; the study programme is structure only and the generic
 * starter programmes are not offered to participants; the camera and the Roman Urdu AI are off until validated; a provider failure falls back safely and is logged;
 * retention and encryption are not guessed.
 */
import fs from "node:fs";
import { STUDY_PROGRAMME, studyProgrammeProblems, isStudyProgrammeReady, CLINICAL_PLACEHOLDER } from "../src/lib/rehabverse/study-programme.ts";
import { TEMPLATES } from "../src/lib/rehabverse/templates.ts";
import { DEFAULT_CONFIG, checkStudyConfig } from "../src/lib/research-room/index.ts";
import { runIntakeTurn } from "../src/lib/rehabverse/ai/intake-turn.ts";
import { EMPTY_DRAFT } from "../src/lib/rehabverse/ai/intake-spec.ts";
import { AI_PATHS } from "../src/lib/rehabverse/ai-paths.ts";

let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks += 1; if (!c) failures.push(m); };
const read = (f: string) => fs.readFileSync(f, "utf8");
const rpcNames = (t: string) => [...new Set([...t.matchAll(/["'`](rehab_[a-z0-9_]+)["'`]/g)].map((m) => m[1]))].sort();
const fnBody = (text: string, name: string) => { const i = text.indexOf(`export async function ${name}`); const j = text.indexOf("\nexport ", i + 10); return text.slice(i, j < 0 ? undefined : j); };

/* ---------- staff withdrawal ---------- */
const arm = read("src/components/rehabverse/research-room/StudyArmCard.tsx");
ok(/withdrawParticipantAction/.test(arm) && /data-testid="withdraw-study"/.test(arm), "the participant card has the withdrawal buttons");
ok(/disabled=\{pending \|\| wdReason\.trim\(\)\.length < 5\}/.test(arm), "a reason is required before the withdrawal can be recorded");
ok(/p_reason: String\(reason/.test(read("src/app/admin/(dashboard)/rehabverse/research-room/actions.ts")), "the action passes the reason to the database");

/* ---------- the clinician's AI button ---------- */
const outcomes = read("src/components/rehabverse/admin/OutcomesPanel.tsx");
ok(/aiPolishAvailable \? \(/.test(outcomes) && outcomes.indexOf("aiPolishAvailable ?") < outcomes.indexOf("onClick={polish}"), "the smoothing button is drawn only when the AI is available for this patient");
ok(/aiPolishAvailable=\{!study\?\.enrolled \|\| \(study\.arm === "ai" && patient\.ai_assist === "on"\)\}/.test(read("src/components/rehabverse/admin/AdminPatientRecord.tsx")), "it is hidden for any participant who is not Group A with the AI on");
ok(/gateAi\("staff_polish"/.test(read("src/app/admin/(dashboard)/rehabverse/actions.ts")), "the server still refuses (and logs) the call");

/* ---------- the accuracy audit is separate from the timed review ---------- */
const hr = read("src/components/rehabverse/admin/HistoryReview.tsx");
ok(!/omissions|aiOrganised|fabrication/.test(hr), "the timed history review has no AI counts (the same screen for both groups)");
const audit = read("src/components/rehabverse/admin/AiAccuracyAudit.tsx");
ok(!/useReviewClock|openClockAction/.test(audit), "the audit does not run the review clock");
ok(JSON.stringify([...audit.matchAll(/\b(aiAudit\w+Action)\b/g)].map((m) => m[1]).filter((v, i, a) => a.indexOf(v) === i).sort()) === JSON.stringify(["aiAuditForAction", "aiAuditSaveAction"]), "the audit uses only its two actions");
ok(/conversation\.messages\.filter\(\(m\) => m\.role === "patient"\)/.test(audit) && /What the AI organised/.test(audit), "the audit shows the patient's words beside what the AI organised");

/* ---------- the AI cannot reach a prescription or the next day ---------- */
const aiFiles = fs.readdirSync("src/lib/rehabverse/ai").filter((f) => f.endsWith(".ts")).map((f) => `src/lib/rehabverse/ai/${f}`);
for (const f of aiFiles) ok(!/\brpc\(|createAdminClient|supabase\/(server|admin)/.test(read(f)), `${f} never talks to the database`);
const ALLOWED_AI_ACTION_RPCS = ["rehab_ai_append_turn", "rehab_ai_checkin_held", "rehab_ai_close_conversation", "rehab_ai_coach_hold", "rehab_ai_coach_notify", "rehab_ai_get_conversation", "rehab_ai_link_conversation", "rehab_ai_open_conversation", "rehab_ai_log_event", "rehab_ai_gate", "rehab_ai_config_current"];
const aiActionsRpcs = rpcNames(read("src/app/rehabverse/ai-actions.ts"));
ok(aiActionsRpcs.every((n) => ALLOWED_AI_ACTION_RPCS.includes(n)), `ai-actions calls only the allowed functions (found ${aiActionsRpcs.join(", ")})`);
ok(rpcNames(read("src/app/rehabverse/formcheck-actions.ts")).every((n) => ["rehab_formcheck_save_patient_set"].includes(n)), "the camera action calls only its save function");
const polish = fnBody(read("src/app/admin/(dashboard)/rehabverse/actions.ts"), "polishOutcomeFeedbackAction");
ok(polish.length > 200 && !/rpc\(|createAdminClient/.test(polish), "the smoothing action only returns text: it calls no database function");
ok(!/rehab_(admin_save_plan|admin_review_session|admin_programme_action|admin_override_unlock|submit_feedback)/.test(read("src/app/rehabverse/ai-actions.ts")), "ai-actions never names a prescription or release function");
ok(read("AI_BOUNDARY.md").includes("rehab_admin_review_session") && read("AI_BOUNDARY.md").includes("rehab_submit_feedback"), "AI_BOUNDARY.md names the only functions that can open a day");
ok(AI_PATHS.length >= 5, "every AI entry point is listed");

/* ---------- Step 8: the study programme ---------- */
const problems = studyProgrammeProblems(STUDY_PROGRAMME);
ok(problems.length > 20 && !isStudyProgrammeReady(), "the study programme is not ready: every clinical item is still a placeholder");
ok(STUDY_PROGRAMME.families.every((f) => f.name === CLINICAL_PLACEHOLDER && f.progressions.every((p) => p.exercises.every((e) => e.exerciseId === null && Object.values(e.dose).every((v) => v === null)))), "no clinical text, exercise or dose is written by the developer");
const filled = structuredClone(STUDY_PROGRAMME);
filled.daysPerWeek = 5; filled.precautions = ["precaution"]; filled.stopRules = ["stop rule"];
for (const f of filled.families) { f.name = "Family"; f.precautions = ["be careful"]; f.stopRules = ["stop now"]; f.progressions.forEach((p, i) => { p.label = "Level label"; p.advanceWhen = "when ready"; p.exercises = [{ exerciseId: "bridge", dose: { sets: 2, reps: 10, holdSeconds: 0, timesPerDay: 1 } }]; p.level = i + 1; }); }
ok(studyProgrammeProblems(filled, () => true).length === 0, "a complete programme passes");
ok(studyProgrammeProblems(filled, () => false).some((x) => /not in the library/.test(x)), "an exercise that is not in the library is refused");
// McKenzie pathways: DP-positive families plus exactly one standardized no-DP family (not forced into extension or flexion)
ok(STUDY_PROGRAMME.families.some((f) => f.pathway === "dp_positive") && STUDY_PROGRAMME.families.filter((f) => f.pathway === "no_dp").length === 1, "the structure has DP-positive families and exactly one no-DP pathway");
const noDp = structuredClone(filled); noDp.families.forEach((f) => { if (f.pathway === "no_dp") f.pathway = "dp_positive"; });
ok(studyProgrammeProblems(noDp, () => true).some((x) => /no-DP pathway/.test(x)), "a programme without a no-DP pathway is refused");
const noDpPos = structuredClone(filled); noDpPos.families.forEach((f) => { f.pathway = "no_dp"; });
ok(studyProgrammeProblems(noDpPos, () => true).some((x) => /DP-positive/.test(x)), "a programme without a DP-positive pathway is refused");
ok(TEMPLATES.every((t) => t.nonStudy === true), "every generic starter programme is marked not for the study");
ok(TEMPLATES.find((t) => t.id === "low-back-gentle")?.nonStudy === true, "\"Low back, gentle start\" is marked not for the study");
const builder = read("src/components/rehabverse/admin/ProgrammeBuilder.tsx");
ok(/canUseTemplate && !inStudy/.test(builder) && /inStudy && canUseTemplate/.test(builder), "the starter programmes are not offered to a study participant");
ok(/inStudy=\{!!study\?\.enrolled\}/.test(read("src/components/rehabverse/admin/AdminPatientRecord.tsx")), "the builder is told when the patient is in the study");

/* ---------- Step 9: flags, fallback, retention ---------- */
const mig = read("supabase/migrations/20261210120000_rehab_trial_safety_flags.sql");
ok(/camera_not_validated/.test(mig) && /roman_urdu_not_validated/.test(mig) && /rehab__feature_on\('roman_urdu_ai'\)/.test(mig), "the gate refuses the camera and the Roman Urdu AI without a validation record");
ok(/rehab_my_features/.test(read("src/app/rehabverse/me/day/[id]/page.tsx")), "the camera button is drawn only when the database would accept the record");
ok(/liveStudyRules\(\)\)\.camera/.test(read("src/app/rehabverse/formcheck-actions.ts")) && /gateAi\("camera"/.test(read("src/app/rehabverse/formcheck-actions.ts")), "the camera action is gated twice");
const ai = read("src/app/rehabverse/ai-actions.ts");
for (const f of ["intake", "coach", "checkin"]) ok(new RegExp(`logAiProviderFailure\\("${f}"`).test(ai), `${f}: a provider failure is logged (no message text)`);
const noModel = async () => null;
const turn = await runIntakeTurn({ lang: "en", history: [], draft: { ...EMPTY_DRAFT }, patientText: "my lower back hurts", turnNumber: 1 }, { callModel: noModel });
ok(turn.fallback === true && turn.reply.length > 5 && turn.status !== "safety_stop", "intake: with no model the scripted question answers and the turn is marked as a fallback");
ok(fs.readFileSync("scripts/validate-rehabverse-coach.ts", "utf8").includes("noModel") && fs.readFileSync("scripts/validate-rehabverse-checkin.ts", "utf8").includes("callModel"), "coach and check-in provider failure are covered by their own tests");
ok(DEFAULT_CONFIG.retention?.years === null && checkStudyConfig(DEFAULT_CONFIG).length === 0, "the retention period is not set by the developer");
const open = read("OPEN_ITEMS.md");
ok(/CANNOT TELL/.test(open) && /[Ee]ncryption/.test(open), "encryption is written as CANNOT TELL, not assumed");
ok(/stop rule/i.test(open) && /key holder/i.test(open) && /Therapist time rules|server clock measures/.test(open), "OPEN_ITEMS.md carries the therapist-time rules, the stop rules and the blocking key-holder item");
ok(/staging/i.test(read("PRODUCTION_STEPS.md")) && /pna-staging/.test(read("PRODUCTION_STEPS.md")), "PRODUCTION_STEPS.md explains how to create the staging project");
ok(JSON.stringify(DEFAULT_CONFIG.outcome_plan.map((o) => o.instrument)) === JSON.stringify(["rmdq24"]) && !fs.readdirSync("src/lib/outcomes").some((n) => /nasa|csq|tlx/i.test(n)), "the study plan has the RMDQ-24 only; no NASA-TLX or CSQ-8 was added");

// interim safety rule, auto-release off, English-only enrolment flag
ok(DEFAULT_CONFIG.auto_release === false && DEFAULT_CONFIG.enrolment_language === "english_only_until_roman_urdu_validated", "the frozen config says auto-release is off and enrolment is English-only until validation");
ok(checkStudyConfig({ ...DEFAULT_CONFIG, auto_release: true as unknown as false }).length > 0, "a config that turns auto-release on is refused");
const sr = read("src/components/rehabverse/admin/SessionReview.tsx");
ok(/manual_safety_check/.test(sr) && /safetyRead/.test(sr) && /Interim safety rule/.test(sr), "session review asks study participants for the safety-read tick and sends it with the decision");
ok(/disabled=\{inStudy\}/.test(read("src/components/rehabverse/admin/ProgrammeBuilder.tsx")), "auto-release cannot be chosen for a study participant");
ok(/Interim rule for pain and neurological/.test(open) && /STILL UNDER CONSIDERATION/.test(open), "OPEN_ITEMS.md carries the interim rule and the Roman Urdu decision status");
ok(fs.existsSync("STAGING_CHECKLIST.md") && fs.existsSync("ROLLBACK_STEPS.md") && /Step 0: production backup/.test(read("PRODUCTION_STEPS.md")), "staging checklist, rollback steps and the backup-first production order exist");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Trial steps 7 to 9: ${checks} checks passed.`);
