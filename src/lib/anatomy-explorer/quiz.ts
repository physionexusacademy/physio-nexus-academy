/**
 * The explorer quiz: "Tap the left biceps brachii". Pure logic (no 3D, no network), tested in node by scripts/validate-anatomy-explorer.ts. Questions come only from real structures of the
 * model (not the approximate nerves, arteries and knee ligaments) and never from the tiny hand and foot bones, which are named together on the screen.
 */
export type QuizKind = "muscle" | "bone" | "both";
export type QuizLevel = "common" | "all";
export type QItem = { slug: string; label: string; type: string; side: "left" | "right" | "mid"; gk: string; approx: boolean };
export type Question = { slug: string; label: string; type: string; side: QItem["side"] };

/** the structures every first-year student is expected to know; "common" questions come only from these */
export const COMMON_SLUGS = [
  "deltoid", "biceps-brachii", "triceps-brachii", "pectoralis-major", "trapezius", "serratus-anterior", "infraspinatus", "sternocleidomastoid",
  "erector-spinae", "gluteus-maximus", "gluteus-medius", "quadriceps", "biceps-femoris", "semitendinosus", "semimembranosus", "sartorius", "gracilis", "gastrocnemius", "soleus",
  "tibialis-anterior", "adductor-longus", "brachioradialis", "external-oblique",
  "femur", "tibia", "fibula", "patella", "humerus", "radius", "ulna", "scapula", "clavicle", "sacrum", "hip-bone", "mandible", "frontal-bone", "calcaneus", "talus",
];

export function buildPool(items: QItem[], kind: QuizKind, level: QuizLevel): Question[] {
  const seen = new Set<string>(); const out: Question[] = [];
  for (const i of items) {
    if (i.approx || i.gk.startsWith("g-")) continue;
    if (kind !== "both" && i.type !== kind) continue;
    if (kind === "both" && i.type !== "muscle" && i.type !== "bone") continue;
    if (level === "common" && !COMMON_SLUGS.includes(i.slug)) continue;
    const k = i.slug + "|" + i.side;
    if (seen.has(k)) continue;
    seen.add(k); out.push({ slug: i.slug, label: i.label, type: i.type, side: i.side });
  }
  return out;
}

/** n different questions, in an order from `rand` (Math.random in the page, a fixed one in the tests) */
export function makeRound(pool: Question[], n: number, rand: () => number = Math.random): Question[] {
  const a = pool.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.min(n, a.length));
}

/** a tap is right when it is the same structure on the same side (a midline structure has no side) */
export const isCorrect = (q: Question, tapped: { slug: string; side: QItem["side"] } | null) => !!tapped && tapped.slug === q.slug && tapped.side === q.side;

export const sideWord = (s: QItem["side"]) => (s === "mid" ? "" : s === "left" ? "left " : "right ");
export const promptFor = (q: Question) => `Tap the ${sideWord(q.side)}${q.label.toLowerCase()}`;
