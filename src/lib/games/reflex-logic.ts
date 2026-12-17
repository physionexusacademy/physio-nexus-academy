import { rng, shuffle } from "./common.ts";
import type { Bi } from "./nerve-logic.ts";

export type ReflexDef = { id: string; name: Bi; root: string; site: Bi; response: Bi; x: number; y: number; move: { part: "forearm" | "leg" | "foot"; sign: 1 | -1 } };
export type GradeDef = { g: 0 | 1 | 2 | 3 | 4; label: string; name: Bi; teach: Bi };
export type ReflexData = { reflexes: ReflexDef[]; grades: GradeDef[] };
export type Trial = { reflex: string; grade: 0 | 1 | 2 | 3 | 4 };
export type Timing = "perfect" | "good" | "weak";

export const TRIALS = 10;
/** Likelihood of each true grade in a run (0..4+). */
const WEIGHTS = [0.16, 0.2, 0.28, 0.2, 0.16];

/** Ten trials: every reflex twice, never the same reflex twice in a row, and every run contains at least one absent (0) and one clonus (4+) reflex. */
export function makeTrials(seed: number): Trial[] {
  const r = rng(seed);
  const ids = ["biceps", "brachioradialis", "triceps", "patellar", "achilles"];
  let order = [...shuffle(ids, r), ...shuffle(ids, r)];
  if (order[4] === order[5]) order = [...order.slice(0, 5), ...order.slice(6), order[5]];
  const draw = (): Trial["grade"] => { let x = r(), i = 0; while (i < 4 && x > WEIGHTS[i]) { x -= WEIGHTS[i]; i++; } return i as Trial["grade"]; };
  const trials: Trial[] = order.map((reflex) => ({ reflex, grade: draw() }));
  const count = (g: number) => trials.filter((t) => t.grade === g).length;
  const need = (g: Trial["grade"], other: Trial["grade"], from: number) => {
    if (count(g) > 0) return;
    for (let k = 0; k < trials.length; k++) { const slot = (from + k) % trials.length; if (trials[slot].grade !== other || count(other) > 1) { trials[slot].grade = g; return; } }
  };
  need(0, 4, 2); need(4, 0, 7);
  return trials;
}

/** Position 0..1 of the sweeping marker; the sweet spot is the middle. */
export function timingQuality(pos: number): Timing { const d = Math.abs(pos - 0.5); return d <= 0.08 ? "perfect" : d <= 0.2 ? "good" : "weak"; }
/** Swing size in degrees. A diminished (1+) reflex looks like a barely visible flicker until it is reinforced. */
export function amplitude(grade: number, reinforced: boolean): number {
  const base = [0, 2, 16, 30, 34][grade];
  if (!reinforced) return base;
  return [0, 9, 18, 31, 35][grade];
}
export const hasClonus = (grade: number) => grade === 4;
/** Points for the grade the player chose. Calling "absent" without reinforcing first only earns half, because absence must be confirmed with reinforcement. */
export function gradeScore(truth: number, answer: number, reinforced: boolean) {
  if (answer === truth) return truth === 0 && !reinforced ? 25 : 50;
  if (Math.abs(answer - truth) === 1) return truth === 1 && answer === 0 && !reinforced ? 0 : 15;
  return 0;
}
export const streakMultiplier = (streak: number) => Math.min(1.5, 1 + 0.1 * streak);
export function trialScore(o: { siteOk: boolean; timing: Timing | null; truth: number; answer: number; reinforced: boolean; streak: number; secs: number }) {
  const site = o.siteOk ? 20 : 0;
  const timing = o.timing === "perfect" ? 30 : o.timing === "good" ? 20 : 0;
  const grade = gradeScore(o.truth, o.answer, o.reinforced);
  const speed = o.secs <= 8 ? 10 : o.secs <= 14 ? 5 : 0;
  
  const base = (site + timing + grade) * streakMultiplier(o.streak);
  return { points: Math.round(base + (grade > 0 ? speed : 0)), fullyCorrect: o.siteOk && grade === 50 };
}
export const MAX_TRIAL_SCORE = Math.round((20 + 30 + 50) * 1.5 + 10);
