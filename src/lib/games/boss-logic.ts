import { rng, shuffle } from "./common.ts";
import type { Bi } from "./nerve-logic.ts";

export type Card = { id: string; emoji: string; name: Bi; desc: Bi };
export type Boss = { id: string; emoji: string; name: Bi; nick: Bi; story: Bi; strong: string[]; ok: string[]; harmful: string[]; why: Record<string, Bi>; teach: Bi; red: boolean };
export type BossData = { cards: Card[]; bosses: Boss[] };
export type Rating = "strong" | "ok" | "weak" | "harmful" | "redflag";

export const BOSS_HP = 10, PLAYER_HP = 10, RUN_BOSSES = 5, HAND = 5;
export const MAX_BOSS_SCORE = 100 + PLAYER_HP * 10 + 30;

/** How good is this card for this boss? On a red-flag patient only urgent referral is right, anything else is dangerous. */
export function rate(b: Boss, cardId: string): Rating {
  if (b.red) return cardId === "refer" ? "strong" : "redflag";
  if (b.strong.includes(cardId)) return "strong";
  if (b.ok.includes(cardId)) return "ok";
  if (b.harmful.includes(cardId)) return "harmful";
  return "weak";
}
export type Fight = { boss: Boss; hp: number; health: number; turns: number; over: boolean; won: boolean };
export const newFight = (boss: Boss, health = PLAYER_HP): Fight => ({ boss, hp: BOSS_HP, health, turns: 0, over: false, won: false });
/** Plays a card. Strong -4 boss HP, ok -2, weak nothing, harmful -3 health and +2 boss HP, red-flag mistake -5 health. A red-flag boss is beaten at once by referral. The boss then flares for 1 if still alive. */
export function play(f: Fight, cardId: string): { fight: Fight; rating: Rating } {
  const rating = rate(f.boss, cardId);
  let hp = f.hp, health = f.health;
  if (rating === "strong") hp = f.boss.red ? 0 : hp - 4;
  else if (rating === "ok") hp -= 2;
  else if (rating === "harmful") { health -= 3; hp = Math.min(BOSS_HP, hp + 2); }
  else if (rating === "redflag") health -= 5;
  hp = Math.max(0, hp);
  const won = hp <= 0;
  if (!won) health -= 1; // the boss flares for 1 if it is still alive
  const over = won || health <= 0;
  return { fight: { ...f, hp, health: Math.max(0, health), turns: f.turns + 1, over, won: won && health > 0 }, rating };
}
/** A hand of 5 distinct cards that always contains at least one strong card (and the referral card for a red-flag boss). */
export function dealHand(b: Boss, cards: Card[], r: () => number, keep: string[] = []): string[] {
  const hand = keep.slice(0, HAND);
  const has = (id: string) => hand.includes(id);
  const must = b.red ? ["refer"] : b.strong;
  if (!hand.some((id) => must.includes(id))) {
    const pick = must[Math.floor(r() * must.length)];
    if (hand.length >= HAND) hand[hand.length - 1] = pick; else hand.push(pick);
  }
  for (const c of shuffle(cards.map((x) => x.id), r)) { if (hand.length >= HAND) break; if (!has(c)) hand.push(c); }
  return shuffle(hand, r);
}
/** Five bosses; at most one red-flag patient, in a random slot, with 50% chance. */
export function makeRun(data: BossData, seed: number): Boss[] {
  const r = rng(seed);
  const normal = shuffle(data.bosses.filter((b) => !b.red), r);
  const reds = shuffle(data.bosses.filter((b) => b.red), r);
  const run = normal.slice(0, RUN_BOSSES);
  if (r() < 0.5) run[Math.floor(r() * RUN_BOSSES)] = reds[0];
  return run;
}
export function bossScore(f: Fight) {
  if (!f.won) return 0;
  return 100 + f.health * 10 + (f.turns <= 3 ? 30 : f.turns === 4 ? 15 : 0);
}
/** Plays one whole boss with a chooser; used by the validator. Returns the final fight. */
export function autoFight(b: Boss, cards: Card[], r: () => number, chooser: (hand: string[], b: Boss, r: () => number) => string, health = PLAYER_HP): Fight {
  let f = newFight(b, health);
  let hand = dealHand(b, cards, r);
  for (let i = 0; i < 40 && !f.over; i++) {
    const c = chooser(hand, b, r);
    f = play(f, c).fight;
    hand = dealHand(b, cards, r, hand.filter((x) => x !== c));
  }
  return f;
}
