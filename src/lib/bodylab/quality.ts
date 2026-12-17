/**
 * Body Lab accuracy helpers (pure maths, tested in node):
 *  - smoothFrames: removes one-frame spikes (3-frame median) and then jitter (3-tap mean) from every landmark, so tiny pose-model wobble is not counted as movement;
 *  - assess: measures how noisy the clip was, whether the whole body stayed in the picture, whether the camera view matches the chosen view, and the frame rate.
 * The noise estimate widens the margin of every angle, so a poor clip honestly reports a wider "±".
 */
import { LM, type Frame, type Landmark } from "../formcheck/types.ts";

export type QualityWarning = "framing" | "wrong_view" | "noisy" | "low_fps";
export type Quality = { jitterPx: number; noiseDeg: number; fps: number; warnings: QualityWarning[] };

const VIS = 0.5;
const median = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Smoothed copy of the frames. Landmarks that are not clearly visible are left as they were. */
export function smoothFrames(frames: Frame[]): Frame[] {
  const n = frames.length;
  if (n < 5) return frames;
  const out: Frame[] = frames.map((f) => ({ ...f, lm: f.lm.map((l) => ({ ...l })) }));
  for (let j = 0; j < 33; j++) {
    const mx: number[] = new Array(n), my: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
      const win: Landmark[] = [];
      for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) { const l = frames[k].lm[j]; if (l && l.v >= VIS) win.push(l); }
      const c = frames[i].lm[j];
      if (!c || c.v < VIS || win.length < 2) { mx[i] = c ? c.x : 0; my[i] = c ? c.y : 0; continue; }
      mx[i] = median(win.map((l) => l.x)); my[i] = median(win.map((l) => l.y));
    }
    for (let i = 0; i < n; i++) {
      const c = frames[i].lm[j];
      if (!c || c.v < VIS) continue;
      let sx = 0, sy = 0, cnt = 0;
      for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) { const l = frames[k].lm[j]; if (l && l.v >= VIS) { sx += mx[k]; sy += my[k]; cnt++; } }
      if (cnt) { out[i].lm[j].x = sx / cnt; out[i].lm[j].y = sy / cnt; }
    }
  }
  return out;
}

const KEY = ["leftShoulder", "rightShoulder", "leftHip", "rightHip", "leftKnee", "rightKnee", "leftAnkle", "rightAnkle"] as const;

/** `raw` and `smooth` are the same clip before and after smoothing. view = the camera view the person chose, or null when it does not apply. */
export function assess(raw: Frame[], smooth: Frame[], view: "front" | "side" | null): Quality {
  const res: number[] = [];
  const thighs: number[] = [];
  const ratios: number[] = [];
  let seenFrames = 0, edge = 0, ankleSeen = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = smooth[i] ?? raw[i];
    let visible = 0;
    for (const k of KEY) {
      const la = a.lm[LM[k]], lb = b.lm[LM[k]];
      if (la && lb && la.v >= VIS && lb.v >= VIS) { res.push(Math.hypot((la.x - lb.x) * a.w, (la.y - lb.y) * a.h)); visible++; }
    }
    if (visible < 6) continue;
    seenFrames++;
    const pt = (n: (typeof KEY)[number]) => { const l = a.lm[LM[n]]; return l && l.v >= VIS ? { x: l.x * a.w, y: l.y * a.h } : null; };
    const lh = pt("leftHip"), lk = pt("leftKnee"), ls = pt("leftShoulder"), rs = pt("rightShoulder"), rh = pt("rightHip");
    if (lh && lk) thighs.push(Math.hypot(lh.x - lk.x, lh.y - lk.y));
    if (ls && rs && lh && rh) { const torso = Math.hypot((ls.x + rs.x) / 2 - (lh.x + rh.x) / 2, (ls.y + rs.y) / 2 - (lh.y + rh.y) / 2); if (torso > 1) ratios.push(Math.hypot(ls.x - rs.x, ls.y - rs.y) / torso); }
    const la = a.lm[LM.leftAnkle], ra = a.lm[LM.rightAnkle];
    if (la && ra && la.v >= VIS && ra.v >= VIS) ankleSeen++;
    const near = KEY.some((k) => { const l = a.lm[LM[k]]; return l && l.v >= VIS && (l.x < 0.02 || l.x > 0.98 || l.y < 0.02 || l.y > 0.98); });
    if (near) edge++;
  }
  const jitterPx = res.length ? median(res) : 0;
  const thigh = median(thighs) || 150;
  const noiseDeg = (Math.atan((Math.SQRT2 * jitterPx) / thigh) * 180) / Math.PI;
  const secs = raw.length > 1 ? (raw[raw.length - 1].t - raw[0].t) / 1000 : 0;
  const fps = secs > 0 ? raw.length / secs : 0;
  const warnings: QualityWarning[] = [];
  if (seenFrames && (edge / seenFrames > 0.2 || ankleSeen / seenFrames < 0.7)) warnings.push("framing");
  const r = median(ratios);
  if (view && Number.isFinite(r) && ((view === "front" && r < 0.45) || (view === "side" && r > 0.75))) warnings.push("wrong_view");
  if (noiseDeg > 3) warnings.push("noisy");
  if (fps > 0 && fps < 8) warnings.push("low_fps");
  return { jitterPx: Math.round(jitterPx * 10) / 10, noiseDeg: Math.round(noiseDeg * 10) / 10, fps: Math.round(fps * 10) / 10, warnings };
}
