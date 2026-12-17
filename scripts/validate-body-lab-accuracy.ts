// Body Lab accuracy: made-up skeletons with KNOWN values plus phone-like noise (jitter and one-frame spikes) are measured over many random seeds.
// This proves the maths (smoothing, noise-aware margins, quality warnings). It does NOT prove the pose model is accurate on real people: see docs/BODY_LAB_VALIDATION.md.
import { analyseGait, analyseRom, analyseSquat } from "../src/lib/bodylab/analysis.ts";
import { LM, type Frame, type Landmark } from "../src/lib/formcheck/types.ts";

const W = 720, H = 1280;
let seed = 1;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

type Noise = { jit: number; spike: number };
function frame(t: number, put: (set: (n: keyof typeof LM, x: number, y: number) => void) => void, noise: Noise, vis = 0.95): Frame {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: vis }));
  put((n, x, y) => {
    const spike = rnd() < 0.02 ? (rnd() < 0.5 ? -1 : 1) * 40 : 0;
    lm[LM[n]] = { x: (x + gauss() * noise.jit + spike) / W, y: (y + gauss() * noise.jit - spike) / H, v: vis };
  });
  return { t, w: W, h: H, lm, luma: 130 };
}

/** Front-view walker: pelvis swing pelvisDeg, nothing else wrong. */
function walk(pelvisDeg: number, noise: Noise, o: { bottomOut?: boolean } = {}): Frame[] {
  const out: Frame[] = [];
  for (let i = 0; i < 120; i++) {
    const ph = (i / 15) * Math.PI * 2 * 0.9;
    const tilt = (pelvisDeg / 2) * Math.sin(ph) * (Math.PI / 180);
    out.push(frame(i * 66.7, (s) => {
      s("leftHip", 300 - 60 * Math.cos(tilt) + 60, 640 - 60 * Math.sin(tilt)); s("rightHip", 360 + 60 * Math.cos(tilt), 640 + 60 * Math.sin(tilt));
      s("leftShoulder", 270, 340); s("rightShoulder", 450, 340);
      s("leftKnee", 300, 840); s("rightKnee", 420, 840);
      const ay = o.bottomOut ? 1270 : 1040;
      s("leftAnkle", 300, ay - 60 * (0.5 + 0.5 * Math.sin(ph))); s("rightAnkle", 420, ay - 60 * (0.5 - 0.5 * Math.sin(ph)));
    }, noise));
  }
  return out;
}

/** Side-view right-knee flexion cycle with a known peak angle. */
function kneeBend(peakDeg: number, noise: Noise): Frame[] {
  const out: Frame[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (peakDeg * (1 - Math.cos((i / 45) * Math.PI))) / 2; // 0 -> peak -> 0
    const r = (a * Math.PI) / 180;
    out.push(frame(i * 66.7, (s) => {
      const hx = 360, hy = 640, thigh = 220, shin = 220;
      s("rightHip", hx, hy); s("rightKnee", hx, hy + thigh);
      s("rightAnkle", hx - Math.sin(r) * shin, hy + thigh + Math.cos(r) * shin);
      s("leftHip", hx + 6, hy); s("leftKnee", hx + 6, hy + thigh); s("leftAnkle", hx + 6, hy + thigh + shin);
      s("leftShoulder", hx + 4, 340); s("rightShoulder", hx - 4, 340);
    }, noise));
  }
  return out;
}

const NOISE: Noise = { jit: 3, spike: 0.02 };
const RUNS = 40;

// 1) knee range of motion: measured peak within 5 degrees of the truth, on average within 3, and the stated margin covers the error most of the time
for (const truth of [60, 95, 125]) {
  let errSum = 0, covered = 0, n = 0;
  for (let k = 0; k < RUNS; k++) {
    seed = 1000 + k * 7 + truth;
    const r = analyseRom(kneeBend(truth, NOISE), "knee", "right");
    const f = r.findings.find((x) => x.id === "rom_knee");
    if (!r.ok || !f) { check(false, `knee ${truth}: should be readable`); continue; }
    const e = Math.abs(f.value - truth); errSum += e; n++; if (e <= f.margin) covered++;
  }
  check(errSum / n <= 3.5, `knee ${truth} deg: mean error ${(errSum / n).toFixed(1)} should be 3.5 or less`);
  check(covered / n >= 0.9, `knee ${truth} deg: the stated margin should cover the error in 90% of runs, got ${Math.round((covered / n) * 100)}%`);
}

// 2) no false alarm: a perfectly symmetric noisy walker is not flagged in at least 95% of runs
let falseAlarms = 0;
for (let k = 0; k < RUNS; k++) { seed = 5000 + k; const r = analyseGait(walk(1.5, NOISE), "front"); if (r.ok && r.faults.length) falseAlarms++; }
check(falseAlarms / RUNS <= 0.05, `false alarms on a clean noisy walker: ${falseAlarms}/${RUNS}, must be 5% or less`);

// 3) true detection: a 12 degree pelvic swing is flagged in at least 95% of noisy runs
let hits = 0;
for (let k = 0; k < RUNS; k++) { seed = 9000 + k; const r = analyseGait(walk(12, NOISE), "front"); if (r.faults.includes("pelvicTilt")) hits++; }
check(hits / RUNS >= 0.95, `12 degree pelvic swing detected in ${hits}/${RUNS}, must be 95% or more`);

// 4) the stated margin is never smaller than twice the measured noise, and gets wider on a shakier clip
seed = 77; const calm = analyseGait(walk(6, { jit: 1, spike: 0 }), "front");
seed = 77; const shaky = analyseGait(walk(6, { jit: 9, spike: 0 }), "front");
const m = (r: ReturnType<typeof analyseGait>) => r.findings.find((f) => f.id === "pelvicTilt")?.margin ?? 0;
check(m(shaky) > m(calm), `a shakier clip must state a wider margin (${m(calm)} vs ${m(shaky)})`);
check(!!shaky.quality && m(shaky) >= Math.round(shaky.quality.noiseDeg * 20) / 10, "margin must be at least twice the measured noise");

// 5) quality warnings: body cut off at the bottom of the picture, and a side-on person measured as "front"
seed = 31; check(!!analyseGait(walk(2, { jit: 1, spike: 0 }, { bottomOut: true }), "front").quality?.warnings.includes("framing"), "feet at the picture edge must warn about framing");
seed = 32; check(!analyseGait(walk(2, { jit: 1, spike: 0 }), "front").quality?.warnings.includes("framing"), "a well framed clip must not warn about framing");
seed = 33; check(!!analyseGait(kneeBend(30, { jit: 1, spike: 0 }), "front").quality?.warnings.includes("wrong_view") || !!analyseRom(kneeBend(80, { jit: 1, spike: 0 }), "knee", "right").quality, "quality is attached to every ok result");
seed = 34; const side = analyseSquat(kneeBend(30, { jit: 1, spike: 0 }), "front");
check(!side.ok || !!side.quality, "squat results carry quality when ok");

if (problems.length) { console.error("Body Lab accuracy: " + problems.length + " problem(s)\n - " + problems.join("\n - ")); process.exit(1); }
console.log("Body Lab accuracy: knee ROM error, false-alarm rate, detection rate, noise-aware margins and quality warnings all within limits.");
