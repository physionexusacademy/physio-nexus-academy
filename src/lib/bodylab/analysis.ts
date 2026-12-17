/**
 * Body Lab movement analysis: pure maths on the pose model's frames (no browser code), so every rule is tested in node with made-up skeletons.
 * Angles are worked out in PIXELS (x times width, y times height), never in the normalised square. Every number is a screening ESTIMATE from one phone camera:
 * the thresholds are rough teaching values, not validated clinical cut-offs, and the report says so.
 */
import { LM, type Frame, type LandmarkName } from "../formcheck/types.ts";

export type View = "front" | "side";
export type Flag = "ok" | "watch" | "flag";
export type Finding = { id: string; value: number; unit: "deg" | "pct" | "spm" | "ratio"; margin: number; flag: Flag; note?: string };
export type AnalysisResult = { ok: boolean; reason?: "too_few_frames" | "no_person" | "too_dark" | "too_short"; frames: number; seconds: number; findings: Finding[]; faults: string[] };

const MIN_VIS = 0.5;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

type P = { x: number; y: number };
export const pt = (f: Frame, n: LandmarkName, minV = MIN_VIS): P | null => {
  const l = f.lm[LM[n]];
  return l && l.v >= minV ? { x: l.x * f.w, y: l.y * f.h } : null;
};
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
/** angle of the line a->b away from horizontal, -90..90 */
export const tiltDeg = (a: P, b: P) => { let d = deg(Math.atan2(b.y - a.y, b.x - a.x)); if (d > 90) d -= 180; if (d < -90) d += 180; return d; };
/** angle of the line a->b away from vertical (up), signed: positive when b is to the image right of a */
export const leanDeg = (from: P, to: P) => deg(Math.atan2(to.x - from.x, from.y - to.y));
/** interior angle at b between a and c, 0..180 */
export const angleAt = (a: P, b: P, c: P) => {
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (!m) return NaN;
  return deg(Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / m))));
};

export const percentile = (xs: number[], p: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const spread = (xs: number[]) => percentile(xs, 0.95) - percentile(xs, 0.05);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Frames the person can be read in at all. */
export function usable(frames: Frame[]) {
  const seen = frames.filter((f) => f.lm.filter((l) => l.v >= MIN_VIS).length >= 16);
  const dark = frames.length > 0 && mean(frames.map((f) => f.luma ?? 130)) < 45;
  return { seen, dark };
}
const duration = (frames: Frame[]) => (frames.length > 1 ? (frames[frames.length - 1].t - frames[0].t) / 1000 : 0);

/** Counts steps from the up-and-down difference between the two ankles (each crossing of zero is one step). */
export function stepCount(frames: Frame[]) {
  const d: number[] = [];
  for (const f of frames) { const l = pt(f, "leftAnkle"), r = pt(f, "rightAnkle"); if (l && r) d.push(l.y - r.y); }
  if (d.length < 8) return { steps: 0, usedFrames: d.length };
  const amp = spread(d);
  const dead = amp * 0.15;
  let sign = 0, steps = 0;
  for (const v of d) {
    const s = v > dead ? 1 : v < -dead ? -1 : 0;
    if (s !== 0 && s !== sign) { if (sign !== 0) steps++; sign = s; }
  }
  return { steps, usedFrames: d.length };
}

export function analyseGait(frames: Frame[], view: View): AnalysisResult {
  const { seen, dark } = usable(frames);
  const seconds = duration(frames);
  const base = { frames: frames.length, seconds: round1(seconds) };
  if (dark) return { ok: false, reason: "too_dark", ...base, findings: [], faults: [] };
  if (frames.length < 20) return { ok: false, reason: "too_few_frames", ...base, findings: [], faults: [] };
  if (seen.length < frames.length * 0.4) return { ok: false, reason: "no_person", ...base, findings: [], faults: [] };
  if (seconds < 4) return { ok: false, reason: "too_short", ...base, findings: [], faults: [] };

  const findings: Finding[] = [];
  const add = (f: Omit<Finding, "flag"> & { flag?: Flag }) => findings.push({ flag: "ok", ...f, value: round1(f.value) });
  const { steps } = stepCount(seen);
  if (steps >= 4) add({ id: "cadence", value: (steps / seconds) * 60, unit: "spm", margin: 8 });

  const pelvis: number[] = [], shoulders: number[] = [], lean: number[] = [];
  const lAnk: number[] = [], rAnk: number[] = [], lKnee: number[] = [], rKnee: number[] = [];
  let legLen = 0, legN = 0;
  for (const f of seen) {
    const lh = pt(f, "leftHip"), rh = pt(f, "rightHip"), ls = pt(f, "leftShoulder"), rs = pt(f, "rightShoulder");
    if (lh && rh) pelvis.push(tiltDeg(lh, rh));
    if (ls && rs) shoulders.push(tiltDeg(ls, rs));
    if (lh && rh && ls && rs) lean.push(leanDeg(mid(lh, rh), mid(ls, rs)));
    const la = pt(f, "leftAnkle"), ra = pt(f, "rightAnkle"), lk = pt(f, "leftKnee"), rk = pt(f, "rightKnee");
    if (la) lAnk.push(la.y); if (ra) rAnk.push(ra.y);
    if (lh && lk && la) { lKnee.push(angleAt(lh, lk, la)); }
    if (rh && rk && ra) { rKnee.push(angleAt(rh, rk, ra)); }
    if (lh && lk && la) { legLen += dist(lh, lk) + dist(lk, la); legN++; }
  }
  const leg = legN ? legLen / legN : 0;

  if (view === "front") {
    if (pelvis.length >= 15) add({ id: "pelvicTilt", value: spread(pelvis), unit: "deg", margin: 2.5 });
    if (shoulders.length >= 15) add({ id: "shoulderTilt", value: spread(shoulders), unit: "deg", margin: 2.5 });
    if (lean.length >= 15) add({ id: "trunkSway", value: spread(lean), unit: "deg", margin: 2.5 });
    if (lean.length >= 15) add({ id: "trunkLean", value: mean(lean), unit: "deg", margin: 2 });
  } else {
    if (lean.length >= 15) add({ id: "trunkLean", value: Math.abs(mean(lean)), unit: "deg", margin: 2 });
  }
  if (leg > 0 && lAnk.length >= 15 && rAnk.length >= 15) {
    const l = spread(lAnk) / leg, r = spread(rAnk) / leg;
    const hi = Math.max(l, r), lo = Math.min(l, r);
    if (lo > 0) add({ id: "stepAsymmetry", value: hi / lo, unit: "ratio", margin: 0.15, note: l > r ? "left" : "right" });
  }
  if (view === "side" && lKnee.length >= 15 && rKnee.length >= 15) {
    const lp = 180 - percentile(lKnee, 0.05), rp = 180 - percentile(rKnee, 0.05);
    add({ id: "kneePeakDiff", value: Math.abs(lp - rp), unit: "deg", margin: 6, note: lp > rp ? "left" : "right" });
  }

  const thresholds: Record<string, [number, number]> = { pelvicTilt: [5, 8], shoulderTilt: [6, 10], trunkSway: [5, 9], stepAsymmetry: [1.2, 1.4], kneePeakDiff: [10, 18] };
  const faults: string[] = [];
  for (const f of findings) {
    if (f.id === "trunkLean") { const a = Math.abs(f.value); f.flag = a >= (view === "side" ? 12 : 6) ? "flag" : a >= (view === "side" ? 7 : 3.5) ? "watch" : "ok"; if (f.flag !== "ok") faults.push(view === "side" ? "trunkForward" : "trunkLeanFront"); continue; }
    const t = thresholds[f.id];
    if (!t) continue;
    f.flag = f.value >= t[1] ? "flag" : f.value >= t[0] ? "watch" : "ok";
    if (f.flag !== "ok") faults.push(f.id);
  }
  return { ok: true, ...base, findings, faults: Array.from(new Set(faults)) };
}
