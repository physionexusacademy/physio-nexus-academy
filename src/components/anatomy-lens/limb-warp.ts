/**
 * Fitting the anatomy to ONE person's limb: the limb is a bending line (shoulder - elbow - wrist - fingertip, or hip - knee - ankle - toe). The standard model has such a line
 * (its joints, straight), and the person has one in the picture (their joints, bent as they hold them). Every point of the model is found by its place along the model's line and its
 * distance to the side of it, and put at the same place along the person's line and the same (scaled) distance to its side. So the anatomy bends at the elbow and the wrist the way the
 * person's arm does, each segment is as long as theirs, and the width at each joint follows their own width. Pure functions, no browser: tested in node. The same arithmetic is run on
 * the graphics card (`WARP_GLSL`) for the picture and here for the labels and for tapping a structure; keep the two in step.
 */
export type V2 = [number, number];
/** `k`: how much wider (1 = as the model) at each joint; `o`: how far to the side of the person's line (along its normal, metres) the middle of the anatomy is moved at each joint, so it lies down the middle of THEIR limb */
export type WarpSpec = { rest: V2[]; target: V2[]; k: number[]; o?: number[] };
export const WARP_MAX_NODES = 5;
/** How far from a joint (as a share of the segment) the two neighbouring segments are blended, so the bend has no crack. */
export const WARP_BLEND = 0.18;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** where `q` goes if it follows segment `i` alone, and how far along that segment it is (0 at the first joint, 1 at the second) */
function mapSeg(i: number, q: V2, s: WarpSpec): { p: V2; t: number } {
  const a = s.rest[i], b = s.rest[i + 1];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2;
  const il = 1 / Math.sqrt(l2);
  const nx = -dy * il, ny = dx * il;
  const cn = (q[0] - (a[0] + dx * t)) * nx + (q[1] - (a[1] + dy * t)) * ny;      // how far to the side of the line
  const A = s.target[i], B = s.target[i + 1];
  const Dx = B[0] - A[0], Dy = B[1] - A[1];
  const L = Math.sqrt(Dx * Dx + Dy * Dy) || 1e-9;
  const tc = clamp(t, 0, 1);
  const k = s.k[i] + (s.k[i + 1] - s.k[i]) * tc;                                   // the width at this place
  const o = s.o ? s.o[i] + (s.o[i + 1] - s.o[i]) * tc : 0;                          // the sideways shift at this place
  const side = cn * k + o;
  return { p: [A[0] + Dx * t + (-Dy / L) * side, A[1] + Dy * t + (Dx / L) * side], t };
}

/** The point `q` of the model (in the model's own flat frame: metres, y up) moved onto the person's limb. */
export function warpPoint(q: V2, s: WarpSpec): V2 {
  const n = s.rest.length - 1;
  if (n < 1) return q;
  // the nearest segment of the model's line
  let best = 0, bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const a = s.rest[i], b = s.rest[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    const d = Math.hypot(q[0] - (a[0] + dx * t), q[1] - (a[1] + dy * t));
    if (d < bestD) { bestD = d; best = i; }
  }
  const m = mapSeg(best, q, s);
  let p = m.p;
  // near a joint the neighbouring segment's answer is mixed in, half and half at the joint itself
  if (best > 0 && m.t < WARP_BLEND) {
    const w = 0.5 + 0.5 * smooth(0, WARP_BLEND, m.t);
    const o = mapSeg(best - 1, q, s).p;
    p = [o[0] + (p[0] - o[0]) * w, o[1] + (p[1] - o[1]) * w];
  }
  if (best < n - 1 && m.t > 1 - WARP_BLEND) {
    const w = 0.5 + 0.5 * smooth(0, WARP_BLEND, 1 - m.t);
    const o = mapSeg(best + 1, q, s).p;
    p = [o[0] + (p[0] - o[0]) * w, o[1] + (p[1] - o[1]) * w];
  }
  return p;
}

/** The same arithmetic for the graphics card (inserted into the vertex shader of every anatomy material). */
export const WARP_GLSL_DECL = /* glsl */ `
uniform float uWarpOn;
uniform int uWarpN;
uniform vec2 uWarpR[${WARP_MAX_NODES}];
uniform vec2 uWarpT[${WARP_MAX_NODES}];
uniform float uWarpK[${WARP_MAX_NODES}];
uniform float uWarpO[${WARP_MAX_NODES}];
uniform mat4 uToPivot;
uniform mat4 uFromPivot;
vec2 warpSeg(int i, vec2 q, out float t) {
  vec2 a = uWarpR[i]; vec2 b = uWarpR[i + 1];
  vec2 d = b - a; float l2 = dot(d, d);
  t = dot(q - a, d) / l2;
  vec2 n = vec2(-d.y, d.x) * inversesqrt(l2);
  float cn = dot(q - (a + d * t), n);
  vec2 A = uWarpT[i]; vec2 D = uWarpT[i + 1] - A;
  float L = max(length(D), 1e-9);
  float tc = clamp(t, 0.0, 1.0);
  float k = mix(uWarpK[i], uWarpK[i + 1], tc);
  float o = mix(uWarpO[i], uWarpO[i + 1], tc);
  return A + D * t + vec2(-D.y, D.x) / L * (cn * k + o);
}
vec2 warpPoint(vec2 q) {
  int n = uWarpN - 1;
  int best = 0; float bestD = 1e9;
  for (int i = 0; i < ${WARP_MAX_NODES - 1}; i++) {
    if (i < n) {
      vec2 a = uWarpR[i]; vec2 d = uWarpR[i + 1] - a;
      float t = clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0);
      float dist = length(q - (a + d * t));
      if (dist < bestD) { bestD = dist; best = i; }
    }
  }
  float t0;
  vec2 p = warpSeg(best, q, t0);
  if (best > 0 && t0 < ${WARP_BLEND.toFixed(3)}) {
    float t1; vec2 o = warpSeg(best - 1, q, t1);
    p = mix(o, p, 0.5 + 0.5 * smoothstep(0.0, ${WARP_BLEND.toFixed(3)}, t0));
  }
  if (best < n - 1 && t0 > ${(1 - WARP_BLEND).toFixed(3)}) {
    float t2; vec2 o = warpSeg(best + 1, q, t2);
    p = mix(o, p, 0.5 + 0.5 * smoothstep(0.0, ${WARP_BLEND.toFixed(3)}, 1.0 - t0));
  }
  return p;
}
`;
export const WARP_GLSL_BODY = /* glsl */ `
if (uWarpOn > 0.5) {
  vec4 pv = uToPivot * vec4(transformed, 1.0);
  pv.xy = warpPoint(pv.xy);
  transformed = (uFromPivot * pv).xyz;
}
`;
