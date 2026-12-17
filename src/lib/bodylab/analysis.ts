/**
 * Body Lab movement analysis: pure maths on the pose model's frames (no browser code), so every rule is tested in node with made-up skeletons.
 * Angles are worked out in PIXELS (x times width, y times height), never in the normalised square. Every number is a screening ESTIMATE from one phone camera:
 * the thresholds are rough teaching values, not validated clinical cut-offs, and the report says so.
 */
import { LM, type Frame, type LandmarkName } from "../formcheck/types.ts";
import { assess, smoothFrames, type Quality } from "./quality.ts";

export type View = "front" | "side";
export type Flag = "ok" | "watch" | "flag";
export type Finding = { id: string; value: number; unit: "deg" | "pct" | "spm" | "ratio"; margin: number; flag: Flag; note?: string };
export type AnalysisResult = { ok: boolean; reason?: "too_few_frames" | "no_person" | "too_dark" | "too_short" | "no_movement"; frames: number; seconds: number; findings: Finding[]; faults: string[]; quality?: Quality };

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

function gaitCore(frames: Frame[], view: View): AnalysisResult {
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

/** Frames of one reading, with the gate every tool shares (dark, too few, no person, too short). */
function gate(frames: Frame[], minSeconds: number): { fail?: AnalysisResult; seen: Frame[]; seconds: number } {
  const { seen, dark } = usable(frames);
  const seconds = duration(frames);
  const base = { frames: frames.length, seconds: round1(seconds), findings: [] as Finding[], faults: [] as string[] };
  if (dark) return { fail: { ok: false, reason: "too_dark", ...base }, seen, seconds };
  if (frames.length < 20) return { fail: { ok: false, reason: "too_few_frames", ...base }, seen, seconds };
  if (seen.length < frames.length * 0.4) return { fail: { ok: false, reason: "no_person", ...base }, seen, seconds };
  if (seconds < minSeconds) return { fail: { ok: false, reason: "too_short", ...base }, seen, seconds };
  return { seen, seconds };
}
const grade = (v: number, watch: number, flag: number): Flag => (v >= flag ? "flag" : v >= watch ? "watch" : "ok");

/** Squat: front view (knees, weight shift, shoulders) or side view (depth, forward lean). The bottom is where the hips are lowest. */
function squatCore(frames: Frame[], view: View): AnalysisResult {
  const g = gate(frames, 3);
  if (g.fail) return g.fail;
  const base = { frames: frames.length, seconds: round1(g.seconds) };
  const rows = g.seen.map((f) => ({ f, lh: pt(f, "leftHip"), rh: pt(f, "rightHip"), lk: pt(f, "leftKnee"), rk: pt(f, "rightKnee"), la: pt(f, "leftAnkle"), ra: pt(f, "rightAnkle"), ls: pt(f, "leftShoulder"), rs: pt(f, "rightShoulder") })).filter((r) => r.lh && r.rh && r.la && r.ra && r.lk && r.rk);
  if (rows.length < 15) return { ok: false, reason: "no_person", ...base, findings: [], faults: [] };
  const hipY = rows.map((r) => (r.lh!.y + r.rh!.y) / 2);
  const ankY = rows.map((r) => (r.la!.y + r.ra!.y) / 2);
  const drop = rows.map((_, i) => ankY[i] - hipY[i]);
  const standing = percentile(drop, 0.9), lowest = percentile(drop, 0.05);
  const depthPct = standing > 0 ? (1 - lowest / standing) * 100 : 0;
  if (depthPct < 12) return { ok: false, reason: "no_movement", ...base, findings: [], faults: [] };
  const bottom = rows.filter((_, i) => drop[i] <= lowest + (standing - lowest) * 0.12);
  const findings: Finding[] = [];
  const add = (f: Finding) => findings.push({ ...f, value: round1(f.value) });
  add({ id: "squatDepth", value: depthPct, unit: "pct", margin: 6, flag: depthPct < 28 ? "flag" : depthPct < 38 ? "watch" : "ok" });
  const faults: string[] = [];
  if (depthPct < 38) faults.push("squatShallow");
  if (view === "front") {
    const val: { l: number[]; r: number[] } = { l: [], r: [] };
    const shift: number[] = [], shTilt: number[] = [];
    for (const r of bottom) {
      const mx = (r.lh!.x + r.rh!.x) / 2;
      // inward deviation of each knee from the straight hip-to-ankle line, as % of that leg's thigh length (positive = toward the middle)
      const lineX = (h: P, a: P, k: P) => h.x + ((k.y - h.y) / (a.y - h.y || 1)) * (a.x - h.x);
      const thighL = dist(r.lh!, r.lk!), thighR = dist(r.rh!, r.rk!);
      const leftInward = (r.lk!.x - lineX(r.lh!, r.la!, r.lk!)) * Math.sign(mx - r.lh!.x || 1);
      const rightInward = (r.rk!.x - lineX(r.rh!, r.ra!, r.rk!)) * Math.sign(mx - r.rh!.x || 1);
      if (thighL) val.l.push((leftInward / thighL) * 100);
      if (thighR) val.r.push((rightInward / thighR) * 100);
      const aw = Math.abs(r.la!.x - r.ra!.x) || 1;
      shift.push(((mx - (r.la!.x + r.ra!.x) / 2) / aw) * 100);
      if (r.ls && r.rs) shTilt.push(Math.abs(tiltDeg(r.ls, r.rs)));
    }
    const l = mean(val.l), r = mean(val.r);
    const worst = Math.max(l, r);
    add({ id: "kneeValgus", value: worst, unit: "pct", margin: 4, flag: grade(worst, 8, 14), note: l >= r ? "left" : "right" });
    if (grade(worst, 8, 14) !== "ok") faults.push("kneeValgus");
    const sh = Math.abs(mean(shift));
    add({ id: "hipShift", value: sh, unit: "pct", margin: 8, flag: grade(sh, 15, 30), note: mean(shift) > 0 ? "right" : "left" });
    if (grade(sh, 15, 30) !== "ok") faults.push("hipShift");
    if (shTilt.length) { const t = mean(shTilt); add({ id: "squatShoulderTilt", value: t, unit: "deg", margin: 2.5, flag: grade(t, 6, 10) }); if (grade(t, 6, 10) !== "ok") faults.push("squatShoulderTilt"); }
  } else {
    const leans: number[] = [];
    for (const r of bottom) if (r.ls && r.rs) leans.push(Math.abs(leanDeg(mid(r.lh!, r.rh!), mid(r.ls, r.rs))));
    if (leans.length) { const v = mean(leans); add({ id: "squatLean", value: v, unit: "deg", margin: 4, flag: grade(v, 45, 58) }); if (grade(v, 45, 58) !== "ok") faults.push("squatLean"); }
  }
  return { ok: true, ...base, findings, faults: Array.from(new Set(faults)) };
}

/** Single-leg stance: how long the raised foot stays up, how far the pelvis drops, how much the trunk leans. Works on whichever foot is raised. */
function singleLegCore(frames: Frame[]): AnalysisResult {
  const g = gate(frames, 3);
  if (g.fail) return g.fail;
  const base = { frames: frames.length, seconds: round1(g.seconds) };
  const rows = g.seen.map((f) => ({ f, la: pt(f, "leftAnkle"), ra: pt(f, "rightAnkle"), lh: pt(f, "leftHip"), rh: pt(f, "rightHip"), ls: pt(f, "leftShoulder"), rs: pt(f, "rightShoulder") })).filter((r) => r.la && r.ra && r.lh && r.rh);
  if (rows.length < 15) return { ok: false, reason: "no_person", ...base, findings: [], faults: [] };
  const leg = mean(rows.map((r) => dist(mid(r.lh!, r.rh!), mid(r.la!, r.ra!))));
  const lift = rows.map((r) => (r.la!.y - r.ra!.y) / (leg || 1)); // positive: right foot is higher
  const up = rows.map((r, i) => Math.abs(lift[i]) >= 0.08);
  if (up.filter(Boolean).length < 5) return { ok: false, reason: "no_movement", ...base, findings: [], faults: [] };
  // the longest run of frames with one foot clearly lifted
  let best = [0, 0], runStart = -1;
  for (let i = 0; i <= up.length; i++) {
    if (i < up.length && up[i]) { if (runStart < 0) runStart = i; }
    else if (runStart >= 0) { if (i - runStart > best[1] - best[0]) best = [runStart, i]; runStart = -1; }
  }
  const run = rows.slice(best[0], best[1]);
  const hold = (run[run.length - 1].f.t - run[0].f.t) / 1000;
  const raisedRight = mean(run.map((_, i) => lift[best[0] + i])) > 0;
  const tilt = run.map((r) => tiltDeg(r.lh!, r.rh!));
  const stanceSide = raisedRight ? "left" : "right";
  const drop = Math.abs(tilt.length ? percentile(tilt, 0.9) - percentile(tilt, 0.1) : 0);
  const leans = run.filter((r) => r.ls && r.rs).map((r) => leanDeg(mid(r.lh!, r.rh!), mid(r.ls!, r.rs!)));
  const sway = leans.length ? spread(leans) : 0;
  const meanTilt = Math.abs(mean(tilt));
  const findings: Finding[] = [];
  const faults: string[] = [];
  const add = (f: Finding, fault?: string) => { findings.push({ ...f, value: round1(f.value) }); if (fault && f.flag !== "ok") faults.push(fault); };
  add({ id: "holdSeconds", value: hold, unit: "ratio", margin: 0.5, flag: hold < 5 ? "flag" : hold < 10 ? "watch" : "ok", note: stanceSide }, "holdShort");
  add({ id: "pelvicDrop", value: meanTilt, unit: "deg", margin: 2.5, flag: grade(meanTilt, 5, 8), note: stanceSide }, "pelvicDrop");
  add({ id: "stanceSway", value: sway, unit: "deg", margin: 2.5, flag: grade(sway, 6, 10), note: stanceSide }, "stanceSway");
  void drop;
  return { ok: true, ...base, findings, faults };
}

export type RomJoint = "knee" | "elbow" | "shoulderAbd" | "shoulderFlex" | "hip" | "trunk";
export type Side = "left" | "right";
/** Typical full range (degrees) used for comparison, from common goniometry teaching tables. */
export const ROM_NORM: Record<RomJoint, number> = { knee: 135, elbow: 145, shoulderAbd: 180, shoulderFlex: 180, hip: 120, trunk: 35 };
export const ROM_VIEW: Record<RomJoint, View> = { knee: "side", elbow: "side", shoulderAbd: "front", shoulderFlex: "side", hip: "side", trunk: "front" };

/** Range of motion of one joint on one side: the camera reads the angle every frame; the peak (95th percentile, so one jumpy frame cannot make it) is compared with the usual full range. */
function romCore(frames: Frame[], joint: RomJoint, side: Side): AnalysisResult {
  const g = gate(frames, 3);
  if (g.fail) return g.fail;
  const base = { frames: frames.length, seconds: round1(g.seconds) };
  const S = side === "left" ? "left" : "right";
  const n = (part: string) => `${S}${part}` as LandmarkName;
  const angles: number[] = [];
  const opposite: number[] = [];
  for (const f of g.seen) {
    const sh = pt(f, n("Shoulder")), el = pt(f, n("Elbow")), wr = pt(f, n("Wrist")), hp = pt(f, n("Hip")), kn = pt(f, n("Knee")), an = pt(f, n("Ankle"));
    if (joint === "knee" && hp && kn && an) angles.push(180 - angleAt(hp, kn, an));
    else if (joint === "elbow" && sh && el && wr) angles.push(180 - angleAt(sh, el, wr));
    else if ((joint === "shoulderAbd" || joint === "shoulderFlex") && hp && sh && el) angles.push(angleAt(hp, sh, el));
    else if (joint === "hip" && sh && hp && kn) angles.push(180 - angleAt(sh, hp, kn));
    else if (joint === "trunk") {
      const lh = pt(f, "leftHip"), rh = pt(f, "rightHip"), ls = pt(f, "leftShoulder"), rs = pt(f, "rightShoulder");
      if (lh && rh && ls && rs) { const l = leanDeg(mid(lh, rh), mid(ls, rs)); angles.push(side === "left" ? l : -l); opposite.push(side === "left" ? -l : l); }
    }
  }
  if (angles.length < 15) return { ok: false, reason: "no_person", ...base, findings: [], faults: [] };
  const peak = percentile(angles, 0.95), start = percentile(angles, 0.05);
  if (peak - start < 8) return { ok: false, reason: "no_movement", ...base, findings: [], faults: [] };
  const norm = ROM_NORM[joint];
  const pct = (Math.max(0, peak) / norm) * 100;
  const flag: Flag = pct < 75 ? "flag" : pct < 90 ? "watch" : "ok";
  const id = `rom_${joint}`;
  const findings: Finding[] = [{ id, value: round1(peak), unit: "deg", margin: 6, flag, note: `${S}|${Math.round(pct)}` }];
  findings.push({ id: "romPct", value: round1(pct), unit: "pct", margin: 5, flag, note: `${S}` });
  return { ok: true, ...base, findings, faults: flag === "ok" ? [] : [id] };
}

/**
 * Every tool reads the SMOOTHED clip, then the clip quality (jitter, framing, wrong view, frame rate) is measured on the raw clip.
 * Angle margins are never smaller than twice the measured angular noise, so a shaky clip reports a wider "±" instead of false precision.
 */
function assured(raw: Frame[], view: View | null, core: (smooth: Frame[]) => AnalysisResult): AnalysisResult {
  const smooth = smoothFrames(raw);
  const res = core(smooth);
  if (!res.ok) return res;
  const quality = assess(raw, smooth, view);
  const floor = Math.round(quality.noiseDeg * 20) / 10;
  for (const f of res.findings) if (f.unit === "deg" && f.margin < floor) f.margin = floor;
  return { ...res, quality };
}
export const analyseGait = (frames: Frame[], view: View) => assured(frames, view, (f) => gaitCore(f, view));
export const analyseSquat = (frames: Frame[], view: View) => assured(frames, view, (f) => squatCore(f, view));
export const analyseSingleLeg = (frames: Frame[]) => assured(frames, null, (f) => singleLegCore(f));
export const analyseRom = (frames: Frame[], joint: RomJoint, side: Side) => assured(frames, ROM_VIEW[joint], (f) => romCore(f, joint, side));
