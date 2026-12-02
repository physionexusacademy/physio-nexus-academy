import { LENS_BY_ID } from "../../lib/anatomy-lens/lens-regions.ts";
import type { Pixel, Side } from "./engine.ts";
import { tapsFromLandmarks } from "./pose-fit.ts";

/**
 * Which part of the body is in the camera picture, and where its two anchor points are. Pure functions (no browser), so they are tested in node. The pose model (33 body points)
 * says which joints are seen; the hand model (21 points) says where a hand is. Every part whose two joints are both seen is a candidate, the most prominent (the longest on the
 * picture) first, so the Anatomy Lens can choose the part by itself and line the anatomy up with it.
 */
export type Cand = { regionId: string; side: Side; taps: [Pixel, Pixel]; score: number; front: boolean };
type P = { x: number; y: number; v: number };

/** the wrist, and the tip of the middle finger, of one hand (21 points); null when the hand is too small or leaves the picture */
export function tapsFromHand(hand: { x: number; y: number }[] | undefined, W: number, H: number): [Pixel, Pixel] | null {
  if (!hand || hand.length < 21) return null;
  const w = hand[0], tip = hand[12];
  if ([w, tip].some((p) => !p || p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02)) return null;
  const a = { x: w.x * W, y: w.y * H }, b = { x: tip.x * W, y: tip.y * H };
  return Math.hypot(a.x - b.x, a.y - b.y) < Math.min(W, H) * 0.06 ? null : [a, b];
}

/** The hand model calls a hand "Left" as seen in a mirror: for an ordinary (not mirrored) camera picture it is the person's right hand. */
export function handCandidate(hand: { x: number; y: number }[] | undefined, label: string | undefined, W: number, H: number): Cand | null {
  const taps = tapsFromHand(hand, W, H);
  if (!taps) return null;
  const len = Math.hypot(taps[0].x - taps[1].x, taps[0].y - taps[1].y) / Math.min(W, H);
  return { regionId: "wrist-hand", side: label === "Left" ? "right" : "left", taps, score: len * 1.5 + 0.1, front: true };
}

const SIDED: string[] = ["shoulder", "elbow", "hip", "knee", "ankle-foot"];

/** The head from the face points of the pose model: the top of the head and the chin are placed along the line from the eyes to the mouth, by the usual proportions of a head. */
export function headCandidate(lm: P[], W: number, H: number): Cand | null {
  const ids = [2, 5, 9, 10];
  if (ids.some((i) => !lm[i] || lm[i].v < 0.5 || lm[i].x < 0 || lm[i].x > 1 || lm[i].y < 0 || lm[i].y > 1)) return null;
  const ex = ((lm[2].x + lm[5].x) / 2) * W, ey = ((lm[2].y + lm[5].y) / 2) * H;
  const mx = ((lm[9].x + lm[10].x) / 2) * W, my = ((lm[9].y + lm[10].y) / 2) * H;
  const d = Math.hypot(mx - ex, my - ey);
  if (d < Math.min(W, H) * 0.03) return null;
  const ux = (mx - ex) / d, uy = (my - ey) / d;
  const top = { x: ex - ux * d * 1.8, y: ey - uy * d * 1.8 }, chin = { x: ex + ux * d * 1.8, y: ey + uy * d * 1.8 };
  return { regionId: "jaw-head", side: "left", taps: [top, chin], score: (d * 3.6) / Math.min(W, H) * 0.9, front: true };
}

export function poseCandidates(lm: P[] | null | undefined, W: number, H: number): Cand[] {
  if (!lm || lm.length < 29) return [];
  const m = Math.min(W, H);
  const faceSeen = [0, 2, 5, 7, 8].some((i) => lm[i] && lm[i].v >= 0.5);
  const out: Cand[] = [];
  const add = (regionId: string, side: Side, bonus = 1) => {
    const r = LENS_BY_ID[regionId];
    if (!r?.pose) return;
    const taps = tapsFromLandmarks(lm, r.pose, r.sided, side, W, H);
    if (!taps) return;
    out.push({ regionId, side, taps, score: (Math.hypot(taps[0].x - taps[1].x, taps[0].y - taps[1].y) / m) * bonus, front: faceSeen });
  };
  add(faceSeen ? "chest" : "back", "left", 1.25);
  const head = headCandidate(lm, W, H);
  if (head) out.push(head);
  for (const id of SIDED) { add(id, "left"); add(id, "right"); }
  return out.sort((a, b) => b.score - a.score);
}

/** The candidates of one picture, best first: a hand (when its model sees one) and the parts of the body the pose model sees. At most one entry per part and side. */
export function allCandidates(pose: Cand[], hand: Cand | null): Cand[] {
  return (hand ? [hand, ...pose] : pose).sort((a, b) => b.score - a.score);
}
