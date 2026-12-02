import type { Side, V3 } from "./engine";

/**
 * The nerves and arteries the 3D model does not have, drawn as thin tubes along their usual course. The course is worked out from the model's own joint points (shoulder, elbow,
 * wrist, hip, knee, ankle), so it follows the bones, but it is an AVERAGE guide: the real course differs a little from person to person. They are named "(approx.)" on
 * the screen. Distances are metres; "lat" is toward the outside of the body (the person's left is +x), "dy" up, "dz" forward.
 */
export type SchematicPath = { k: string; l: string; t: "nerve" | "vessel"; pts: V3[]; r: number };
type Pts = Record<string, V3>;

const along = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function arm(side: Side, p: Pts): SchematicPath[] {
  const s = side === "left" ? 1 : -1;
  const P = (q: V3, lat = 0, dy = 0, dz = 0): V3 => [q[0] + s * lat, q[1] + dy, q[2] + dz];
  const S = p.shoulder, E = p.elbow, W = p.wrist, F = p.fingertip;
  return [
    { k: "median-nerve", l: "Median nerve (approx.)", t: "nerve", r: 0.0032, pts: [P(S, -0.03, -0.02, 0.0), P(along(S, E, 0.5), -0.028, 0, 0.012), P(E, -0.014, 0, 0.034), P(along(E, W, 0.5), -0.004, 0, 0.032), P(W, 0.0, 0, 0.03), P(along(W, F, 0.22), 0.002, 0, 0.034), P(along(W, F, 0.5), 0.004, 0, 0.03)] },
    { k: "ulnar-nerve", l: "Ulnar nerve (approx.)", t: "nerve", r: 0.003, pts: [P(S, -0.035, -0.02, -0.01), P(along(S, E, 0.5), -0.034, 0, -0.005), P(E, -0.04, 0, -0.028), P(along(E, W, 0.5), -0.022, 0, 0.004), P(W, -0.022, 0, 0.026), P(along(W, F, 0.3), -0.03, 0, 0.032)] },
    { k: "radial-nerve", l: "Radial nerve (approx.)", t: "nerve", r: 0.003, pts: [P(S, -0.02, -0.03, -0.028), P(along(S, E, 0.45), 0.012, 0, -0.034), P(along(S, E, 0.75), 0.034, 0, -0.008), P(E, 0.034, 0, 0.018), P(along(E, W, 0.4), 0.03, 0, -0.012), P(W, 0.012, 0, -0.026)] },
    { k: "brachial-artery", l: "Brachial and radial artery (approx.)", t: "vessel", r: 0.0034, pts: [P(S, -0.028, -0.02, 0.006), P(along(S, E, 0.5), -0.022, 0, 0.016), P(E, -0.008, 0, 0.036), P(along(E, W, 0.5), 0.012, 0, 0.032), P(W, 0.016, 0, 0.026)] },
  ];
}

function leg(side: Side, p: Pts): SchematicPath[] {
  const s = side === "left" ? 1 : -1;
  const P = (q: V3, lat = 0, dy = 0, dz = 0): V3 => [q[0] + s * lat, q[1] + dy, q[2] + dz];
  const H = p.hip, K = p.knee, A = p.ankle, T = p.bigtoe;
  return [
    { k: "sciatic-nerve", l: "Sciatic and tibial nerve (approx.)", t: "nerve", r: 0.0055, pts: [P(H, -0.01, -0.01, -0.062), P(along(H, K, 0.3), -0.012, 0, -0.06), P(along(H, K, 0.7), -0.01, 0, -0.058), P(K, -0.004, 0, -0.056), P(along(K, A, 0.45), -0.004, 0, -0.048), P(A, -0.03, 0.01, -0.03), P(along(A, T, 0.35), -0.03, -0.03, -0.0)] },
    { k: "common-peroneal-nerve", l: "Common peroneal nerve (approx.)", t: "nerve", r: 0.0038, pts: [P(K, 0.004, 0, -0.054), P(K, 0.044, -0.03, -0.02), P(along(K, A, 0.3), 0.044, 0, 0.012), P(along(K, A, 0.7), 0.034, 0, 0.034), P(A, 0.014, 0, 0.05), P(along(A, T, 0.5), 0.012, 0.0, 0.05)] },
    { k: "femoral-nerve", l: "Femoral nerve and saphenous branch (approx.)", t: "nerve", r: 0.0042, pts: [P(H, -0.012, 0.01, 0.036), P(along(H, K, 0.4), -0.014, 0, 0.052), P(along(H, K, 0.8), -0.03, 0, 0.044), P(K, -0.044, 0, 0.012), P(along(K, A, 0.5), -0.034, 0, 0.012), P(A, -0.034, 0, 0.01)] },
    { k: "femoral-artery", l: "Femoral and popliteal artery (approx.)", t: "vessel", r: 0.0048, pts: [P(H, -0.02, 0.01, 0.04), P(along(H, K, 0.35), -0.026, 0, 0.048), P(along(H, K, 0.75), -0.03, 0, 0.02), P(K, -0.012, 0, -0.04), P(along(K, A, 0.3), -0.006, 0, -0.03)] },
  ];
}

function plexus(side: Side, p: Pts, mid: Pts): SchematicPath[] {
  const s = side === "left" ? 1 : -1;
  const c7 = mid.c7, S = p.shoulder;
  if (!c7 || !S) return [];
  return [{ k: "brachial-plexus", l: "Brachial plexus (approx.)", t: "nerve", r: 0.0036, pts: [[c7[0] + s * 0.02, c7[1] - 0.005, c7[2] + 0.012], [c7[0] + s * 0.06, c7[1] - 0.012, c7[2] + 0.03], [S[0] - s * 0.045, S[1] + 0.012, S[2] + 0.022], [S[0] - s * 0.03, S[1] - 0.025, S[2] + 0.018]] }];
}

/** The paths to draw for a model set and side (the trunk and the head are shown on both sides). */
export function schematicFor(model: string, side: Side, left: Pts, right: Pts, mid: Pts): SchematicPath[] {
  const mine = side === "left" ? left : right;
  switch (model) {
    case "shoulder": return [...plexus(side, mine, mid), ...arm(side, mine)];
    case "elbow-forearm": case "wrist-hand": return arm(side, mine);
    case "hip-pelvis": case "knee": case "ankle-foot": return leg(side, mine);
    case "head-neck": return [...plexus("left", left, mid), ...plexus("right", right, mid)];
    default: return [];
  }
}
