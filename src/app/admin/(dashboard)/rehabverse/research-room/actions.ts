"use server";

import { randomBytes } from "node:crypto";
import { RehabError, getStudyOverview, isStaff, rpc } from "@/lib/rehabverse/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { instrumentFor } from "@/lib/outcomes/instruments";
import { checkStudyConfig, generateSequence, parseSequenceCsv, strataOf, type ConsentMethod, type StudyConfig } from "@/lib/research-room";

/**
 * Research Room actions (staff only; the database functions refuse anyone else and re-check every rule). The app adds the checks the database cannot make:
 * the instruments in the outcome plan must exist at the version named, and a study cannot start recruiting while one of them is not yet cleared for patients.
 */
export type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof RehabError ? e.code : "failed" });

export type StudyForm = {
  code: string; title: string; version: string; ethics_ref: string; ethics_date: string; registry_id: string; consent_version: string; config: StudyConfig;
};

export async function saveStudyAction(form: StudyForm): Promise<Result<{ problems?: string[] }>> {
  try {
    const problems = checkStudyConfig(form.config);
    for (const item of form.config.outcome_plan) if (!instrumentFor(item.instrument, item.version)) problems.push(`${item.instrument} version ${item.version} is not in the outcome library.`);
    if (problems.length) return { ok: false, error: problems[0] };
    await rpc("rehab_admin_study_save", { p_payload: { ...form, config: form.config } });
    return { ok: true };
  } catch (e) { return fail(e); }
}

/** A placeholder list for testing and small pilots: the seed is random, used once here and never stored or shown. */
export async function generateListAction(perGroup: number): Promise<Result<{ rows: number }>> {
  try {
    const overview = await getStudyOverview();
    if (!overview.study || overview.study.status !== "draft") return { ok: false, error: "no_draft_study" };
    const rows = generateSequence({ seed: randomBytes(24).toString("hex"), strata: strataOf(overview.study.config), perStratum: perGroup });
    const r = await rpc<{ rows: number }>("rehab_admin_study_load_sequence", { p_rows: rows, p_source: "generated" });
    return { ok: true, rows: r.rows };
  } catch (e) { return fail(e); }
}

/** A list prepared by an independent person (CSV: stratum,position,arm). Only counts come back; the arms are never shown. */
export async function importListAction(csv: string): Promise<Result<{ rows: number; warnings: string[] }>> {
  try {
    const overview = await getStudyOverview();
    if (!overview.study || overview.study.status !== "draft") return { ok: false, error: "no_draft_study" };
    if (csv.length > 600_000) return { ok: false, error: "file_too_large" };
    const parsed = parseSequenceCsv(csv, strataOf(overview.study.config));
    if (parsed.problems.length) return { ok: false, error: parsed.problems[0] };
    const r = await rpc<{ rows: number }>("rehab_admin_study_load_sequence", { p_rows: parsed.rows, p_source: "independent" });
    return { ok: true, rows: r.rows, warnings: parsed.warnings };
  } catch (e) { return fail(e); }
}

export async function startRecruitingAction(): Promise<Result<{ hash: string }>> {
  try {
    const overview = await getStudyOverview();
    if (!overview.study) return { ok: false, error: "no_draft_study" };
    for (const item of overview.study.config.outcome_plan) {
      const inst = instrumentFor(item.instrument, item.version);
      if (!inst) return { ok: false, error: `${item.instrument} is not in the outcome library` };
      if (inst.status !== "ready") return { ok: false, error: `${inst.short} is not cleared for patients yet (${inst.status.replace(/_/g, " ")}). Compare its wording with the official copy first.` };
    }
    const r = await rpc<{ hash: string }>("rehab_admin_study_set_status", { p_to: "recruiting" });
    return { ok: true, hash: r.hash };
  } catch (e) { return fail(e); }
}

export async function closeStudyAction(reason: string): Promise<Result> {
  try { await rpc("rehab_admin_study_set_status", { p_to: "closed", p_reason: reason }); return { ok: true }; } catch (e) { return fail(e); }
}

export type EnrolResult = { enrolled: true; arm: "ai" | "no_ai"; stratum: string; full_name: string; phone: string | null; preferred_language: "en" | "ru" } | { enrolled: false; reasons: string[] };

export type BaselineInput = { language: "en" | "ru"; rmdq_answers: boolean[]; expectation: number };

export async function enrolAction(patientId: string, screen: { region: string; nprs: number; answers: Record<string, boolean> },
  consent: { given: boolean; method: ConsentMethod; version: string; obtained_at: string; witness?: string; note?: string },
  baseline: BaselineInput): Promise<Result<{ result: EnrolResult }>> {
  try {
    // only the raw answers go to the database: it scores the questionnaires itself, and the arm is never an argument
    const clean: BaselineInput = { language: baseline.language === "ru" ? "ru" : "en", rmdq_answers: (baseline.rmdq_answers ?? []).map((v) => v === true), expectation: baseline.expectation };
    const result = await rpc<EnrolResult>("rehab_admin_study_enrol", { p_patient_id: patientId, p_screen: screen, p_consent: consent, p_baseline: clean });
    return { ok: true, result };
  } catch (e) { return fail(e); }
}

export async function screenOutAction(patientId: string, outcome: "excluded" | "declined", reasons: string[], note: string): Promise<Result> {
  try { await rpc("rehab_admin_study_screen_out", { p_patient_id: patientId, p_outcome: outcome, p_reasons: reasons, p_note: note || null }); return { ok: true }; } catch (e) { return fail(e); }
}

export async function overrideAiAction(patientId: string, aiOn: boolean, reason: string): Promise<Result> {
  try { await rpc("rehab_admin_study_override_ai", { p_patient_id: patientId, p_ai_on: aiOn, p_reason: reason }); return { ok: true }; } catch (e) { return fail(e); }
}

/* ---------- phase 2: the blinded outcome assessor ---------- */
export type StudyAssessor = { user_id: string; email: string; active: boolean; added_at: string };

export async function assessorsAction(): Promise<Result<{ assessors: StudyAssessor[] }>> {
  try { return { ok: true, assessors: await rpc<StudyAssessor[]>("rehab_admin_study_assessors") }; } catch (e) { return fail(e); }
}

export async function setAssessorAction(email: string, active: boolean): Promise<Result> {
  try {
    await rpc("rehab_admin_study_set_assessor", { p_email: String(email ?? "").trim().slice(0, 200), p_active: !!active });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof RehabError ? e.message.replace(/^rehab:\s*/, "") : "failed" };
  }
}

/* ---------- phase 3: safety reports, protocol deviations, monitoring ---------- */
const message = (e: unknown) => (e instanceof RehabError ? e.message.replace(/^rehab:\s*/, "") : "failed");

export type SafetyReport = {
  id: string; adverse_event_id: string; version: number; serious: boolean; criteria: string[]; relatedness: string; expectedness: string; outcome: string;
  onset_date: string; aware_at: string; report_due_at: string | null; ethics_reported_at: string | null; ethics_ref: string | null; note: string | null; created_at: string;
};
export type SafetyInput = {
  criteria: string[]; relatedness: string; expectedness: string; outcome: string; onset_date: string; aware_at: string;
  ethics_reported_at?: string; ethics_ref?: string; note?: string;
};

export async function safetyReportsAction(patientId: string): Promise<Result<{ reports: SafetyReport[] }>> {
  try { return { ok: true, reports: await rpc<SafetyReport[]>("rehab_admin_safety_reports", { p_patient_id: patientId }) }; } catch (e) { return fail(e); }
}

export async function saveSafetyReportAction(adverseEventId: string, input: SafetyInput): Promise<Result<{ version: number; report_due_at: string | null }>> {
  try {
    const r = await rpc<{ version: number; report_due_at: string | null }>("rehab_admin_safety_report", { p_adverse_event_id: adverseEventId, p_payload: input });
    return { ok: true, version: r.version, report_due_at: r.report_due_at };
  } catch (e) { return { ok: false, error: message(e) }; }
}

export async function logDeviationAction(patientId: string, kind: string, description: string, occurredOn: string): Promise<Result> {
  try {
    await rpc("rehab_admin_study_log_deviation", { p_patient_id: patientId, p_kind: kind, p_description: String(description ?? "").slice(0, 1000), p_occurred_on: occurredOn });
    return { ok: true };
  } catch (e) { return { ok: false, error: message(e) }; }
}

/* ---------- DRAFT: baseline McKenzie-based assessment (see supabase/migrations/20261211120000_rehab_dp_assessment.sql) ---------- */
export type DpMovement = { movement: string; pain_before: number; pain_after: number; effect: string };
export type DpInput = { movements: DpMovement[]; directional_preference: string; centralization: string; peripheralization: string; most_distal_before: string; most_distal_after: string; assessor_credential: string; assessor_note: string };
export type DpRecord = { recorded: false } | ({ recorded: true; revision: number; revisions: number; pathway: "dp_positive" | "no_dp"; recorded_at: string } & Omit<DpInput, "assessor_note"> & { assessor_note: string | null });

/** Null when the database part is not live yet (the form then stays hidden). */
export async function getDpAssessmentAction(patientId: string): Promise<DpRecord | null> {
  try { return await rpc<DpRecord>("rehab_admin_dp_get", { p_patient_id: patientId }); } catch { return null; }
}
export async function saveDpAssessmentAction(patientId: string, input: DpInput): Promise<Result<{ revision: number; pathway: string }>> {
  try {
    const r = await rpc<{ revision: number; pathway: string }>("rehab_admin_dp_save", { p_patient_id: patientId, p_in: input });
    return { ok: true, revision: r.revision, pathway: r.pathway };
  } catch (e) { return { ok: false, error: message(e) }; }
}

export type StudyMonitor = {
  study: null | { code: string; status: string; primary: string; primary_timepoint: string; target_per_arm: number };
  recruitment?: { allocated: number; by_arm: { ai: number; no_ai: number }; first_at: string | null; last_at: string | null; by_month: { month: string; n: number }[] };
  followup?: { timepoint: string; ai_due: number; ai_done: number; no_ai_due: number; no_ai_done: number }[];
  lost_primary?: { ai: number; no_ai: number };
  discontinued?: { ai: number; no_ai: number };
  balance?: { arm: "ai" | "no_ai"; n: number; age_mean: number | null; age_sd: number | null; nprs_mean: number | null; nprs_sd: number | null; female: number; male: number; strata: Record<string, number> | null }[];
  deviations?: { ai_override: number; other: Record<string, number> };
  safety?: {
    adverse_events: { ai: number; no_ai: number }; serious: { ai: number; no_ai: number }; serious_related: number; not_assessed: number; overdue: number; due_soon: number;
    review_threshold: number; review_needed: boolean;
  };
};

export async function monitorAction(): Promise<Result<{ monitor: StudyMonitor }>> {
  try { return { ok: true, monitor: await rpc<StudyMonitor>("rehab_admin_study_monitor") }; } catch (e) { return fail(e); }
}

/**
 * Pilot adherence: of the days released to allocated participants (current study), how many the participant finished (feedback sent).
 * Counted the same way in both arms and reported only as one total (no arm split), like the other process measures.
 */
export async function pilotAdherenceAction(): Promise<Result<{ released: number; done: number }>> {
  if (!(await isStaff())) return { ok: false, error: "not_authorised" };
  try {
    const admin = createAdminClient();
    const { data: study } = await admin.from("rehab_studies").select("id").in("status", ["recruiting", "closed"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!study) return { ok: true, released: 0, done: 0 };
    const { data: alloc } = await admin.from("rehab_study_allocations").select("patient_id").eq("study_id", study.id);
    const patients = (alloc ?? []).map((a) => a.patient_id as string);
    if (!patients.length) return { ok: true, released: 0, done: 0 };
    const { data: programmes } = await admin.from("rehab_programmes").select("id").in("patient_id", patients);
    const ids = (programmes ?? []).map((p) => p.id as string);
    if (!ids.length) return { ok: true, released: 0, done: 0 };
    const { data: sessions } = await admin.from("rehab_sessions").select("status").in("programme_id", ids).in("status", ["unlocked", "awaiting_review", "reviewed"]);
    const released = sessions?.length ?? 0;
    const done = (sessions ?? []).filter((x) => x.status !== "unlocked").length;
    return { ok: true, released, done };
  } catch (e) { return fail(e); }
}

/* ---------- the frozen AI configuration ---------- */
export type AiConfigHistory = { version: number; config_hash: string; provider: string; model_id: string; reason: string; registered_by: string; created_at: string };
export type AiGateRow = { id: number; participant_code: string | null; feature: string; endpoint: string; kind: string; reason: string; config_version: number | null; created_at: string };

export async function aiConfigAction(): Promise<Result<{ history: AiConfigHistory[]; log: AiGateRow[] }>> {
  try {
    const [history, log] = await Promise.all([rpc<AiConfigHistory[]>("rehab_admin_ai_config_history"), rpc<AiGateRow[]>("rehab_admin_ai_gate_log", { p_limit: 100 })]);
    return { ok: true, history, log };
  } catch (e) { return fail(e); }
}

/**
 * Registers the configuration that is in the CODE as the next version. The browser sends only the reason: the model id, settings and hashes always come from
 * trial-config.ts (so nothing can be registered that the code does not actually run), and an invalid configuration (placeholder, alias) is refused here and in the database.
 */
export async function registerAiConfigAction(reason: string): Promise<Result<{ version: number; while_recruiting: boolean }>> {
  try {
    const { TRIAL_AI_CONFIG: c, validateAiConfig, configHash } = await import("@/lib/rehabverse/ai/trial-config");
    const problems = validateAiConfig(c);
    if (problems.length) return { ok: false, error: `The configuration in the code cannot run: ${problems.join(", ")}` };
    const out = await rpc<{ version: number; while_recruiting: boolean }>("rehab_admin_ai_config_register", {
      p_version: c.version, p_config_hash: await configHash(c), p_provider: c.provider, p_model_id: c.modelId,
      p_settings: c.settings, p_prompts: [...c.prompts, ...c.guards], p_reason: String(reason ?? "").trim().slice(0, 500),
    });
    return { ok: true, ...out };
  } catch (e) { return fail(e); }
}

/* ───────────── study roles: the key holder, and the therapist's usability scale ───────────── */
export type KeyholderRow = { user_id: string; email: string; active: boolean; added_at: string };
export async function keyholdersAction(): Promise<{ ok: true; rows: KeyholderRow[] } | { ok: false; error: string }> {
  try { return { ok: true, rows: await rpc<KeyholderRow[]>("rehab_admin_study_keyholders") }; } catch (e) { return fail(e); }
}
export async function setKeyholderAction(email: string, active: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  try { await rpc("rehab_admin_study_set_keyholder", { p_email: String(email ?? "").trim().slice(0, 200), p_active: active === true }); return { ok: true }; }
  catch (e) { return e instanceof RehabError ? { ok: false, error: e.message.replace(/^rehab:\s*/, "") } : { ok: false, error: "failed" }; }
}
export async function therapistSusAction(answers: number[], language: "en" | "ru"): Promise<{ ok: true; saved: boolean } | { ok: false; error: string }> {
  try { const r = await rpc<{ saved: boolean }>("rehab_admin_sus_submit", { p_answers: answers, p_language: language === "ru" ? "ru" : "en" }); return { ok: true, saved: r.saved }; } catch (e) { return fail(e); }
}

/* ───────────── steps 7 to 9: withdrawal by staff, AI accuracy audit, go-live facts, features kept off until validated ───────────── */
const say = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof RehabError ? e.message.replace(/^rehab:\s*/, "") : "failed" });

/** Staff record that a participant has withdrawn (a reason is required). The database stops collecting from that moment. */
export async function withdrawParticipantAction(patientId: string, scope: "ai_only" | "study", reason: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(patientId ?? "") || (scope !== "ai_only" && scope !== "study")) return { ok: false, error: "invalid request" };
    await rpc("rehab_admin_study_withdraw", { p_patient_id: patientId, p_scope: scope, p_reason: String(reason ?? "").trim().slice(0, 500) });
    return { ok: true };
  } catch (e) { return say(e); }
}

export type AiAudit = { omissions: number; errors: number; fabrications: number; note: string | null; created_at: string } | null;
export async function aiAuditForAction(assessmentId: string): Promise<{ ok: true; audit: AiAudit } | { ok: false; error: string }> {
  try { return { ok: true, audit: await rpc<AiAudit>("rehab_admin_ai_audit_for", { p_assessment_id: assessmentId }) }; } catch (e) { return say(e); }
}
export async function aiAuditSaveAction(assessmentId: string, counts: { omissions: number; errors: number; fabrications: number }, note: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const n = (v: number) => Math.max(0, Math.min(50, Math.round(Number(v) || 0)));
    await rpc("rehab_admin_ai_audit_save", { p_assessment_id: assessmentId, p_omissions: n(counts.omissions), p_errors: n(counts.errors), p_fabrications: n(counts.fabrications), p_note: String(note ?? "").slice(0, 500) || null });
    return { ok: true };
  } catch (e) { return say(e); }
}
export type AiAuditSummary = { audited: number; waiting: number; omissions: number; errors: number; fabrications: number };
export type Readiness = { study: string | null; status: string | null; primary: string | null; stop_rules_total: number; stop_rules_set: number; retention_years: number | null; auto_release_off?: boolean; english_only_rule?: boolean; consent_version: string | null; ethics_ref: string | null;
  ai_config_registered: boolean; assessor_named: boolean; keyholder_named: boolean; camera_on: boolean; roman_urdu_ai_on: boolean };
export type FeatureValidations = { records: { feature: string; record: string; created_at: string }[]; on: { camera: boolean; roman_urdu_ai: boolean } };
export async function readinessAction(): Promise<{ ok: true; readiness: Readiness; features: FeatureValidations; audit: AiAuditSummary } | { ok: false; error: string }> {
  try {
    const [readiness, features, audit] = await Promise.all([rpc<Readiness>("rehab_admin_study_readiness"), rpc<FeatureValidations>("rehab_admin_feature_validations"), rpc<AiAuditSummary>("rehab_admin_ai_audit_summary")]);
    return { ok: true, readiness, features, audit };
  } catch (e) { return say(e); }
}
export async function addValidationAction(feature: "camera" | "roman_urdu_ai", record: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (feature !== "camera" && feature !== "roman_urdu_ai") return { ok: false, error: "invalid request" };
    await rpc("rehab_admin_feature_validation_add", { p_feature: feature, p_record: String(record ?? "").trim().slice(0, 500) });
    return { ok: true };
  } catch (e) { return say(e); }
}
