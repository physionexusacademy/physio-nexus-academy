import type { V3 } from "../../components/anatomy-lens/engine.ts";

/**
 * The 3D Body Explorer: which part of the body a point of the model belongs to, so that a tap on any structure can offer the problems (condition guides) of that area.
 * The areas are the ten of the Anatomy Lens (src/lib/anatomy-lens/lens-regions.ts), each with the condition guides it already lists. A point belongs to the NEAREST
 * anchor; the anchors come from the model's own joint points (public/anatomy-lens/models/regions.json "points"), so it follows the body, not a fixed height.
 * Plain data and one pure function, tested in node (scripts/validate-anatomy-explorer.ts).
 */
export type AreaId = "jaw-head" | "neck" | "shoulder" | "chest" | "back" | "elbow" | "wrist-hand" | "hip" | "knee" | "ankle-foot";
type Pts = Record<string, V3>;
export type BodyPoints = { left: Pts; right: Pts; mid: Pts };

const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** the points that stand for each area (more than one per area where the area is long, e.g. the hand or the foot) */
export function anchorsOf(p: BodyPoints): { area: AreaId; at: V3 }[] {
  const out: { area: AreaId; at: V3 }[] = [];
  const m = p.mid;
  const head: V3 = mix(m.headtop, m.chin, 0.55);
  out.push({ area: "jaw-head", at: head }, { area: "jaw-head", at: m.headtop }, { area: "jaw-head", at: m.chin });
  out.push({ area: "neck", at: mix(m.chin, m.c7, 0.55) });
  out.push({ area: "chest", at: mix(m.t1, m.l5, 0.28) }, { area: "chest", at: mix(m.t1, m.l5, 0.42) });
  out.push({ area: "back", at: mix(m.t1, m.l5, 0.9) }, { area: "back", at: m.l5 });
  for (const side of [p.left, p.right]) {
    out.push({ area: "shoulder", at: side.shoulder }, { area: "shoulder", at: mix(side.shoulder, side.elbow, 0.3) });
    out.push({ area: "elbow", at: mix(side.shoulder, side.elbow, 0.85) }, { area: "elbow", at: side.elbow }, { area: "elbow", at: mix(side.elbow, side.wrist, 0.35) });
    out.push({ area: "wrist-hand", at: mix(side.elbow, side.wrist, 0.85) }, { area: "wrist-hand", at: side.wrist }, { area: "wrist-hand", at: side.mcp3 }, { area: "wrist-hand", at: side.fingertip });
    out.push({ area: "hip", at: side.hip }, { area: "hip", at: mix(side.hip, side.knee, 0.35) });
    out.push({ area: "knee", at: mix(side.hip, side.knee, 0.8) }, { area: "knee", at: side.knee }, { area: "knee", at: mix(side.knee, side.ankle, 0.3) });
    out.push({ area: "ankle-foot", at: mix(side.knee, side.ankle, 0.8) }, { area: "ankle-foot", at: side.ankle }, { area: "ankle-foot", at: side.heel }, { area: "ankle-foot", at: side.bigtoe });
  }
  // the pelvis between the hips belongs to the hip
  out.push({ area: "hip", at: mix(p.left.hip, p.right.hip, 0.5) });
  return out;
}

/** the area a point of the body belongs to */
export function areaOf(point: V3, p: BodyPoints, anchors = anchorsOf(p)): AreaId {
  let best: AreaId = anchors[0].area, d = Infinity;
  for (const a of anchors) { const dd = dist(point, a.at); if (dd < d) { d = dd; best = a.area; } }
  return best;
}

/**
 * Where the camera goes for an area: the centre to look at (a joint point of the model, so it needs the points) and how far away. `sided`: both sides exist (the nearer one to the
 * camera's x is used by the caller). Only the area's name and an offset are stored here.
 */
export const AREA_FOCUS: Record<AreaId, { target: (p: BodyPoints) => V3; size: number }> = {
  "jaw-head": { target: (p) => mix(p.mid.headtop, p.mid.chin, 0.5), size: 0.34 },
  neck: { target: (p) => mix(p.mid.chin, p.mid.c7, 0.5), size: 0.3 },
  shoulder: { target: (p) => mix(p.left.shoulder, p.right.shoulder, 0.5), size: 0.62 },
  chest: { target: (p) => mix(p.mid.t1, p.mid.l5, 0.35), size: 0.6 },
  back: { target: (p) => mix(p.mid.t1, p.mid.l5, 0.9), size: 0.5 },
  elbow: { target: (p) => p.left.elbow, size: 0.42 },
  "wrist-hand": { target: (p) => mix(p.left.wrist, p.left.fingertip, 0.45), size: 0.34 },
  hip: { target: (p) => mix(p.left.hip, p.right.hip, 0.5), size: 0.6 },
  knee: { target: (p) => p.left.knee, size: 0.42 },
  "ankle-foot": { target: (p) => mix(p.left.ankle, p.left.bigtoe, 0.4), size: 0.4 },
};
export const AREA_IDS = Object.keys(AREA_FOCUS) as AreaId[];
