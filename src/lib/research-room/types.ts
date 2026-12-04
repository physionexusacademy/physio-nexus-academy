/** Research Room: shared types. Plain data, no React and no database, so the same code runs on the server, in the browser and in node tests. */
export type Arm = "ai" | "no_ai";
export type Region = "low_back" | "neck";
export type Bilingual = { en: string; ru: string };

export type EligibilityItem = { id: string; kind: "include" | "exclude"; en: string; ru: string };
export type OutcomePlanItem = { instrument: string; version: number; schedule: "standard" | "intensive" | "single" };

/** The rules of a study. The database re-checks the parts it depends on (age, pain bands, regions, eligibility, outcome plan). */
export type StudyConfig = {
  regions: Region[];
  age_min: number;
  age_max: number;
  /** Lowest baseline pain score (NPRS 0–10) that can be enrolled. */
  min_nprs: number;
  /** Each cut point starts a new pain band, e.g. min 3 and [6] gives the bands "3-5" and "6-10". */
  strata_cuts: number[];
  eligibility: EligibilityItem[];
  outcome_plan: OutcomePlanItem[];
  /** The primary outcome: "therapist_minutes_per_week" (measured by the server) or one of the chosen questionnaires. */
  primary: { instrument: string; timepoint: "w12" };
  /** Stop rules: the researcher's wording and threshold. Recruiting cannot start while one has no threshold. */
  stop_rules?: StopRule[];
  /** Fixed trial choices, frozen with the rules: the physiotherapist opens every day (no automatic release), and only English readers are enrolled until the Roman Urdu AI has a validation record. */
  auto_release?: false;
  enrolment_language?: "english_only_until_roman_urdu_validated";
  /** How long the data are kept (years) and what happens after: the researcher's decision; empty until decided. */
  retention?: { years: number | null; rule: string };
  target_per_arm: number;
  notify: Bilingual;
  /**
   * Pilot settings (optional; older studies have none). Frozen with the rest of the rules when recruiting starts.
   * ai_model: while the study recruits, every AI chat uses only this model (no fallback to another service), so the intervention cannot change mid-study.
   * camera: whether the camera form check is part of the AI arm; off unless switched on (its accuracy is not yet validated).
   * progression: the pre-set feasibility criteria for going on to the full trial, shown as traffic lights in the monitor.
   */
  ai_model?: string;
  camera?: boolean;
  progression?: Progression;
};

/** Feasibility criteria for a pilot: green at or above the value, amber within 10 points below, red further below. */
export type StopRule = { id: string; text: string; threshold: number | null };
export const THERAPIST_PRIMARY = "therapist_minutes_per_week";

export type Progression = { recruit_per_month: number; retention_pct: number; adherence_pct: number; primary_pct: number };

export type SequenceRow = { stratum: string; position: number; arm: Arm };

export type StudyRecord = {
  id: string;
  code: string;
  title: string;
  version: string;
  status: "draft" | "recruiting" | "closed";
  config: StudyConfig;
  ethics_ref: string | null;
  ethics_date: string | null;
  registry_id: string | null;
  consent_version: string | null;
  sequence_source: "independent" | "generated" | null;
  frozen_at: string | null;
  frozen_hash: string | null;
  closed_at: string | null;
};

export type StudyOverview = {
  study: StudyRecord | null;
  list?: { stratum: string; total: number; left: number }[];
  flow?: { screened: number; excluded: number; declined: number; allocated: number; allocated_ai: number | null; allocated_no_ai: number | null; deviations: number };
  exclusion_reasons?: { reason: string; n: number }[];
};

export type QueueEntry = {
  id: string; reference_code: string; full_name: string; age_years: number; sex: string | null; city: string | null; phone: string | null;
  preferred_language: "en" | "ru"; created_at: string; screened: "eligible" | "excluded" | "declined" | null;
};
export type StudyQueue = { recruiting: boolean; waiting: QueueEntry[] };

export type StudyLog = {
  screening: { reference_code: string; full_name: string; outcome: string; reasons: string[]; baseline_nprs: number | null; screened_at: string }[];
  allocations: { reference_code: string; full_name: string; stratum: string; arm: Arm; allocated_at: string }[];
};

export type StudyPatient =
  | { enrolled: false }
  | { enrolled: true; arm: Arm; stratum: string; allocated_at: string; withdrawn_ai?: boolean; withdrawn_study?: boolean; deviations: { received_ai: "on" | "off"; reason: string; recorded_at: string }[] };

export type ConsentMethod = "in_person_written" | "remote_recorded" | "verbal_witnessed";
