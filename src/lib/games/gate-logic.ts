import { rng, shuffle } from "./common.ts";

export type Bi = { en: string; ur: string };
export type GateOption = { id: string; name: Bi; group: string };
export type GateItem = { id: string; tier: 1 | 2 | 3; text: Bi; answer: string; why?: Bi };
export type GateData = { options: GateOption[]; items: GateItem[]; fixed?: string[] };
export type GateQ = { item: GateItem; options: string[]; correct: number };

export const GATES_PER_RUN = 40;
export const GATE_LIVES = 3;
/** Which item tiers may appear for the nth gate: easy first, then harder. */
export const gateTiers = (n: number): (1 | 2 | 3)[] => (n < 8 ? [1] : n < 16 ? [1, 2] : [1, 2, 3]);
/** Tunnel lengths per second. Slow on purpose: players need time to read a clinical clue. */
export const gateSpeed = (n: number) => Math.min(0.12 + 0.002 * n, 0.2);
export const gateMultiplier = (combo: number) => Math.min(5, 1 + Math.floor(combo / 3));
export const gatePoints = (combo: number) => 100 * gateMultiplier(combo);
export const MAX_GATE_SCORE = (() => { let s = 0; for (let c = 0; c < GATES_PER_RUN; c++) s += gatePoints(c); return s + 1000 * GATE_LIVES; })();

/** One gate: the right answer plus two other options. With a fixed lane order (triage) the three options are always the same. */
export function makeGateQ(item: GateItem, data: GateData, r: () => number): GateQ {
  if (data.fixed) return { item, options: data.fixed, correct: data.fixed.indexOf(item.answer) };
  const ans = data.options.find((o) => o.id === item.answer)!;
  const same = shuffle(data.options.filter((o) => o.id !== ans.id && o.group === ans.group), r);
  const other = shuffle(data.options.filter((o) => o.id !== ans.id && o.group !== ans.group), r);
  const wrong = [...same, ...other].slice(0, 2).map((o) => o.id);
  const options = shuffle([ans.id, ...wrong], r);
  return { item, options, correct: options.indexOf(ans.id) };
}
export function makeGateDeck(data: GateData, seed: number) {
  const r = rng(seed); const used = new Set<string>();
  const next = (n: number): GateQ => {
    const tiers = gateTiers(n);
    let pool = data.items.filter((i) => tiers.includes(i.tier) && !used.has(i.id));
    if (!pool.length) { for (const i of data.items) used.delete(i.id); pool = data.items.filter((i) => tiers.includes(i.tier)); }
    // fixed-lane triage: keep the three lanes evenly used
    const hard = n >= 16 ? pool.filter((i) => i.tier === 3) : n >= 8 ? pool.filter((i) => i.tier === 2) : [];
    const from = hard.length && r() < 0.5 ? hard : pool;
    const item = from[Math.floor(r() * from.length)]; used.add(item.id);
    return makeGateQ(item, data, r);
  };
  return { next, r };
}
/** Validator helper: a player who answers right with probability `skill`. */
export function simulateGates(data: GateData, seed: number, skill: number) {
  const deck = makeGateDeck(data, seed); const play = rng(seed ^ 0x9e3779b9);
  let lives = GATE_LIVES, combo = 0, score = 0, n = 0;
  while (n < GATES_PER_RUN && lives > 0) { deck.next(n); if (play() < skill) { score += gatePoints(combo); combo++; } else { lives--; combo = 0; } n++; }
  if (lives > 0 && n >= GATES_PER_RUN) score += 1000 * lives;
  return { score, lives, gates: n };
}
