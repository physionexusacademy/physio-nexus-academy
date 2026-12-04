/**
 * Synthetic fixtures for the trial validators (never real patient data): a throw-away study with a fixed allocation list, participants and a helper that enrols them.
 * One place, so when the enrolment steps change every validator follows.
 */
export const CONFIG = {
  regions: ["low_back"], age_min: 18, age_max: 65, min_nprs: 3, strata_cuts: [6],
  eligibility: [
    { id: "lbp_4_weeks", kind: "include", en: "Low back pain 4 weeks or more", ru: "x" },
    { id: "smartphone", kind: "include", en: "Has a smartphone", ru: "x" },
    { id: "reads_language", kind: "include", en: "Can read English or Roman Urdu", ru: "x" },
    { id: "red_flag", kind: "exclude", en: "Any red flag", ru: "x" },
    { id: "recent_surgery", kind: "exclude", en: "Recent spinal surgery", ru: "x" },
    { id: "pregnant", kind: "exclude", en: "Pregnant", ru: "x" },
  ],
  outcome_plan: [{ instrument: "rmdq24", version: 1, schedule: "standard" }, { instrument: "nprs", version: 1, schedule: "standard" }],
  primary: { instrument: "therapist_minutes_per_week", timepoint: "w12" }, target_per_arm: 0,
  // synthetic stop rules (the real wording and thresholds are the researcher's: see OPEN_ITEMS.md)
  auto_release: false, enrolment_language: "english_only_until_roman_urdu_validated", stop_rules: [{ id: "serious_related_ae", text: "Synthetic stop rule for tests", threshold: 1 }], notify: { en: "", ru: "" },
};
export const SCREEN = (nprs, extra = {}) => ({ region: "low_back", nprs, answers: { lbp_4_weeks: true, smartphone: true, reads_language: true, red_flag: false, recent_surgery: false, pregnant: false, ...extra } });
export const CONSENT = { given: true, method: "in_person_written", version: "C1", obtained_at: new Date(Date.now() - 3600_000).toISOString() };
/** A synthetic baseline (RMDQ-24 answers and the 0-10 expectation question): the enrolment function refuses to allocate without one. */
export const BASELINE = { language: "en", rmdq_answers: Array.from({ length: 24 }, (_, i) => i < 9), expectation: 7 };
export const STUDY = (over = {}) => ({ code: "RV-FIX-01", title: "Synthetic fixture study", version: "1.0", config: CONFIG, ethics_ref: "ERC/TEST/1", ethics_date: "2026-11-01", registry_id: null, consent_version: "C1", ...over });
// group 3-5 goes ai, no_ai, no_ai, ai, ... ; group 6-10 goes no_ai, ai, ai, no_ai, ...
export const LIST = [];
for (const [s, pattern] of [["3-5", ["ai", "no_ai", "no_ai", "ai"]], ["6-10", ["no_ai", "ai", "ai", "no_ai"]]]) {
  for (let i = 1; i <= 8; i++) LIST.push({ stratum: s, position: i, arm: pattern[(i - 1) % 4] });
}

/** A synthetic frozen AI configuration (the model id is a made-up exact id, not a real one). */
export const TEST_AI_CONFIG = {
  p_version: 1, p_config_hash: "a".repeat(64), p_provider: "anthropic", p_model_id: "claude-test-model-20260101",
  p_settings: { intake: { maxTokens: 380 }, coach: { maxTokens: 420 }, checkin: { maxTokens: 200 } }, p_prompts: [{ file: "prompts.ts", sha256: "b".repeat(64) }], p_reason: "Synthetic configuration for tests",
};
export async function registerTestAiConfig(h) {
  return h.rpc(h.admin, "rehab_admin_ai_config_register", TEST_AI_CONFIG);
}

/** Opens a recruiting study with the fixed list. `h` carries the validator's helpers: { rpc, admin }. */
export async function startStudy(h, overrides = {}) {
  await registerTestAiConfig(h);   // a study cannot start recruiting without a registered frozen AI configuration
  await h.rpc(h.admin, "rehab_admin_study_save", { p_payload: STUDY(overrides) });
  await h.rpc(h.admin, "rehab_admin_study_load_sequence", { p_rows: LIST, p_source: "independent" });
  return h.rpc(h.admin, "rehab_admin_study_set_status", { p_to: "recruiting" });
}

/** Enrols a registered participant (screening, consent, allocation). Returns the function's answer, which includes the arm. */
export async function enrolParticipant(h, patient, nprs = 4, extra) {
  return h.rpc(h.admin, "rehab_admin_study_enrol", { p_patient_id: patient.id, p_screen: SCREEN(nprs, extra), p_consent: CONSENT, p_baseline: BASELINE });
}
