import { rng, shuffle } from "./common.ts";
import type { Bi } from "./nerve-logic.ts";

/** Root levels used in the Neuro Clinic. Key muscles and key sensory points follow the ASIA/ISNCSCI standard; reflex roots are the usual textbook ones. */
export type Level = "C5" | "C6" | "C7" | "C8" | "T1" | "L2" | "L3" | "L4" | "L5" | "S1";
export const ARM_LEVELS: Level[] = ["C5", "C6", "C7", "C8", "T1"];
export const LEG_LEVELS: Level[] = ["L2", "L3", "L4", "L5", "S1"];
export const isArm = (l: Level) => l.startsWith("C") || l === "T1";

export type Myotome = { level: Level; id: string; name: Bi; action: Bi };
export type Point = { level: Level; id: string; name: Bi };
export type Reflex = { id: string; name: Bi; root: string; levels: Level[] };

export const MYOTOMES: Myotome[] = [
  { level: "C5", id: "elbow-flex", name: { en: "Elbow flexion (biceps)", ur: "Kuhni mudna (biceps)" }, action: { en: "Bend your elbow against my hand", ur: "Meri hath ke khilaf kuhni mudein" } },
  { level: "C6", id: "wrist-ext", name: { en: "Wrist extension", ur: "Kalai ooper karna" }, action: { en: "Cock your wrist back against resistance", ur: "Kalai ko peeche ki taraf mazahmat ke khilaf mudein" } },
  { level: "C7", id: "elbow-ext", name: { en: "Elbow extension (triceps)", ur: "Kuhni seedhi karna (triceps)" }, action: { en: "Straighten your elbow against my hand", ur: "Meri hath ke khilaf kuhni seedhi karein" } },
  { level: "C8", id: "finger-flex", name: { en: "Finger flexion", ur: "Ungliyan mudna" }, action: { en: "Hook your fingers and do not let me pull them straight", ur: "Ungliyan phansayein, mujhe seedha na karne dein" } },
  { level: "T1", id: "finger-abd", name: { en: "Finger abduction (little finger)", ur: "Ungliyan phailana (chhoti ungli)" }, action: { en: "Spread your fingers and do not let me push them together", ur: "Ungliyan phailayein, mujhe unhein milane na dein" } },
  { level: "L2", id: "hip-flex", name: { en: "Hip flexion", ur: "Kulha mudna (thigh uthana)" }, action: { en: "Lift your thigh up against my hand", ur: "Meri hath ke khilaf thigh ooper uthayein" } },
  { level: "L3", id: "knee-ext", name: { en: "Knee extension (quadriceps)", ur: "Ghutna seedha karna (quadriceps)" }, action: { en: "Straighten your knee against my hand", ur: "Meri hath ke khilaf ghutna seedha karein" } },
  { level: "L4", id: "ankle-df", name: { en: "Ankle dorsiflexion", ur: "Takhna ooper karna" }, action: { en: "Pull your foot up against my hand", ur: "Paon ko meri hath ke khilaf ooper khenchein" } },
  { level: "L5", id: "toe-ext", name: { en: "Big toe extension", ur: "Angoothe ki ungli ooper karna" }, action: { en: "Pull your big toe up against my finger", ur: "Angoothe ko meri ungli ke khilaf ooper karein" } },
  { level: "S1", id: "ankle-pf", name: { en: "Ankle plantarflexion", ur: "Takhna neeche karna" }, action: { en: "Push your foot down like pressing a pedal", ur: "Paon ko pedal ki tarah neeche dabayein" } },
];
export const POINTS: Point[] = [
  { level: "C5", id: "c5", name: { en: "Outer elbow crease", ur: "Kuhni ki lakeer ka bahar" } },
  { level: "C6", id: "c6", name: { en: "Thumb", ur: "Angootha" } },
  { level: "C7", id: "c7", name: { en: "Middle finger", ur: "Beech ki ungli" } },
  { level: "C8", id: "c8", name: { en: "Little finger", ur: "Chhoti ungli" } },
  { level: "T1", id: "t1", name: { en: "Inner elbow crease", ur: "Kuhni ki lakeer ka andar" } },
  { level: "L2", id: "l2", name: { en: "Middle of the front of the thigh", ur: "Thigh ke samne ka beech" } },
  { level: "L3", id: "l3", name: { en: "Inner knee", ur: "Ghutne ka andar" } },
  { level: "L4", id: "l4", name: { en: "Inner ankle bone", ur: "Takhne ki andar wali haddi" } },
  { level: "L5", id: "l5", name: { en: "Top of the foot (third toe)", ur: "Paon ka upar (teesri ungli)" } },
  { level: "S1", id: "s1", name: { en: "Outer heel", ur: "Eri ka bahar" } },
];
export const REFLEXES: Reflex[] = [
  { id: "biceps", name: { en: "Biceps reflex", ur: "Biceps reflex" }, root: "C5-6", levels: ["C5", "C6"] },
  { id: "brachioradialis", name: { en: "Brachioradialis reflex", ur: "Brachioradialis reflex" }, root: "C6", levels: ["C6"] },
  { id: "triceps", name: { en: "Triceps reflex", ur: "Triceps reflex" }, root: "C7", levels: ["C7"] },
  { id: "patellar", name: { en: "Knee jerk", ur: "Knee jerk" }, root: "L3-4", levels: ["L3", "L4"] },
  { id: "achilles", name: { en: "Ankle jerk", ur: "Ankle jerk" }, root: "S1", levels: ["S1"] },
];
export const LEVEL_SUMMARY: Record<Level, Bi> = {
  C5: { en: "C5: weak elbow flexion, numb outer upper arm, reduced biceps reflex.", ur: "C5: kuhni mudna kamzor, bazu ka bahar sunn, biceps reflex kam." },
  C6: { en: "C6: weak wrist extension, numb thumb, reduced biceps and brachioradialis reflexes.", ur: "C6: kalai ooper karna kamzor, angootha sunn, biceps aur brachioradialis reflex kam." },
  C7: { en: "C7: weak elbow extension, numb middle finger, reduced triceps reflex.", ur: "C7: kuhni seedhi karna kamzor, beech ki ungli sunn, triceps reflex kam." },
  C8: { en: "C8: weak finger flexion, numb little finger, no reflex change (there is no C8 reflex).", ur: "C8: ungliyan mudna kamzor, chhoti ungli sunn, reflex mein tabdeeli nahi (C8 ka reflex nahi hota)." },
  T1: { en: "T1: weak finger spreading (the small hand muscles), numb inner elbow and forearm, no reflex change (there is no T1 reflex).", ur: "T1: ungliyan phailana kamzor (hath ke chhote muscles), kuhni aur bazu ka andar sunn, reflex mein tabdeeli nahi (T1 ka reflex nahi hota)." },
  L2: { en: "L2: weak hip flexion, numb front of the thigh, no reflex change (there is no L2 reflex).", ur: "L2: kulha mudna kamzor, thigh ka samne sunn, reflex mein tabdeeli nahi (L2 ka reflex nahi hota)." },
  L3: { en: "L3: weak knee extension, numb inner knee, reduced knee jerk.", ur: "L3: ghutna seedha karna kamzor, ghutne ka andar sunn, knee jerk kam." },
  L4: { en: "L4: weak ankle dorsiflexion, numb inner ankle, reduced knee jerk.", ur: "L4: takhna ooper karna kamzor, takhne ka andar sunn, knee jerk kam." },
  L5: { en: "L5: weak big-toe extension, numb top of the foot, no reflex change (there is no L5 reflex).", ur: "L5: angoothe ki ungli ooper karna kamzor, paon ka upar sunn, reflex mein tabdeeli nahi (L5 ka reflex nahi hota)." },
  S1: { en: "S1: weak plantarflexion, numb outer heel, reduced ankle jerk.", ur: "S1: takhna neeche karna kamzor, eri ka bahar sunn, ankle jerk kam." },
};
export const STORIES: Record<"arm" | "leg", Bi[]> = {
  arm: [
    { en: "A 46-year-old driver has had a week of neck and arm pain with pins and needles. Bending his neck backwards makes it worse.", ur: "46 saal ke driver ko aik hafte se gardan aur bazu mein dard aur jhunjhunahat hai. Gardan peeche karne se barhta hai." },
    { en: "A 38-year-old teacher woke with a heavy, aching arm and tingling. There was no injury.", ur: "38 saal ki teacher subah bhari, dukhte bazu aur jhunjhunahat ke saath uthi. Koi chot nahi lagi thi." },
    { en: "A 52-year-old welder has neck stiffness and an arm that feels weak when he grips tools.", ur: "52 saal ke welder ki gardan sakht hai aur auzar pakadte waqt bazu kamzor lagta hai." },
    { en: "A 29-year-old climber has pain spreading down the arm after a fall onto an outstretched hand. The hand feels clumsy.", ur: "29 saal ke climber ko hath ke bal girne ke baad bazu mein dard neeche tak phailta hai. Hath anari lagta hai." },
    { en: "A 61-year-old retired clerk has had a deep ache in the shoulder and arm for a month. She drops cups and her fingers tingle.", ur: "61 saal ki retired clerk ko aik mahine se kandhe aur bazu mein gehra dard hai. Cup girte hain aur ungliyan jhunjhunati hain." },
  ],
  leg: [
    { en: "A 41-year-old builder felt a pull in his back lifting bags. Now one leg aches and tingles.", ur: "41 saal ke mazdoor ko bore uthate waqt kamar mein khichao mehsoos hua. Ab aik taang dukhti aur jhunjhunati hai." },
    { en: "A 33-year-old nurse has back pain after a long shift and a leg that feels numb and heavy.", ur: "33 saal ki nurse ko lambi shift ke baad kamar dard hai aur taang sunn aur bhari lagti hai." },
    { en: "A 57-year-old shopkeeper has had leg pain for ten days that is worse when he sneezes.", ur: "57 saal ke dukandar ko das din se taang mein dard hai jo chheenk se barhta hai." },
    { en: "A 66-year-old retired driver has had sudden groin and thigh pain after lifting a heavy box. The leg feels weak on stairs.", ur: "66 saal ke retired driver ko bhari dibba uthane ke baad achanak groin aur thigh mein dard hai. Seerhiyon par taang kamzor lagti hai." },
    { en: "A 47-year-old cook has had low back pain for three weeks and a leg that feels odd when she stands for long.", ur: "47 saal ki cook ko teen hafte se kamar dard hai aur der khare rehne par taang ajeeb lagti hai." },
  ],
};

export type Grade = 2 | 3 | 4 | 5;
export type PowerResult = { grade: number; weak: boolean };
export type PinResult = { felt: "normal" | "reduced" };
export type ReflexResult = { grade: 1 | 2; reduced: boolean };
export type Case = { level: Level; story: Bi; weakGrade: Grade; sensory: "reduced" | "absent"; side: "right" | "left" };

export const BUDGET = 7;
export const CASES_PER_RUN = 8;
/** Eight patients with eight different levels (four arm, four leg). */
export function makeCases(seed: number): Case[] {
  const r = rng(seed);
  const arm = shuffle(ARM_LEVELS, r), leg = shuffle(LEG_LEVELS, r);
  const levels = shuffle([...arm.slice(0, 4), ...leg.slice(0, 4)], r);
  return levels.map((level) => {
    const kind = isArm(level) ? "arm" : "leg"; const pool = STORIES[kind];
    return { level, story: pool[Math.floor(r() * pool.length)], weakGrade: ([2, 3, 4][Math.floor(r() * 3)]) as Grade, sensory: r() < 0.5 ? "reduced" : "absent", side: r() < 0.5 ? "right" : "left" };
  });
}
export const testPower = (c: Case, m: Myotome): PowerResult => (m.level === c.level ? { grade: c.weakGrade, weak: true } : { grade: 5, weak: false });
export const testPin = (c: Case, p: Point): PinResult => ({ felt: p.level === c.level ? "reduced" : "normal" });
export const testReflex = (c: Case, r: Reflex): ReflexResult => (r.levels.includes(c.level) ? { grade: 1, reduced: true } : { grade: 2, reduced: false });
export const MAX_NEURO_SCORE = CASES_PER_RUN * (100 + (BUDGET - 3) * 10);
/** 100 for the right level, plus 10 for every test left unused (at least 3 are needed to be sure). Wrong level = 0. */
export const caseScore = (correct: boolean, used: number) => (correct ? 100 + Math.max(0, BUDGET - Math.max(3, used)) * 10 : 0);

/** The smallest set of tests that pins the level down: one myotome, one point and one reflex when available. Used by the validator to prove each case can be solved. */
export function solvable(level: Level): boolean {
  const region = isArm(level) ? ARM_LEVELS : LEG_LEVELS;
  const c: Case = { level, story: STORIES.arm[0], weakGrade: 3, sensory: "reduced", side: "right" };
  const weak = MYOTOMES.filter((m) => region.includes(m.level) && testPower(c, m).weak).map((m) => m.level);
  const numb = POINTS.filter((p) => region.includes(p.level) && testPin(c, p).felt === "reduced").map((p) => p.level);
  return weak.length === 1 && weak[0] === level && numb.length === 1 && numb[0] === level;
}
