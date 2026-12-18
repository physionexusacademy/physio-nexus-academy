import { rng, shuffle } from "./common.ts";

export type SpecialTest = { id: string; name: string; region: string; purpose: string; position: string; steps: string[]; positive: string; meaning: string; caution?: string };
export type QKind = "goal" | "sign" | "meaning" | "steps";
export type TQ = { kind: QKind; test: string; region: string; prompt: string; options: string[]; answer: number; learn: string };

export const ROUNDS = 15;
export const SECONDS = 40;
export const LIVES = 3;
export const RANKS = [
  { at: 0, en: "Student", ur: "Student", emoji: "🎓" },
  { at: 900, en: "Intern", ur: "Intern", emoji: "🩺" },
  { at: 2100, en: "Resident", ur: "Resident", emoji: "🏥" },
  { at: 3450, en: "Specialist", ur: "Specialist", emoji: "⭐" },
  { at: 4800, en: "Master", ur: "Master", emoji: "👑" },
] as const;
export const rankFor = (score: number) => [...RANKS].reverse().find((r) => score >= r.at) ?? RANKS[0];
export const MAX_TEST_SCORE = ROUNDS * 400;
export const testScore = (secondsLeft: number, streak: number) => Math.round((100 + Math.max(0, Math.min(1, secondsLeft / SECONDS)) * 100) * (1 + Math.min(4, streak) * 0.25));

const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
const overlap = (a: string, b: string) => { const A = words(a), B = words(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
/** The test's own name must never be written in the question text. */
export function leaks(text: string, name: string) {
  const t = text.toLowerCase();
  return name.toLowerCase().replace(/\b(test|sign|maneuver|manoeuvre|and|the|of)\b/g, " ").split(/[^a-z0-9']+/).some((w) => w.length >= 4 && t.includes(w));
}
const cleanSteps = (t: SpecialTest) => t.steps.join(" ");
const field: Record<QKind, (t: SpecialTest) => string> = { goal: (t) => t.purpose, sign: (t) => t.positive, meaning: (t) => t.meaning, steps: cleanSteps };
const prompts: Record<QKind, string> = { goal: "Which test answers this clinical question?", sign: "Which test gives this POSITIVE finding?", meaning: "Which test does this interpretation belong to?", steps: "Which test is being performed?" };

/** One question: the text belongs to one test; the answers are test names from the same region whose text is clearly different. */
export function makeQuestion(tests: SpecialTest[], kind: QKind, target: SpecialTest, r: () => number): TQ | null {
  const text = field[kind](target);
  if (!text || leaks(text, target.name)) return null;
  const pool = shuffle(tests.filter((t) => t.id !== target.id && t.name !== target.name), r);
  const same = pool.filter((t) => t.region === target.region && overlap(field[kind](t), text) < 0.34 && overlap(t.purpose, target.purpose) < 0.34);
  const other = pool.filter((t) => t.region !== target.region);
  const d = [...same, ...other].slice(0, 3);
  if (d.length < 3) return null;
  const options = shuffle([target.name, ...d.map((x) => x.name)], r);
  const learn = `${target.name}. ${target.purpose} Positive: ${target.positive} ${target.meaning}${target.caution ? ` Caution: ${target.caution}` : ""}`;
  return { kind, test: target.name, region: target.region, prompt: text, options, answer: options.indexOf(target.name), learn };
}
export function makeRound(tests: SpecialTest[], seed: number): TQ[] {
  const r = rng(seed);
  const kinds: QKind[] = ["goal", "sign", "meaning", "steps"];
  const out: TQ[] = [];
  const used = new Set<string>();
  for (const t of shuffle(tests, r)) {
    if (out.length >= ROUNDS) break;
    if (used.has(t.id)) continue;
    for (const k of shuffle(kinds, r)) { const q = makeQuestion(tests, k, t, r); if (q) { out.push(q); used.add(t.id); break; } }
  }
  return out;
}
export { prompts as TQ_PROMPTS };
