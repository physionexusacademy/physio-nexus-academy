/** Shared by the three PNA arcade games, the pages and the API, so all agree on names and limits. */
export const GAME_IDS = ["nerve-runner", "reflex-hammer", "boss-battle", "neuro-clinic", "muscle-snap", "special-test", "clinic-tycoon", "chain-reaction", "dermatome-dash", "fracture-lane", "red-flag-rush"] as const;
export type GameId = (typeof GAME_IDS)[number];
/** Highest score a human can plausibly reach in one run. Anything above is rejected by the API. */
export const MAX_SCORE: Record<GameId, number> = { "nerve-runner": 32000, "reflex-hammer": 2000, "boss-battle": 2000, "neuro-clinic": 1200, "muscle-snap": 6000, "special-test": 6000, "clinic-tycoon": 20000, "chain-reaction": 4000, "dermatome-dash": 21000, "fracture-lane": 21000, "red-flag-rush": 21000 };
export const GAME_NAMES: Record<GameId, string> = { "nerve-runner": "Nerve Runner", "reflex-hammer": "Reflex Hammer", "boss-battle": "Disease Boss Battle", "neuro-clinic": "Neuro Exam", "muscle-snap": "Muscle Snap", "special-test": "Special Test Master", "clinic-tycoon": "Clinic Tycoon", "chain-reaction": "Chain Reaction", "dermatome-dash": "Dermatome Dash", "fracture-lane": "Fracture Fast-Lane", "red-flag-rush": "Red Flag Rush" };
export const isGameId = (x: unknown): x is GameId => typeof x === "string" && (GAME_IDS as readonly string[]).includes(x);
/** Tiny seedable random number generator so game logic can be tested the same way every time. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(arr: readonly T[], r: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
