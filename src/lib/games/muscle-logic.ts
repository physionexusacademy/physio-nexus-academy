import { rng, shuffle } from "./common.ts";
import { LANDMARKS, MUSCLES, type Q } from "./muscle-data.ts";
import { LESIONS, NERVES, NERVE_OF, nerveFam } from "./nerve-data.ts";

export const QUESTIONS_PER_RUN = 15;
export const SECONDS_PER_QUESTION = 30;
export const LIVES = 3;
export const HINT_COST = 40;

/** 6 landmark taps, 3 action, 3 nerve-supply and 3 injury-detective questions. Muscle questions use different muscles. */
export function makeRun(seed: number): Q[] {
  const r = rng(seed);
  const tappable = shuffle(MUSCLES.filter((m) => m.taps?.length), r);
  const taps: Q[] = [];
  const used = new Set<string>();
  for (const m of tappable) {
    if (taps.length >= 6) break;
    const t = m.taps![Math.floor(r() * m.taps!.length)];
    const lm = LANDMARKS.find((l) => l.id === t.lm)!;
    taps.push({ type: "tap", muscle: m.id, name: m.name, kind: t.kind, lm: t.lm, note: t.note, side: lm.pair ? (r() < 0.5 ? "left" : "right") : "mid" });
    used.add(m.id);
  }
  const quiz: Q[] = [];
  for (const m of shuffle(MUSCLES.filter((x) => NERVE_OF[x.id] && !used.has(x.id)), r)) {
    if (quiz.length >= 3) break;
    const ans = NERVE_OF[m.id]; const fam = nerveFam(ans);
    const opts = [ans, ...shuffle(NERVES.filter((n) => n.fam !== fam), r).slice(0, 3).map((n) => n.name)];
    const options = shuffle(opts, r);
    quiz.push({ type: "quiz", kind: "nerve", muscle: m.id, name: m.name, ask: "Which nerve supplies this muscle?", prompt: "", options, answer: options.indexOf(ans), note: `${m.name}: ${ans}.` });
    used.add(m.id);
  }
  for (const l of shuffle(LESIONS, r).slice(0, 3)) {
    const fam = nerveFam(l.nerve);
    const options = shuffle([l.nerve, ...shuffle(NERVES.filter((n) => n.fam !== fam), r).slice(0, 3).map((n) => n.name)], r);
    quiz.push({ type: "quiz", kind: "lesion", muscle: `lesion:${l.id}`, name: "Injury detective", ask: "Which nerve is injured?", prompt: l.signs, options, answer: options.indexOf(l.nerve), note: `${l.nerve}. ${l.why}` });
  }
  const acts: Q[] = [];
  for (const m of shuffle(MUSCLES.filter((x) => !used.has(x.id)), r)) {
    if (acts.length >= QUESTIONS_PER_RUN - taps.length - quiz.length) break;
    const wrong = shuffle(MUSCLES.filter((x) => x.group !== m.group && x.action !== m.action), r);
    const seen = new Set<string>([m.action]); const opts = [m.action];
    for (const w of wrong) { if (opts.length >= 4) break; if (!seen.has(w.action)) { seen.add(w.action); opts.push(w.action); } }
    const options = shuffle(opts, r);
    acts.push({ type: "action", muscle: m.id, name: m.name, options, answer: options.indexOf(m.action), side: r() < 0.5 ? "left" : "right", demo: m.demo });
  }
  return shuffle([...taps, ...acts, ...quiz], r);
}
/** 100 for a right answer, up to 100 more for speed, multiplied by a combo of up to x2. A hint costs points. */
export const snapScore = (secondsLeft: number, combo: number) => Math.round((100 + Math.max(0, Math.min(1, secondsLeft / SECONDS_PER_QUESTION)) * 100) * (1 + Math.min(4, combo) * 0.25));
export const MAX_SNAP_SCORE = QUESTIONS_PER_RUN * 400;
