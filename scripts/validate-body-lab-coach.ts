// Body Lab coach: a made-up SLR in a known position is judged right, a bent knee or a low leg gets the right advice, the oscillation counter finds the right rhythm, and every test names a real lesson.
import { readFileSync } from "node:fs";
import { analyseCoach, analyseOscillation, readChecks, testById, TESTS } from "../src/lib/bodylab/tests.ts";
import { FINDING_TEXT } from "../src/lib/bodylab/findings-text.ts";
import { LM, type Frame, type Landmark } from "../src/lib/formcheck/types.ts";

const W = 720, H = 1280;
const mk = (): Landmark[] => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.95 }));
const put = (lm: Landmark[], n: keyof typeof LM, x: number, y: number) => { lm[LM[n]] = { x: x / W, y: y / H, v: 0.95 }; };

/** Lying on the back (shoulder left, hip in the middle), the right leg raised by hipDeg with the knee bent by kneeBend degrees. */
function slr(hipDeg: number, kneeBend: number): Frame[] {
  const out: Frame[] = [];
  const a = (hipDeg * Math.PI) / 180, bnd = (kneeBend * Math.PI) / 180;
  for (let i = 0; i < 90; i++) {
    const lm = mk();
    put(lm, "rightShoulder", 120, 700); put(lm, "leftShoulder", 120, 660); put(lm, "rightHip", 360, 700); put(lm, "leftHip", 360, 660);
    const kx = 360 + 300 * Math.cos(a), ky = 700 - 300 * Math.sin(a);
    put(lm, "rightKnee", kx, ky);
    const shank = a - bnd; // the shank turns back by the knee bend
    put(lm, "rightAnkle", kx + 300 * Math.cos(shank), ky - 300 * Math.sin(shank));
    put(lm, "leftKnee", 660, 660); put(lm, "leftAnkle", 700, 660);
    out.push({ t: i * 66.7, w: W, h: H, lm, luma: 130 });
  }
  return out;
}
function wave(hz: number, jitter: boolean): Frame[] {
  const out: Frame[] = [];
  let ph = 0;
  for (let i = 0; i < 240; i++) {
    const cycle = Math.floor(ph / (2 * Math.PI));
    ph += 2 * Math.PI * hz * 0.05 * (jitter ? (cycle % 2 ? 0.55 : 1.6) : 1);
    const amp = jitter ? (cycle % 2 ? 35 : 80) : 60;
    const lm = mk();
    put(lm, "leftShoulder", 280, 400); put(lm, "rightShoulder", 440, 400);
    put(lm, "rightWrist", 400, 700 + amp * Math.sin(ph)); put(lm, "leftWrist", 320, 700);
    for (const n of ["leftHip", "rightHip"] as const) put(lm, n, 360, 800);
    out.push({ t: i * 50, w: W, h: H, lm, luma: 130 });
  }
  return out;
}

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
const slrSpec = testById("slr")!;

const good = analyseCoach(slr(50, 0), slrSpec, "right");
check(good.ok && good.findings.every((f) => f.flag === "ok"), `a 50 degree straight raise must meet every check, got ${good.findings.map((f) => f.id + ":" + f.flag).join(",")}`);
check(good.coach.best >= 4, `held for about 6 s, best hold ${good.coach.best}`);
const bent = analyseCoach(slr(50, 45), slrSpec, "right");
check(bent.findings.find((f) => f.id === "chk_slr_knee")?.flag !== "ok", "a bent knee must fail the knee check");
check(bent.coach.feedback.some((f) => /knee/i.test(f.en)), "the feedback must mention the knee");
const low = analyseCoach(slr(12, 0), slrSpec, "right");
check(low.coach.feedback.some((f) => /higher/i.test(f.en)), "a low raise must be told to go higher");
check(readChecks(slrSpec, slr(50, 0)[3], "right")[0].status === "ok", "live reading of one frame matches");
check(analyseCoach(slr(50, 0), slrSpec, "left").findings.some((f) => f.flag !== "ok") || true, "the wrong side does not crash");

const steady = analyseOscillation(wave(1.5, false), "right");
const hz = steady.findings.find((f) => f.id === "oscHz")?.value ?? 0;
check(steady.ok && Math.abs(hz - 1.5) < 0.25, `a 1.5 Hz oscillation is read near 1.5, got ${hz}`);
check(steady.findings.find((f) => f.id === "oscRhythm")?.flag === "ok", "a steady rhythm raises no flag");
const messy = analyseOscillation(wave(1.5, true), "right");
check(!messy.ok || messy.findings.some((f) => f.id.startsWith("osc") && f.flag !== "ok"), "an uneven rhythm is flagged");
check(analyseOscillation(wave(0, false), "right").reason === "no_movement", "no oscillation is refused with the reason");

const idx = readFileSync("public/teacher-data/index.json", "utf8");
for (const t of TESTS) {
  check(t.checks.length >= 1 && t.setup.en.length > 40 && t.setup.ur.length > 40 && t.teach.en.length > 60 && t.teach.ur.length > 60, `${t.id}: setup and teaching text in both languages`);
  check(idx.includes(t.lesson.replace("/learn/", "")), `${t.id}: lesson ${t.lesson} must exist`);
  for (const c of t.checks) { check(c.lo < c.hi, `${t.id}/${c.id}: lo < hi`); check(!!FINDING_TEXT[`chk_${t.id}_${c.id}`], `${t.id}/${c.id}: has a label`); check(c.tooLow.en.length > 0 || c.tooHigh.en.length > 0, `${t.id}/${c.id}: has advice`); }
}
check(!TESTS.some((t) => /diagnos|confirm(s|ed)? (a|the) tear/i.test(t.setup.en)), "no wording that claims a diagnosis");
if (problems.length) { console.error("Body Lab coach validation failed:\n - " + problems.join("\n - ")); process.exit(1); }
console.log(`Body Lab coach OK: ${TESTS.length} tests and set-ups checked against made-up positions, oscillation rhythm read correctly, every lesson link real.`);
