import type { Landmark } from "./types.ts";
import { LM } from "./types.ts";

/**
 * The 3D mirror's input: the pose points of one camera picture turned into what a skeleton needs to copy the person, as plain numbers. Pure functions, no browser, tested in node.
 *
 * Skeleton space (the same as the posture scan's skeleton): y up, the skeleton faces +z (toward the viewer), the person's LEFT is +x. The camera sees a person who faces it with their
 * left on the right of the picture, so picture x maps to +x, picture y (down) to -y and picture depth (smaller is nearer the camera) to +z.
 *
 * Only DIRECTIONS of limbs are used (an upper arm points here, a shin points there), never their lengths, so the standard skeleton keeps its own proportions and a person closer to
 * or further from the phone is drawn the same size. A limb whose two end points are not seen well is left out (null) and the skeleton leaves it hanging. The depth that a single
 * camera reports is noisy, so it is weighted down, smoothed and given a dead band: an arm raised in front reads, a still arm does not shake.
 */
export type V3 = [number, number, number];
export type Seg = "armL" | "foreArmL" | "armR" | "foreArmR" | "thighL" | "shinL" | "thighR" | "shinR";

export type LiveBody = {
  /** unit direction of each limb segment, from its upper joint to its lower joint */
  seg: Partial<Record<Seg, V3>>;
  /** the trunk's lean forward (+) or back, degrees */
  trunkLean: number;
  /** the shoulders to the person's left (+) of the hips, share of the shoulder width, percent */
  trunkShift: number;
  /** the person's left shoulder / hip / ear higher (+), degrees */
  shoulderTilt: number;
  hipTilt: number;
  headTilt: number;
};

const DEPTH_WEIGHT = 0.55; // the depth of a single camera is the least reliable of the three directions
const MIN_VISIBILITY = 0.5;
const deg = (r: number) => (r * 180) / Math.PI;

const SEGMENTS: [Seg, number, number][] = [
  ["armL", LM.leftShoulder, LM.leftElbow], ["foreArmL", LM.leftElbow, LM.leftWrist],
  ["armR", LM.rightShoulder, LM.rightElbow], ["foreArmR", LM.rightElbow, LM.rightWrist],
  ["thighL", LM.leftHip, LM.leftKnee], ["shinL", LM.leftKnee, LM.leftAnkle],
  ["thighR", LM.rightHip, LM.rightKnee], ["shinR", LM.rightKnee, LM.rightAnkle],
];

const seen = (p: Landmark | undefined, min: number) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.v >= min;

/** A picture point in skeleton axes, in units of the picture's width (so the aspect ratio does not bend any angle). */
function toSkeleton(p: Landmark, aspect: number): V3 {
  return [p.x, -p.y / Math.max(0.2, aspect), -(p.z ?? 0) * DEPTH_WEIGHT];
}

function unit(a: V3, b: V3): V3 | null {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const n = Math.hypot(d[0], d[1], d[2]);
  return n < 1e-4 ? null : [d[0] / n, d[1] / n, d[2] / n];
}

/**
 * `aspect` is the picture's width divided by its height. Returns null when the trunk (both shoulders and both hips) is not seen: there is nothing to mirror.
 */
export function bodyFromLandmarks(lm: Landmark[] | null, aspect: number, minVisibility = MIN_VISIBILITY): LiveBody | null {
  if (!lm || lm.length < 29) return null;
  const need = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip];
  if (!need.every((i) => seen(lm[i], minVisibility))) return null;
  const P = (i: number) => toSkeleton(lm[i], aspect);
  const lS = P(LM.leftShoulder), rS = P(LM.rightShoulder), lH = P(LM.leftHip), rH = P(LM.rightHip);
  const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const sMid = mid(lS, rS), hMid = mid(lH, rH);

  const seg: LiveBody["seg"] = {};
  for (const [name, a, b] of SEGMENTS) {
    if (!seen(lm[a], minVisibility) || !seen(lm[b], minVisibility)) continue;
    const d = unit(P(a), P(b));
    if (d) seg[name] = d;
  }

  const shoulderWidth = Math.max(1e-3, Math.hypot(lS[0] - rS[0], lS[2] - rS[2]));
  const trunkLen = Math.max(1e-3, Math.hypot(sMid[0] - hMid[0], sMid[1] - hMid[1]));
  const tilt = (l: V3, r: V3) => deg(Math.atan2(l[1] - r[1], Math.max(1e-3, l[0] - r[0])));
  // the person's left is +x only while they face the camera; a side-on or turned person makes the width small, and a tilt read from it would be noise
  const faces = Math.abs(lS[0] - rS[0]) > 0.5 * trunkLen * 0.6;
  let headTilt = 0;
  if (seen(lm[LM.leftEar], minVisibility) && seen(lm[LM.rightEar], minVisibility)) {
    const le = P(LM.leftEar), re = P(LM.rightEar);
    if (Math.abs(le[0] - re[0]) > 0.02) headTilt = deg(Math.atan2(le[1] - re[1], le[0] - re[0]));
  }
  const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
  return {
    seg,
    trunkLean: clamp(deg(Math.atan2(sMid[2] - hMid[2], trunkLen)), 55),
    trunkShift: faces ? clamp(((sMid[0] - hMid[0]) / shoulderWidth) * 100, 35) : 0,
    shoulderTilt: faces ? clamp(tilt(lS, rS), 25) : 0,
    hipTilt: faces ? clamp(tilt(lH, rH), 25) : 0,
    headTilt: faces ? clamp(headTilt, 35) : 0,
  };
}

/**
 * Smooths the body from picture to picture (an exponential average) and holds small moves still (a dead band on the depth-driven lean), so the skeleton moves like a person and
 * does not shake. `k` is how much of the new picture is taken (1 = no smoothing). A limb that was lost keeps its last direction for `holdFrames` pictures, then lets go.
 */
export class BodySmoother {
  private last: LiveBody | null = null;
  private lost: Partial<Record<Seg, number>> = {};
  private readonly k: number;
  private readonly holdFrames: number;
  constructor(k = 0.45, holdFrames = 6) { this.k = k; this.holdFrames = holdFrames; }

  push(next: LiveBody | null): LiveBody | null {
    if (!next) { this.last = null; this.lost = {}; return null; }
    const prev = this.last;
    if (!prev) { this.last = { ...next, seg: { ...next.seg } }; return this.last; }
    const k = this.k;
    const mix = (a: number, b: number) => a + (b - a) * k;
    const seg: LiveBody["seg"] = {};
    for (const [name] of SEGMENTS) {
      const n = next.seg[name], p = prev.seg[name];
      if (n && p) {
        const v: V3 = [mix(p[0], n[0]), mix(p[1], n[1]), mix(p[2], n[2])];
        const len = Math.hypot(v[0], v[1], v[2]) || 1;
        seg[name] = [v[0] / len, v[1] / len, v[2] / len];
        this.lost[name] = 0;
      } else if (n) { seg[name] = n; this.lost[name] = 0; }
      else if (p && (this.lost[name] = (this.lost[name] ?? 0) + 1) <= this.holdFrames) seg[name] = p;
    }
    // the lean comes from depth: ignore the last few degrees of it
    const dead = (v: number) => (Math.abs(v) < 3 ? 0 : v - Math.sign(v) * 3);
    this.last = {
      seg,
      trunkLean: mix(prev.trunkLean, dead(next.trunkLean)),
      trunkShift: mix(prev.trunkShift, next.trunkShift),
      shoulderTilt: mix(prev.shoulderTilt, next.shoulderTilt),
      hipTilt: mix(prev.hipTilt, next.hipTilt),
      headTilt: mix(prev.headTilt, next.headTilt),
    };
    return this.last;
  }
}

/** The part of the skeleton an exercise cue is about, so the mirror can colour it. Every cue metric of every exercise is listed in the checks. */
export type MirrorRegion = "neck" | "shoulders" | "trunk" | "pelvis" | "leftKnee" | "rightKnee";
export function regionsForMetric(metric: string): MirrorRegion[] {
  if (/^(knee|leg_knee|foot)/.test(metric)) return ["leftKnee", "rightKnee"];
  if (/^(shoulder|arm|elbow|scap)/.test(metric)) return ["shoulders"];
  if (/^(pelvis|hip|leg_hip)/.test(metric)) return ["pelvis"];
  if (/^(head|nod|neck|ear|cva|yaw|nose)/.test(metric)) return ["neck"];
  if (/^(trunk|back|lumbar|chest)/.test(metric)) return ["trunk"];
  return [];
}
