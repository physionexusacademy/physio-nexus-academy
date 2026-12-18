import type { ExerciseDef } from "../types.ts";
import { BRIDGE_TOP, CHAIR, HOOK, SIT, SUPINE_ARMS } from "./shared.ts";

/**
 * Women's health: the Kegel (pelvic floor) family and its everyday and pregnancy-safe versions.
 * The squeeze itself happens inside the body and cannot be seen on the model or by a camera, so the 3D guide shows the breath, the posture and the small body
 * changes that go with it, and the muscles glow. Every exercise is posed on the real model by scripts/rehabverse-pose-gate.mjs before it can ship.
 * DRAFT clinical content: to be reviewed by a (preferably women's health) physiotherapist before it is called reviewed (dosage, precautions and indications especially).
 * Roman Urdu is kept in short, everyday words on purpose: the guide reads these lines aloud.
 */
const SIT_TALL = { ...SIT, trunk: { flex: 0 } };
const STOP_PAIN = { en: "Stop and tell your physiotherapist if squeezing causes pain, or if you notice bleeding, a bulge or heaviness down below.", ru: "Squeeze se dard ho, ya khoon aaye, ya neeche ubhaar ya bhaari pan lage to ruk jayein aur apne physiotherapist ko batayein." };
const NO_BREATH_HOLD = { en: "Keep breathing. Never hold your breath or push down.", ru: "Saans lete rahein. Saans kabhi na rokein aur neeche zor na lagayein." };
const GLOW = { bones: ["pelvis", "spine05"], sides: "both" as const };

const SIDE_START = { hip: { flex: 45, abd: -5, rot: -17 }, knee: { flex: 90 }, "hip:o": { flex: 45 }, "knee:o": { flex: 90 }, shoulder: { flex: 12 }, "shoulder:o": { flex: 78 }, elbow: { flex: 70 } };

export const womenExercises: ExerciseDef[] = [
  {
    id: "kegel-quick-flicks",
    name: { en: "Quick Kegel flicks, lying", ru: "Tez Kegel squeeze, let kar" },
    regions: ["lumbar", "hip"], category: "stabilisation", level: "beginner",
    targets: "Pelvic floor muscles: the fast, reflex-type squeeze that stops leaking when you cough or sneeze",
    summary: { en: "Lying with knees bent, squeeze the pelvic floor quickly and let go at once, again and again, like a flicker.", ru: "Ghutne mod kar let jayein, pelvic floor ko tezi se dabayein aur foran chhor dein, baar baar, jaise palak jhapakna." },
    indications: ["Leaking urine when coughing, sneezing, laughing or lifting", "After childbirth", "During pregnancy (when your doctor allows exercise)", "Urgency: quick squeezes can help you hold on until you reach the toilet"],
    contraindications: ["Pelvic pain that gets worse with squeezing: see a pelvic health physiotherapist first", "Do not practise by stopping your urine flow on the toilet", "Bleeding or a bulge down below: ask your doctor before exercise"],
    safety: [{ en: "Squeeze inside only. Your buttocks, thighs and tummy stay soft.", ru: "Sirf andar se dabayein. Kulhe, thighs aur pait narm rahein." }, NO_BREATH_HOLD, STOP_PAIN],
    equipment: "Bed or mat",
    setup: { en: "Lie on your back with your knees bent and feet flat, a little apart. Let your arms rest by your sides.", ru: "Peeth ke bal let jayein, ghutne mude aur paon sapaat, thore alag. Bazu paas rakhein." },
    steps: [
      { en: "Breathe out and squeeze and lift the pelvic floor quickly, like stopping wind.", ru: "Saans bahar nikalte hue pelvic floor ko tezi se dabayein aur upar khinchein, jaise hawa rok rahe hon." },
      { en: "Let go straight away and relax fully.", ru: "Foran chhor dein aur poori tarah dheela kar dein." },
      { en: "Repeat 10 times in a row, at a steady beat, then rest.", ru: "Barabar raftaar se 10 baar dohrayein, phir aaram karein." },
    ],
    breathing: { en: "Breathe normally. Breathe out gently on each squeeze.", ru: "Normal saans lein. Har squeeze par aahista saans bahar nikalein." },
    mistakes: [{ en: "Squeezing the buttocks or thighs instead", ru: "Is ki jagah kulhe ya thighs dabana" }, { en: "Holding the breath", ru: "Saans rokna" }, { en: "Not letting go fully between squeezes", ru: "Har squeeze ke beech poori tarah dheela na karna" }],
    dosage: { sets: 3, reps: 10, restSeconds: 30, frequency: "3 times a day", side: "both" },
    progressions: ["Quick flicks sitting, then standing", "Squeeze quickly before you cough (the knack)"],
    regressions: ["Fewer flicks with longer rests", "Slow squeezes first (Pelvic floor squeeze, lying)"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "supine", surface: "plinth", sided: false,
      start: { ...HOOK, ...SUPINE_ARMS },
      moves: [
        { to: { trunk: { flex: 1.5 }, neck: { flex: 1 } }, ms: 500, hold: 150, breath: "out", say: { en: "Squeeze quickly, then let go, again and again.", ru: "Tezi se dabayein, phir chhor dein, baar baar." } },
        { to: { trunk: { flex: -3 }, neck: { flex: -2 } }, ms: 500, hold: 150, breath: "in" },
        { to: { trunk: { flex: 1.5 }, neck: { flex: 1 } }, ms: 500, hold: 150, breath: "out" },
        { to: { trunk: { flex: -3 }, neck: { flex: -2 } }, ms: 500, hold: 150, breath: "in" },
      ],
      returnMs: 1200, restMs: 2200, view: "side", zoom: 0.85, glow: GLOW,
    },
  },
  {
    id: "kegel-hold-and-count",
    name: { en: "Kegel hold and count, lying", ru: "Kegel hold aur ginti, let kar" },
    regions: ["lumbar", "hip"], category: "endurance", level: "beginner",
    targets: "Pelvic floor muscles: endurance (holding the squeeze longer) and full relaxation between squeezes",
    summary: { en: "Lying with knees bent, squeeze and lift the pelvic floor, hold while counting slowly, then let go completely for the same count.", ru: "Ghutne mod kar let jayein, pelvic floor ko dabayein aur upar khinchein, aahista ginti karte hue hold karein, phir utni hi ginti tak poori tarah dheela chhorein." },
    indications: ["A weak or tired pelvic floor after pregnancy or childbirth", "Leaking that happens at the end of the day or after long standing", "Building up before progressing to sitting and standing", "Preparing the pelvic floor for pregnancy"],
    contraindications: ["Pelvic pain that gets worse with squeezing", "Do not practise by stopping your urine flow", "Bleeding or a bulge down below: ask your doctor before exercise"],
    safety: [{ en: "Start with a hold you can do easily, even 2 or 3 seconds. Add one second a week.", ru: "Us hold se shuru karein jo aasani se ho jaye, 2 ya 3 second bhi. Har hafte ek second barhayein." }, NO_BREATH_HOLD, STOP_PAIN],
    equipment: "Bed or mat",
    setup: { en: "Lie on your back with your knees bent and feet flat. Rest your hands on your lower tummy.", ru: "Peeth ke bal let jayein, ghutne mude aur paon sapaat. Haath neeche pait par rakhein." },
    steps: [
      { en: "Breathe in and relax. Then breathe out, squeeze and lift the pelvic floor gently.", ru: "Saans andar lein aur dheela chhorein. Phir saans bahar nikalte hue pelvic floor ko aahista dabayein aur upar khinchein." },
      { en: "Hold and count slowly: one, two, three… while you keep breathing.", ru: "Hold karein aur aahista ginein: ek, do, teen… saans lete rahein." },
      { en: "Let go completely and rest for the same count before the next one.", ru: "Poori tarah chhor dein aur agle se pehle utni hi ginti tak aaram karein." },
    ],
    breathing: { en: "Breathe normally while you hold. Do not hold your breath.", ru: "Hold ke dauran normal saans lein. Saans na rokein." },
    mistakes: [{ en: "Holding too long and then losing the squeeze", ru: "Bohat der hold karna aur phir squeeze chhut jana" }, { en: "Tightening the buttocks and thighs", ru: "Kulhe aur thighs sakht karna" }, { en: "Not resting as long as you held", ru: "Jitni der hold kiya utni der aaram na karna" }],
    dosage: { sets: 3, reps: 8, holdSeconds: 6, restSeconds: 45, frequency: "2 to 3 times a day", side: "both" },
    progressions: ["Add one second to the hold each week, up to 10 seconds", "Practise sitting, then standing"],
    regressions: ["Shorter holds of 2 to 3 seconds", "Fewer repetitions"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "supine", surface: "plinth", sided: false,
      start: { ...HOOK, ...SUPINE_ARMS },
      moves: [
        { to: { trunk: { flex: -4 }, neck: { flex: -3 } }, ms: 1800, breath: "in", say: { en: "Breathe in and relax.", ru: "Saans andar lein aur dheela chhorein." } },
        { to: { trunk: { flex: 1 }, neck: { flex: 1 } }, ms: 1300, hold: 5000, breath: "out", say: { en: "Squeeze, lift and hold. Count slowly and keep breathing.", ru: "Dabayein, upar khinchein aur hold karein. Aahista ginein aur saans lete rahein." } },
      ],
      returnMs: 1500, restMs: 3000, view: "side", zoom: 0.85, glow: GLOW,
    },
  },
  {
    id: "kegel-side-lying",
    name: { en: "Kegel, lying on your side", ru: "Kegel, karwat le kar" },
    regions: ["lumbar", "hip"], category: "stabilisation", level: "beginner",
    targets: "Pelvic floor muscles in a position that is comfortable in later pregnancy and after a caesarean",
    summary: { en: "Lying on your side with a pillow between your knees, squeeze and lift the pelvic floor, hold, then relax fully.", ru: "Karwat le kar, ghutno ke beech takiya rakhein, pelvic floor ko dabayein aur upar khinchein, hold karein, phir poori tarah dheela chhorein." },
    indications: ["Later pregnancy, when lying flat on the back is uncomfortable or makes you dizzy", "After a caesarean, when lying on your side is easier", "Pelvic girdle ache in pregnancy", "Any time you prefer a more comfortable position"],
    contraindications: ["Pelvic pain that gets worse with squeezing", "Do not practise by stopping your urine flow", "Bleeding, fluid leaking or reduced baby movements in pregnancy: contact your doctor"],
    safety: [{ en: "Put a pillow between your knees and another under your tummy if you are pregnant.", ru: "Ghutno ke beech takiya rakhein, aur pregnancy mein pait ke neeche bhi ek takiya." }, NO_BREATH_HOLD, STOP_PAIN],
    equipment: "Bed; two pillows",
    setup: { en: "Lie on your side with your knees bent, a pillow between your knees and your head on a pillow.", ru: "Karwat le kar lete rahein, ghutne mude, ghutno ke beech takiya aur sar ke neeche takiya." },
    steps: [
      { en: "Breathe in and relax.", ru: "Saans andar lein aur dheela chhorein." },
      { en: "Breathe out, squeeze and lift the pelvic floor gently, and hold for about 5 seconds.", ru: "Saans bahar nikalte hue pelvic floor ko aahista dabayein aur upar khinchein, aur lagbhag 5 second hold karein." },
      { en: "Let go completely and rest before the next one.", ru: "Poori tarah chhor dein aur agle se pehle aaram karein." },
    ],
    breathing: { en: "Breathe normally. Breathe out as you squeeze.", ru: "Normal saans lein. Squeeze karte waqt saans bahar nikalein." },
    mistakes: [{ en: "Rolling the hips back to squeeze", ru: "Squeeze ke liye kulhe peeche ghumana" }, { en: "Holding the breath", ru: "Saans rokna" }, { en: "Squeezing the buttocks instead", ru: "Is ki jagah kulhe dabana" }],
    dosage: { sets: 3, reps: 8, holdSeconds: 5, restSeconds: 45, frequency: "3 times a day", side: "both" },
    progressions: ["Sitting, then standing", "Longer holds"],
    regressions: ["Shorter holds of 2 to 3 seconds", "Fewer repetitions"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "sidelying", surface: "plinth", sided: true,
      start: SIDE_START,
      moves: [
        { to: { ...SIDE_START, trunk: { flex: -2 } }, ms: 1700, breath: "in", say: { en: "Breathe in and relax.", ru: "Saans andar lein aur dheela chhorein." } },
        { to: { ...SIDE_START, trunk: { flex: 3 } }, ms: 1300, hold: 4000, breath: "out", say: { en: "Squeeze and lift gently, and hold.", ru: "Aahista dabayein aur upar khinchein, aur hold karein." } },
      ],
      returnMs: 1500, restMs: 2500, view: "front", zoom: 0.85, glow: GLOW,
    },
  },
  {
    id: "kegel-standing",
    name: { en: "Kegel, standing at the counter", ru: "Kegel, khare ho kar (counter ke paas)" },
    regions: ["lumbar", "hip"], category: "functional", level: "intermediate",
    targets: "Pelvic floor muscles against gravity: the position where leaking usually happens",
    summary: { en: "Standing tall with your hands on a counter, squeeze and lift the pelvic floor, hold, then relax fully.", ru: "Seedhe khare ho kar haath counter par rakhein, pelvic floor ko dabayein aur upar khinchein, hold karein, phir poori tarah dheela chhorein." },
    indications: ["Leaking when standing, walking, lifting or carrying a child", "Progression after lying and sitting", "Heaviness at the end of the day (mild; tell your physiotherapist)", "Everyday use: while cooking, washing up or waiting in a queue"],
    contraindications: ["Pelvic pain that gets worse with squeezing", "Do not practise by stopping your urine flow", "Bleeding or a bulge down below: ask your doctor before exercise", "Dizziness on standing: do it sitting"],
    safety: [{ en: "Hold the counter for balance. Stand tall, knees soft, not locked.", ru: "Tawazun ke liye counter pakar lein. Seedhe khare hon, ghutne narm, band nahi." }, NO_BREATH_HOLD, STOP_PAIN],
    equipment: "A kitchen counter or a sturdy chair back",
    setup: { en: "Stand tall with your feet hip-width apart, knees soft, and your hands resting on a counter.", ru: "Seedhe khare hon, paon kulhon ki chaurai jitne alag, ghutne narm, haath counter par." },
    steps: [
      { en: "Breathe in and relax your tummy and buttocks.", ru: "Saans andar lein aur pait aur kulhe dheele rakhein." },
      { en: "Breathe out, squeeze and lift the pelvic floor, and hold for about 5 seconds.", ru: "Saans bahar nikalte hue pelvic floor ko dabayein aur upar khinchein, aur lagbhag 5 second hold karein." },
      { en: "Let go completely and rest before the next one.", ru: "Poori tarah chhor dein aur agle se pehle aaram karein." },
    ],
    breathing: { en: "Breathe normally. Do not hold your breath.", ru: "Normal saans lein. Saans na rokein." },
    mistakes: [{ en: "Leaning forward on the counter and slumping", ru: "Counter par jhuk kar dhalak jana" }, { en: "Locking the knees", ru: "Ghutne band kar dena" }, { en: "Tightening the buttocks and thighs", ru: "Kulhe aur thighs sakht karna" }],
    dosage: { sets: 3, reps: 8, holdSeconds: 5, restSeconds: 45, frequency: "2 to 3 times a day", side: "both" },
    progressions: ["During daily tasks such as lifting the baby", "Squeeze before you cough or lift (the knack)"],
    regressions: ["Pelvic floor squeeze, sitting", "Shorter holds"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "standing", sided: false,
      start: { trunk: { flex: 4 }, shoulder: { flex: 25 }, "shoulder:o": { flex: 25 }, elbow: { flex: 30 }, "elbow:o": { flex: 30 } },
      moves: [
        { to: { trunk: { flex: 0 }, neck: { flex: -3 }, shoulder: { flex: 25 }, "shoulder:o": { flex: 25 }, elbow: { flex: 30 }, "elbow:o": { flex: 30 } }, ms: 1500, hold: 4500, breath: "out", say: { en: "Stand tall, squeeze and lift, and keep breathing.", ru: "Seedhe khare hon, dabayein aur upar khinchein, aur saans lete rahein." } },
      ],
      returnMs: 1500, restMs: 2500, view: "side", zoom: 0.9, glow: GLOW,
    },
  },
  {
    id: "the-knack",
    name: { en: "The Knack: squeeze before you cough", ru: "The Knack: khansne se pehle squeeze" },
    regions: ["lumbar", "hip"], category: "functional", level: "intermediate",
    targets: "Pelvic floor timing: squeezing just before a cough, sneeze or lift to stop leaking",
    summary: { en: "Sitting tall, squeeze and lift the pelvic floor first, then cough once while keeping the squeeze, then relax.", ru: "Seedhe baith kar pehle pelvic floor ko dabayein aur upar khinchein, phir squeeze rakhte hue ek baar khansein, phir dheela chhor dein." },
    indications: ["Leaking when coughing, sneezing, laughing or lifting", "After childbirth, once basic squeezes are easy", "During pregnancy, when your doctor allows exercise"],
    contraindications: ["Pelvic pain that gets worse with squeezing", "Do not practise it by coughing hard: one gentle cough is enough", "Bleeding or a bulge down below: ask your doctor first", "After a recent caesarean or surgery: keep the cough very gentle and hold your wound with a pillow"],
    safety: [{ en: "Cough gently, once. A hard cough is not needed.", ru: "Aahista ek baar khansein. Zor ki khansi ki zaroorat nahi." }, { en: "After a caesarean, press a small pillow on your wound while you cough.", ru: "Caesarean ke baad khansne par zakhm par chhota takiya dabayein." }, STOP_PAIN],
    equipment: "A firm chair",
    setup: { en: "Sit tall on a firm chair, feet flat and apart, hands resting on your thighs.", ru: "Sakht kursi par seedhe baithein, paon sapaat aur alag, haath thighs par." },
    steps: [
      { en: "Squeeze and lift the pelvic floor first.", ru: "Sab se pehle pelvic floor ko dabayein aur upar khinchein." },
      { en: "While you keep squeezing, give one gentle cough.", ru: "Squeeze rakhte hue ek aahista khansi karein." },
      { en: "Let go and relax fully. Repeat 5 times.", ru: "Chhor dein aur poori tarah dheela hon. 5 baar dohrayein." },
    ],
    breathing: { en: "Breathe in and relax first. Squeeze before the cough.", ru: "Pehle saans andar lein aur dheela chhorein. Khansi se pehle squeeze karein." },
    mistakes: [{ en: "Coughing first and squeezing after", ru: "Pehle khansna aur baad mein squeeze karna" }, { en: "Coughing too hard", ru: "Bohat zor se khansna" }, { en: "Letting the squeeze go when you cough", ru: "Khansi ke waqt squeeze chhor dena" }],
    dosage: { sets: 2, reps: 5, restSeconds: 45, frequency: "Once or twice a day", side: "both" },
    progressions: ["Use the knack standing", "Use it for real: before you sneeze, laugh or lift your child"],
    regressions: ["Practise only the squeeze first (Pelvic floor squeeze, sitting)"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "standing", sided: false,
      start: { ...SIT_TALL, trunk: { flex: 2 } },
      props: [CHAIR],
      moves: [
        { to: { ...SIT_TALL, trunk: { flex: 0 }, neck: { flex: -3 } }, ms: 1300, hold: 1200, breath: "out", say: { en: "Squeeze and lift first.", ru: "Pehle dabayein aur upar khinchein." } },
        { to: { ...SIT_TALL, trunk: { flex: 11 }, neck: { flex: 6 } }, ms: 350, hold: 500, say: { en: "Now one gentle cough, keeping the squeeze.", ru: "Ab squeeze rakhte hue ek aahista khansi." } },
      ],
      returnMs: 1500, restMs: 2500, view: "side", zoom: 0.9, glow: GLOW,
    },
  },
  {
    id: "pelvic-floor-bridge",
    name: { en: "Bridge with pelvic floor squeeze", ru: "Bridge aur pelvic floor squeeze" },
    regions: ["lumbar", "hip"], category: "strength", level: "intermediate",
    targets: "Pelvic floor with the buttocks, hamstrings and deep tummy muscles working together",
    summary: { en: "Lying with knees bent, squeeze and lift the pelvic floor, then lift your hips into a bridge, lower slowly and relax.", ru: "Ghutne mod kar let jayein, pelvic floor ko dabayein aur upar khinchein, phir kulhe utha kar bridge banayein, aahista neeche aayein aur dheela hon." },
    indications: ["Postnatal strengthening of the pelvic floor, buttocks and back", "Low back or pelvic pain after pregnancy", "Progression once lying squeezes are easy"],
    contraindications: ["Pelvic pain that gets worse with squeezing", "Not in later pregnancy if lying on your back makes you dizzy", "Bleeding or a bulge down below: ask your doctor first", "Wait for your doctor's or physiotherapist's advice after a caesarean"],
    safety: [{ en: "Lift only as high as is comfortable. Do not arch your back.", ru: "Utna hi uthayein jitna aaram se ho. Kamar arch na karein." }, NO_BREATH_HOLD, STOP_PAIN],
    equipment: "Bed or mat",
    setup: { en: "Lie on your back with your knees bent and feet flat, hip-width apart. Rest your arms by your sides.", ru: "Peeth ke bal let jayein, ghutne mude aur paon sapaat, kulhon jitne alag. Bazu paas rakhein." },
    steps: [
      { en: "Breathe in. Then breathe out, squeeze and lift the pelvic floor.", ru: "Saans andar lein. Phir saans bahar nikalte hue pelvic floor ko dabayein aur upar khinchein." },
      { en: "Keep the squeeze and lift your hips until your body makes a straight line.", ru: "Squeeze rakhte hue kulhe utayein jab tak jism seedhi line na ban jaye." },
      { en: "Lower slowly, let go and relax fully. Repeat.", ru: "Aahista neeche aayein, chhor dein aur poori tarah dheela hon. Dohrayein." },
    ],
    breathing: { en: "Breathe out as you squeeze and lift. Breathe in as you lower.", ru: "Dabate aur uthate waqt saans bahar nikalein. Neeche aate waqt saans andar lein." },
    mistakes: [{ en: "Arching the lower back to lift higher", ru: "Zyada uthne ke liye kamar arch karna" }, { en: "Letting the squeeze go at the top", ru: "Upar pahunch kar squeeze chhor dena" }, { en: "Holding the breath", ru: "Saans rokna" }],
    dosage: { sets: 2, reps: 8, holdSeconds: 3, restSeconds: 60, frequency: "Once a day", side: "both" },
    progressions: ["Longer holds at the top", "Single leg bridge once strong"],
    regressions: ["Do the squeeze lying without lifting", "Lift only a little"],
    evidence: ["dumoulin2018"],
    motion: {
      position: "supine", surface: "plinth", sided: false,
      start: { ...HOOK, ...SUPINE_ARMS },
      anchor: { bone: "foot", stance: "both" }, tiltAbout: "shoulders",
      moves: [{ to: { ...BRIDGE_TOP }, ms: 1900, hold: 1500, breath: "out", say: { en: "Squeeze first, then lift your hips into a straight line.", ru: "Pehle dabayein, phir kulhe utha kar seedhi line banayein." } }],
      returnMs: 2100, view: "side", zoom: 0.85, glow: { bones: ["pelvis", "upperleg01"], sides: "both" },
      mistake: {
        text: { en: "Mistake: arching the lower back instead of using the buttocks.", ru: "Ghalti: kulhon ki jagah kamar ko arch karna." },
        moves: [{ to: { hip: { flex: 44 }, "hip:o": { flex: 44 }, trunk: { flex: -16 } }, ms: 1900, hold: 1200 }],
      },
    },
  },
];
