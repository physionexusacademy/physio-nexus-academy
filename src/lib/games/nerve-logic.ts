import { rng, shuffle } from "./common.ts";

export type Bi = { en: string; ur: string };
export type Nerve = { id: string; name: string; root: string; group: "arm" | "shoulder" | "leg" };
export type Item = { id: string; tier: 1 | 2 | 3; kind: "muscle" | "sign"; text: Bi; nerve: string };
export type NerveData = { nerves: Nerve[]; related: Record<string, string[]>; items: Item[] };
export type Gate = { item: Item; options: string[]; correct: number };

export const MAX_GATES = 60;
export const START_LIVES = 3;
/** Which item tiers may appear for the nth gate: easy muscles first, then branches, then clinical signs. */
export function tiersFor(n: number): (1 | 2 | 3)[] { return n < 8 ? [1] : n < 16 ? [1, 2] : [1, 2, 3]; }
/** Speed in tunnel lengths per second (one and a half times more reading time than the first version). Rises slowly so a thoughtful player can keep up. */
export const speedFor = (n: number) => Math.min(0.134 + 0.0023 * n, 0.267);
/** Combo multiplier: x1 at start, +1 for every 3 right answers in a row, max x5. */
export const multiplier = (combo: number) => Math.min(5, 1 + Math.floor(combo / 3));
export const pointsFor = (combo: number) => 100 * multiplier(combo);

/** Builds one gate: the right nerve plus two wrong ones from the same body region that are NOT also acceptable answers. */
export function makeGate(item: Item, data: NerveData, r: () => number): Gate {
  const answer = data.nerves.find((n) => n.id === item.nerve)!;
  const banned = new Set([answer.id, ...(data.related[answer.id] ?? [])]);
  // a nerve is a fair distractor if it is in the same group and not related (parent/branch) to the answer
  let pool = data.nerves.filter((n) => n.group === answer.group && !banned.has(n.id));
  // keep early (tier 1) gates simple: main trunks only, no branch nerves
  if (item.tier === 1) { const trunks = pool.filter((n) => !(n.id in data.related)); if (trunks.length >= 2) pool = trunks; }
  const wrong = shuffle(pool, r).slice(0, 2).map((n) => n.id);
  const options = shuffle([answer.id, ...wrong], r);
  return { item, options, correct: options.indexOf(answer.id) };
}

/** A deck that never repeats an item until every allowed one has been used. */
export function makeDeck(data: NerveData, seed: number) {
  const r = rng(seed);
  const used = new Set<string>();
  const next = (n: number): Gate => {
    const tiers = tiersFor(n);
    let pool = data.items.filter((i) => tiers.includes(i.tier) && !used.has(i.id));
    if (pool.length === 0) { for (const i of data.items) if (tiers.includes(i.tier)) used.delete(i.id); pool = data.items.filter((i) => tiers.includes(i.tier)); }
    // from gate 16 on, favour the harder clinical signs
    const hard = n >= 16 ? pool.filter((i) => i.tier === 3) : n >= 8 ? pool.filter((i) => i.tier === 2) : [];
    const from = hard.length && r() < 0.5 ? hard : pool;
    const item = from[Math.floor(r() * from.length)];
    used.add(item.id);
    return makeGate(item, data, r);
  };
  return { next, r };
}

/** Pure run simulation used by the validator: a player who answers correctly with probability `skill`. */
export function simulateRun(data: NerveData, seed: number, skill: number) {
  const deck = makeDeck(data, seed);
  const play = rng(seed ^ 0x9e3779b9);
  let lives = START_LIVES, combo = 0, score = 0, gates = 0;
  while (gates < MAX_GATES && lives > 0) {
    deck.next(gates);
    if (play() < skill) { score += pointsFor(combo); combo++; } else { lives--; combo = 0; }
    gates++;
  }
  if (lives > 0) score += 1000 * lives;
  return { score, gates, lives };
}
