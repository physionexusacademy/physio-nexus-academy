/**
 * The study's McKenzie-based programme: STRUCTURE ONLY. Every clinical word, number and exercise choice is the researcher's to supply, so each is a visible placeholder.
 * The programme is "ready" only when nothing is a placeholder: until then the builder says so and the generic starter programmes are not offered to study participants.
 *
 *   families      the groups of exercises (named by the researcher)
 *   progressions  ordered levels inside a family: which exercises, at what dose, and when to move up
 *   dose          sets, repetitions, hold time and times per day, per exercise
 *   precautions   what to tell the patient to watch for (per family and for the whole programme)
 *   stop rules    when the participant should stop the exercise (per family and for the whole programme); the study's own stop rules are in the study configuration
 */
export const CLINICAL_PLACEHOLDER = "[CLINICAL CONTENT: Dr. Raza to supply]";

export type Dose = { sets: number | null; reps: number | null; holdSeconds: number | null; timesPerDay: number | null };
export type StudyExercise = { exerciseId: string | null; dose: Dose };
export type StudyProgression = { level: number; label: string; exercises: StudyExercise[]; advanceWhen: string };
/** dp_positive: individualized directional exercises for participants with a directional preference. no_dp: the standardized alternative active programme (no forced extension or flexion). */
export type Pathway = "dp_positive" | "no_dp";
export type StudyFamily = { id: string; name: string; pathway: Pathway; progressions: StudyProgression[]; precautions: string[]; stopRules: string[] };
export type StudyProgrammeSpec = { id: string; framework: string; families: StudyFamily[]; precautions: string[]; stopRules: string[]; daysPerWeek: number | null };

const EMPTY_DOSE: Dose = { sets: null, reps: null, holdSeconds: null, timesPerDay: null };
const family = (id: string, pathway: Pathway): StudyFamily => ({
  id, name: CLINICAL_PLACEHOLDER, pathway,
  progressions: [1, 2, 3, 4].map((level) => ({ level, label: CLINICAL_PLACEHOLDER, exercises: [{ exerciseId: null, dose: { ...EMPTY_DOSE } }], advanceWhen: CLINICAL_PLACEHOLDER })),
  precautions: [CLINICAL_PLACEHOLDER], stopRules: [CLINICAL_PLACEHOLDER],
});

/** The number of families and levels below is itself a placeholder: add or remove entries to match the researcher's programme. */
export const STUDY_PROGRAMME: StudyProgrammeSpec = {
  id: "study-mckenzie-v0",
  framework: "McKenzie-based (structure only)",
  families: [family("F1", "dp_positive"), family("F2", "dp_positive"), family("F3", "dp_positive"), family("F4", "no_dp")],
  precautions: [CLINICAL_PLACEHOLDER],
  stopRules: [CLINICAL_PLACEHOLDER],
  daysPerWeek: null,
};

/** Everything that is still a placeholder or missing, in plain words. Empty means the programme is complete. `knownExercise` checks an exercise id against the library. */
export function studyProgrammeProblems(spec: StudyProgrammeSpec, knownExercise: (id: string) => boolean = () => true): string[] {
  const out: string[] = [];
  const open = (t: string) => !t || t.trim().length < 3 || t.includes("CLINICAL CONTENT");
  if (!spec.families.length) out.push("no families");
  if (!spec.families.some((f) => f.pathway === "dp_positive")) out.push("no directional-preference (DP-positive) pathway");
  if (spec.families.filter((f) => f.pathway === "no_dp").length !== 1) out.push("exactly one standardized no-DP pathway is needed (participants without a directional preference are not forced into extension or flexion)");
  if (spec.daysPerWeek === null) out.push("days per week not set");
  spec.precautions.forEach((t, i) => { if (open(t)) out.push(`programme precaution ${i + 1} is a placeholder`); });
  spec.stopRules.forEach((t, i) => { if (open(t)) out.push(`programme stop rule ${i + 1} is a placeholder`); });
  for (const f of spec.families) {
    if (open(f.name)) out.push(`${f.id}: name is a placeholder`);
    if (!f.progressions.length) out.push(`${f.id}: no progressions`);
    f.precautions.forEach((t, i) => { if (open(t)) out.push(`${f.id}: precaution ${i + 1} is a placeholder`); });
    f.stopRules.forEach((t, i) => { if (open(t)) out.push(`${f.id}: stop rule ${i + 1} is a placeholder`); });
    let last = 0;
    for (const p of f.progressions) {
      const tag = `${f.id} level ${p.level}`;
      if (p.level <= last) out.push(`${tag}: levels must rise`);
      last = p.level;
      if (open(p.label)) out.push(`${tag}: label is a placeholder`);
      if (open(p.advanceWhen)) out.push(`${tag}: the rule for moving up is a placeholder`);
      if (!p.exercises.length) out.push(`${tag}: no exercises`);
      for (const e of p.exercises) {
        if (e.exerciseId === null) out.push(`${tag}: exercise not chosen`);
        else if (!knownExercise(e.exerciseId)) out.push(`${tag}: exercise "${e.exerciseId}" is not in the library`);
        const d = e.dose;
        if ([d.sets, d.reps, d.holdSeconds, d.timesPerDay].some((v) => v === null || !Number.isInteger(v) || v < 0)) out.push(`${tag}: dose not complete`);
      }
    }
  }
  return out;
}
export const isStudyProgrammeReady = (spec: StudyProgrammeSpec = STUDY_PROGRAMME, known?: (id: string) => boolean) => studyProgrammeProblems(spec, known).length === 0;
