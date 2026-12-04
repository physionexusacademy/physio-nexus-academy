import { THERAPIST_PRIMARY, type EligibilityItem, type OutcomePlanItem, type Progression, type StopRule, type StudyConfig } from "./types.ts";

/**
 * Defaults for a study of adults with non-specific low back pain. The primary outcome is the therapist's time per patient per week (measured by the server); the
 * RMDQ-24 is a secondary outcome. The RMDQ is not valid for neck pain (its neck counterpart, the NDI, needs the author's permission), so neck pain is off by default.
 * Every value is a starting point for the ethics application, not a clinical decision.
 */
export const DEFAULT_ELIGIBILITY: EligibilityItem[] = [
  { id: "lbp_4_weeks", kind: "include", en: "Non-specific low back pain for 4 weeks or more", ru: "Kamar ka dard (koi wazeh wajah nahi) 4 hafte ya zyada se" },
  { id: "smartphone", kind: "include", en: "Can use a smartphone with internet and a front camera", ru: "Smartphone, internet aur front camera istemal kar sakta/sakti hai" },
  { id: "reads_language", kind: "include", en: "Can read English or Roman Urdu", ru: "English ya Roman Urdu parh sakta/sakti hai" },
  { id: "red_flag", kind: "exclude", en: "Any red flag: suspected fracture, infection, cancer, cauda equina signs (bladder or bowel change, saddle numbness, worsening leg weakness)", ru: "Koi red flag: fracture, infection, cancer ka shak, ya cauda equina ki alamat (peshab/pakhana mein tabdeeli, saddle area sun, taang ki barhti kamzori)" },
  { id: "recent_surgery", kind: "exclude", en: "Spinal surgery in the last 6 months", ru: "Pichle 6 mahine mein spine ki surgery" },
  { id: "pregnant", kind: "exclude", en: "Currently pregnant", ru: "Is waqt hamila hain" },
];

export const DEFAULT_OUTCOME_PLAN: OutcomePlanItem[] = [
  // the trial's patient-reported outcome is the RMDQ-24 only (start, 2, 6 and 12 weeks); other instruments stay in the library but are not part of the study flow
  { instrument: "rmdq24", version: 1, schedule: "standard" },
];

/** Stop rules: the researcher supplies the wording and the threshold of each. Until then each is a visible placeholder and recruiting cannot start (the database refuses). */
export const DEFAULT_STOP_RULES: StopRule[] = [
  { id: "pain_rise", text: "[CLINICAL CONTENT: Dr. Raza to supply] (pain increase)", threshold: null },
  { id: "new_neuro_sign", text: "[CLINICAL CONTENT: Dr. Raza to supply] (new neurological sign)", threshold: null },
  { id: "red_flag", text: "[CLINICAL CONTENT: Dr. Raza to supply] (red flag)", threshold: null },
  { id: "serious_related_ae", text: "[CLINICAL CONTENT: Dr. Raza to supply] (serious related adverse events)", threshold: null },
];

export const DEFAULT_CONFIG: StudyConfig = {
  regions: ["low_back"],
  age_min: 18,
  age_max: 65,
  min_nprs: 3,
  strata_cuts: [6],
  eligibility: DEFAULT_ELIGIBILITY,
  outcome_plan: DEFAULT_OUTCOME_PLAN,
  primary: { instrument: THERAPIST_PRIMARY, timepoint: "w12" },
  stop_rules: DEFAULT_STOP_RULES,
  auto_release: false,
  enrolment_language: "english_only_until_roman_urdu_validated",
  retention: { years: null, rule: "[CLINICAL CONTENT: Dr. Raza to supply]" },
  target_per_arm: 0,
  notify: { en: "", ru: "" },
  ai_model: "",
  camera: false,
  progression: undefined,
};

/** Common pilot criteria (Thabane 2010; Avery 2017 traffic-light approach). Starting points: the team sets its own before recruiting starts. */
export const DEFAULT_PROGRESSION: Progression = { recruit_per_month: 8, retention_pct: 70, adherence_pct: 60, primary_pct: 80 };

/** Traffic light for one feasibility criterion: green at or above the target, amber up to 10 points (or 20% of a rate) below, red below that. */
export function progressionLight(value: number | null, target: number, kind: "pct" | "rate"): "green" | "amber" | "red" | "none" {
  if (value === null || !Number.isFinite(value)) return "none";
  if (value >= target) return "green";
  const amberFloor = kind === "pct" ? target - 10 : target * 0.8;
  return value >= amberFloor ? "amber" : "red";
}

const INT = (n: unknown) => typeof n === "number" && Number.isInteger(n);

/** Plain-language problems with a study's rules (empty when fine). Mirrors the database check so the form can say what is wrong before saving. */
export function checkStudyConfig(c: StudyConfig): string[] {
  const out: string[] = [];
  if (!c.regions.length || c.regions.some((r) => r !== "low_back" && r !== "neck")) out.push("Choose low back and/or neck.");
  if (!INT(c.age_min) || !INT(c.age_max) || c.age_min < 18 || c.age_max < c.age_min || c.age_max > 110) out.push("The age range must be within 18 to 110.");
  if (!INT(c.min_nprs) || c.min_nprs < 0 || c.min_nprs > 9) out.push("The lowest pain score must be 0 to 9.");
  if (!Array.isArray(c.strata_cuts) || c.strata_cuts.length > 3) out.push("Use at most 3 cut points for the pain bands.");
  else {
    let prev = -1;
    for (const cut of c.strata_cuts) {
      if (!INT(cut) || cut <= prev || cut <= c.min_nprs || cut > 10) { out.push("Pain cut points must rise and sit above the lowest score."); break; }
      prev = cut;
    }
  }
  if (!c.eligibility.length || c.eligibility.length > 20) out.push("Give between 1 and 20 eligibility questions.");
  const ids = new Set<string>();
  for (const e of c.eligibility) {
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(e.id)) out.push(`The question id "${e.id}" is not valid (lower-case letters, digits and underscores).`);
    if (ids.has(e.id)) out.push(`The question id "${e.id}" is repeated.`);
    ids.add(e.id);
    if (e.en.trim().length < 5) out.push(`Question "${e.id}" needs English wording.`);
  }
  if (!c.outcome_plan.length || c.outcome_plan.length > 8) out.push("Choose between 1 and 8 outcome measures.");
  const inst = new Set<string>();
  for (const o of c.outcome_plan) {
    if (inst.has(o.instrument)) out.push(`${o.instrument} is chosen twice.`);
    inst.add(o.instrument);
  }
  if (c.primary.instrument !== THERAPIST_PRIMARY && !inst.has(c.primary.instrument)) out.push("The primary outcome must be the therapist time or one of the chosen outcome measures.");
  for (const r of c.stop_rules ?? []) {
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(r.id) || r.text.trim().length < 5 || (r.threshold !== null && !(INT(r.threshold) && r.threshold >= 0 && r.threshold <= 999))) { out.push(`Stop rule "${r.id}" is not valid.`); break; }
  }
  if (c.auto_release !== undefined && c.auto_release !== false) out.push("Automatic release of the next day must be off in the trial.");
  if (c.enrolment_language !== undefined && c.enrolment_language !== "english_only_until_roman_urdu_validated") out.push("The enrolment language rule is not valid.");
  if (c.retention && c.retention.years !== null && !(INT(c.retention.years) && c.retention.years >= 0 && c.retention.years <= 99)) out.push("The retention period must be a whole number of years.");
  if (!INT(c.target_per_arm) || c.target_per_arm < 0 || c.target_per_arm > 5000) out.push("The target per arm must be 0 to 5000 (0 until the sample size is calculated).");
  if (c.ai_model !== undefined && c.ai_model !== "" && !/^(claude-[a-z0-9.-]{3,60}|groq:[\w./-]{3,80}|@cf\/[\w./-]{3,80})$/.test(c.ai_model)) out.push("The locked AI model must be a model id (claude-…, groq:… or @cf/…), or empty for no lock.");
  if (c.progression) {
    const p = c.progression;
    if (![p.recruit_per_month, p.retention_pct, p.adherence_pct, p.primary_pct].every((n) => INT(n) && n >= 0)) out.push("Progression criteria must be whole numbers.");
    if ([p.retention_pct, p.adherence_pct, p.primary_pct].some((n) => n > 100)) out.push("Progression percentages must be 0 to 100.");
  }
  return out;
}

/** The pain bands, in the same form the database uses ("3-5", "6-10"). */
export function strataOf(c: Pick<StudyConfig, "min_nprs" | "strata_cuts">): string[] {
  const cuts = [...c.strata_cuts].sort((a, b) => a - b);
  const out: string[] = [];
  let start = c.min_nprs;
  for (const cut of cuts) { out.push(`${start}-${cut - 1}`); start = cut; }
  out.push(`${start}-10`);
  return out;
}

/** Which band a baseline pain score falls in, or null when it is below the lowest eligible score. */
export function stratumFor(c: Pick<StudyConfig, "min_nprs" | "strata_cuts">, nprs: number): string | null {
  if (!Number.isInteger(nprs) || nprs < c.min_nprs || nprs > 10) return null;
  for (const s of strataOf(c)) {
    const [lo, hi] = s.split("-").map(Number);
    if (nprs >= lo && nprs <= hi) return s;
  }
  return null;
}

/** Plain wording for the reasons the database records (screening log and flow diagram). */
export function reasonLabel(reason: string, config?: StudyConfig): string {
  const fixed: Record<string, string> = {
    region_not_in_study: "Pain region not in this study",
    pain_below_minimum: "Baseline pain below the minimum",
    age_outside_range: "Age outside the study range",
    rejected_at_approval: "Account request rejected before screening",
    declined: "Declined to take part",
    clinical_judgement: "Not suitable (clinical judgement)",
    unreachable: "Could not be reached",
  };
  if (fixed[reason]) return fixed[reason];
  const id = reason.startsWith("not_") ? reason.slice(4) : reason;
  const item = config?.eligibility.find((e) => e.id === id);
  if (item) return reason.startsWith("not_") ? `Does not meet: ${item.en}` : `Excluded: ${item.en}`;
  return reason.replace(/_/g, " ");
}
