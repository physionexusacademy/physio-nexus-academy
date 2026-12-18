import { rng, shuffle } from "./common.ts";
import { LANDMARKS, MUSCLES, type Q } from "./muscle-data.ts";

export const QUESTIONS_PER_RUN = 12;
export const SECONDS_PER_QUESTION = 12;
export const LIVES = 3;
export const HINT_COST = 40;

/** 8 landmark taps and 4 action questions, each from a different muscle. */
export function makeRun(seed: number): Q[] {
  const r = rng(seed);
  const tappable = shuffle(MUSCLES.filter((m) => m.taps?.length), r);
  const taps: Q[] = [];
  const used = new Set<string>();
  for (const m of tappable) {
    if (taps.length >= 8) break;
    const t = m.taps![Math.floor(r() * m.taps!.length)];
    const lm = LANDMARKS.find((l) => l.id === t.lm)!;
    taps.push({ type: "tap", muscle: m.id, name: m.name, kind: t.kind, lm: t.lm, note: t.note, side: lm.pair ? (r() < 0.5 ? "left" : "right") : "mid" });
    used.add(m.id);
  }
  const acts: Q[] = [];
  for (const m of shuffle(MUSCLES.filter((x) => !used.has(x.id)), r)) {
    if (acts.length >= QUESTIONS_PER_RUN - taps.length) break;
    const wrong = shuffle(MUSCLES.filter((x) => x.group !== m.group && x.action !== m.action), r);
    const seen = new Set<string>([m.action]); const opts = [m.action];
    for (const w of wrong) { if (opts.length >= 4) break; if (!seen.has(w.action)) { seen.add(w.action); opts.push(w.action); } }
    const options = shuffle(opts, r);
    acts.push({ type: "action", muscle: m.id, name: m.name, options, answer: options.indexOf(m.action), side: r() < 0.5 ? "left" : "right", demo: m.demo });
  }
  return shuffle([...taps, ...acts], r);
}
/** 100 for a right answer, up to 100 more for speed, multiplied by a combo of up to x2. A hint costs points. */
export const snapScore = (secondsLeft: number, combo: number) => Math.round((100 + Math.max(0, Math.min(1, secondsLeft / SECONDS_PER_QUESTION)) * 100) * (1 + Math.min(4, combo) * 0.25));
export const MAX_SNAP_SCORE = QUESTIONS_PER_RUN * 400;
