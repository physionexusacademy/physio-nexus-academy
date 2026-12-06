import { LENS_BY_ID } from "../../lib/anatomy-lens/lens-regions.ts";
import type { Pixel, Side } from "./engine.ts";

/**
 * Which part of the body is in the camera picture, which way it faces, and where its anchor points are. Pure functions (no browser), so they are tested in node.
 *
 * The pose model (33 body points) says which joints are seen and, from where the two shoulders lie, whether the person faces the camera, has their back to it or stands side-on.
 * The hand model (21 points) says where a hand is and, from the order of the knuckles, whether the palm or the back of the hand faces the camera. Every part whose joints are
 * seen is a candidate, the most prominent (the longest on the picture) first, so the Anatomy Lens can choose the part and the side of it by itself and line the anatomy up with
 * as many matching points as the part has.
 */
export type ViewName = "front" | "back" | "left" | "right";
/** one point of the model (a name from the model's point list, "left.hip" or "mid.chin", or a side-less name that follows the chosen side) and where it is on the picture */
export type Pair = { point: string; px: Pixel; w?: number };
/** how wide the body part is, so the anatomy can be made as wide: `joints` are pairs of model points and their distance across the part's line in the picture (px); `envelope` is the person's silhouette width (px) */
export type Across = { axis: [string, string]; joints?: { a: string; b: string; img: number }[]; envelope?: number };
/** a limb as a bending line of joints (shoulder, elbow, wrist, fingertip - or hip, knee, ankle, toe): the model's own joint of that name and where it is in the picture; `widths` are the person's widths (px) at each joint, from the silhouette */
export type ChainNode = { point: string; px: Pixel };
export type Chain = { nodes: ChainNode[]; widths?: (number | undefined)[]; centers?: (Pixel | undefined)[]; guessed?: boolean };
export type Cand = { regionId: string; side: Side; view: ViewName; pairs: Pair[]; taps: [Pixel, Pixel]; score: number; across?: Across; chain?: Chain; handCross?: number; conf: number };
type P = { x: number; y: number; v: number };

const SEEN = 0.5;
const inside = (p: P | undefined, margin = 0.05): p is P => !!p && p.v >= SEEN && p.x >= -margin && p.x <= 1 + margin && p.y >= -margin && p.y <= 1 + margin;
const px = (p: P, W: number, H: number): Pixel => ({ x: p.x * W, y: p.y * H });
const dist = (a: Pixel, b: Pixel) => Math.hypot(a.x - b.x, a.y - b.y);
const first2 = (pairs: Pair[]): [Pixel, Pixel] => [pairs[0].px, pairs[pairs.length > 1 ? 1 : 0].px];

/** The distance between two picture points measured across the line from `l0` to `l1` (px). */
export function acrossDistance(l0: Pixel, l1: Pixel, p: Pixel, q: Pixel): number {
  const L = dist(l0, l1);
  if (L < 1e-6) return 0;
  return Math.abs(((q.x - p.x) * -(l1.y - l0.y) + (q.y - p.y) * (l1.x - l0.x)) / L);
}

/**
 * The width of the person at the middle of a limb segment from a silhouette mask (the pose model's own segmentation, 1 inside the person): at three places along the segment,
 * walk from the line out to both sides until the mask ends. The middle value of the three, in mask pixels; null when the line is not inside the person.
 */
export function limbWidth(mask: ArrayLike<number>, mw: number, mh: number, a: Pixel, b: Pixel): number | null {
  return limbProfile(mask, mw, mh, a, b)?.width ?? null;
}

/** the width of the limb at the middle of a segment, and where the middle of the silhouette is there (mask pixels): the line between two joints runs through the bones, not always down the middle of the flesh */
export function limbProfile(mask: ArrayLike<number>, mw: number, mh: number, a: Pixel, b: Pixel): { width: number; center: Pixel } | null {
  const L = dist(a, b);
  if (L < 8) return null;
  const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const at = (x: number, y: number) => { const ix = Math.round(x), iy = Math.round(y); return ix < 0 || iy < 0 || ix >= mw || iy >= mh ? -1 : mask[iy * mw + ix]; };   // -1: outside the picture
  const out: { w: number; c: Pixel }[] = [];
  for (const t of [0.4, 0.5, 0.6]) {
    const cx = a.x + (b.x - a.x) * t, cy = a.y + (b.y - a.y) * t;
    if (at(cx, cy) < 0.5) continue;
    const reach = L * 0.9;
    let up = 0, down = 0;
    while (up < reach && at(cx + nx * (up + 1), cy + ny * (up + 1)) >= 0.5) up++;
    while (down < reach && at(cx - nx * (down + 1), cy - ny * (down + 1)) >= 0.5) down++;
    const clipped = at(cx + nx * (up + 1), cy + ny * (up + 1)) < 0 || at(cx - nx * (down + 1), cy - ny * (down + 1)) < 0;   // the person runs out of the picture: not a width
    if (up < reach && down < reach && !clipped) out.push({ w: up + down + 1, c: { x: cx + nx * ((up - down) / 2), y: cy + ny * ((up - down) / 2) } });   // a width that runs on to the reach is the body behind the limb, not the limb
  }
  if (!out.length) return null;
  out.sort((p, q) => p.w - q.w);
  const m = out[Math.floor(out.length / 2)];
  return { width: m.w, center: m.c };
}

/** The 21 hand points -> where the palm and the fingers are. `hand` is in normalised picture coordinates. */
const HAND_PAIRS: [number, string, number][] = [[0, "wrist", 1], [5, "mcp2", 1], [9, "mcp3", 1], [17, "mcp5", 1], [4, "thumbtip", 0.4], [8, "indextip", 0.4], [12, "fingertip", 0.5], [16, "ringtip", 0.4], [20, "pinkytip", 0.4]];

/**
 * The turn of a hand to the camera: the knuckle of the index finger and the knuckle of the little finger, seen from the wrist, are on one side or the other depending on which
 * hand it is and which face of it the camera sees. For a right hand with the palm to the camera (fingers up) the index knuckle is to the right of the little one; for a left
 * hand it is to the left; the back of the hand reverses it. (A right palm and a left back look alike in outline: the hand model's own left/right answer, which looks at the skin, decides between them; the "turn over" button corrects it.)
 */
export function palmToCamera(hand: { x: number; y: number }[], side: Side, W: number, H: number): boolean {
  const w = hand[0], i = hand[5], l = hand[17];
  const cross = ((i.x - w.x) * W) * ((l.y - w.y) * H) - ((i.y - w.y) * H) * ((l.x - w.x) * W);   // y points down in a picture
  return side === "right" ? cross < 0 : cross > 0;
}

/** The hand model's own left/right answer is used as it is (checked on a photo of a left hand with the palm to the camera, and on its mirror image, which the model calls the other hand). */
export function handCandidate(hand: { x: number; y: number }[] | undefined, label: string | undefined, W: number, H: number, handScore = 0.85): Cand | null {
  if (!hand || hand.length < 21) return null;
  const w = hand[0], tip = hand[12];
  if (hand.some((p) => !p || p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02)) return null;
  const a = { x: w.x * W, y: w.y * H }, b = { x: tip.x * W, y: tip.y * H };
  const len = dist(a, b);
  if (len < Math.min(W, H) * 0.06) return null;
  const side: Side = label === "Left" ? "left" : "right";
  const pairs = HAND_PAIRS.map(([i, point, wt]) => ({ point, px: { x: hand[i].x * W, y: hand[i].y * H }, w: wt }));
  const P = (i: number): Pixel => ({ x: hand[i].x * W, y: hand[i].y * H });
  const across: Across = { axis: ["wrist", "mcp3"], joints: [{ a: "mcp2", b: "mcp5", img: acrossDistance(P(0), P(9), P(5), P(17)) }] };   // the width of the palm across the knuckles
  const handCross = ((hand[5].x - hand[0].x) * W) * ((hand[17].y - hand[0].y) * H) - ((hand[5].y - hand[0].y) * H) * ((hand[17].x - hand[0].x) * W);
  return { regionId: "wrist-hand", side, view: palmToCamera(hand, side, W, H) ? "front" : "back", pairs, taps: [a, b], score: (len / Math.min(W, H)) * 1.5 + 0.1, across, handCross, conf: Math.max(0, Math.min(1, handScore)), chain: { nodes: [{ point: "wrist", px: a }, { point: "fingertip", px: b }] } };
}

/** the wrist, and the tip of the middle finger, of one hand (kept for the checks); null when the hand is too small or leaves the picture */
export function tapsFromHand(hand: { x: number; y: number }[] | undefined, W: number, H: number): [Pixel, Pixel] | null {
  return handCandidate(hand, "Right", W, H)?.taps ?? null;
}

/**
 * Which way the person faces the camera, from the two shoulders (the person's left shoulder is on the right of the picture when they face the camera) and the face:
 *  - the face is seen: front (if the left/right order of the shoulders says otherwise, the model has the two sides swapped: `swap`);
 *  - the shoulders are well apart: front or back by their order;
 *  - the shoulders are close (the person stands side-on): the way the nose (or the toes) point says which side the camera sees.
 */
export function bodyView(lm: P[], W: number, H: number): { view: ViewName; swap: boolean } | null {
  const face = [0, 2, 5].filter((i) => lm[i] && lm[i].v >= 0.6).length >= 2;
  const ls = lm[11], rs = lm[12];
  const shoulders = inside(ls, 0.3) && inside(rs, 0.3);
  const hips = inside(lm[23], 0.3) && inside(lm[24], 0.3);
  // everything is measured against the person's own trunk (from the hips up to the shoulders), not against the picture's up and down, so a person who lies down (on their back, face
  // down, on a side) or leans is read the same way as one who stands: "across" is the direction that is to the person's left when they face the camera
  let perp = { x: 1, y: 0 }, scale = 0, sep = 0;
  if (shoulders) {
    const sx = (ls.x - rs.x) * W, sy = (ls.y - rs.y) * H;
    scale = Math.hypot(sx, sy);
    if (hips) {
      const ux = ((ls.x + rs.x) / 2 - (lm[23].x + lm[24].x) / 2) * W, uy = ((ls.y + rs.y) / 2 - (lm[23].y + lm[24].y) / 2) * H;
      const len = Math.hypot(ux, uy) || 1;
      perp = { x: -uy / len, y: ux / len };                 // upright (up is (0, -1)) this is (1, 0): the right of the picture
      scale = len;
    }
    sep = sx * perp.x + sy * perp.y;
  }
  const wide = shoulders && Math.abs(sep) > 0.28 * Math.max(scale, 1);
  if (face && (!shoulders || wide)) return { view: "front", swap: shoulders && sep < 0 };
  if (wide) return { view: sep > 0 ? "front" : "back", swap: false };
  // side-on: where does the person look? (across toward the right of their picture frame = we see their right side)
  const along = (a: P, b: P) => ((a.x - b.x) * W) * perp.x + ((a.y - b.y) * H) * perp.y;
  if (shoulders && inside(lm[0])) {
    const m = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2, v: 1 };
    const d = along(lm[0], m);
    if (Math.abs(d) > 0.05 * Math.max(scale, W * 0.15)) return { view: d < 0 ? "left" : "right", swap: false };
  }
  for (const [heel, toe] of [[29, 31], [30, 32]]) if (inside(lm[heel]) && inside(lm[toe]) && Math.abs(along(lm[toe], lm[heel])) > 0.02 * W) return { view: along(lm[toe], lm[heel]) < 0 ? "left" : "right", swap: false };
  return shoulders || hips || face ? { view: "front", swap: false } : null;
}

const ARM_JOINTS: [number, string][] = [[11, "shoulder"], [13, "elbow"], [15, "wrist"]];
const LEG_JOINTS: [number, string][] = [[23, "hip"], [25, "knee"], [27, "ankle"], [31, "bigtoe"]];

/** the longest run of neighbouring joints that are seen (at least two): the limb as the camera sees it */
function chainFrom(lm: P[], joints: [number, string][], side: Side, W: number, H: number): Chain | null {
  const pts = joints.map(([i, point]) => { const p = lm[i + (side === "right" ? 1 : 0)]; return inside(p) ? { point, px: px(p, W, H) } : null; });
  let best: [number, number] = [0, 0], start = -1;
  for (let i = 0; i <= pts.length; i++) {
    if (i < pts.length && pts[i]) { if (start < 0) start = i; }
    else { if (start >= 0 && i - start > best[1] - best[0]) best = [start, i]; start = -1; }
  }
  const run = pts.slice(best[0], best[1]).filter((p): p is ChainNode => !!p);
  return run.length >= 2 ? { nodes: run } : null;
}

/** palm to the camera? (the same rule as `palmToCamera`, from the stored knuckle cross product) */
const palmFacing = (side: Side, cross: number) => (side === "right" ? cross < 0 : cross > 0);

type Spec = { idx: number; point: string; w?: number; optional?: boolean };
/** what each part is lined up with: the pose point and the model point it matches (a side-less name follows the side of the limb; the right limb's pose points are the left ones + 1) */
const LIMB: Record<string, Spec[]> = {
  shoulder: [{ idx: 11, point: "shoulder" }, { idx: 13, point: "elbow" }],
  elbow: [{ idx: 13, point: "elbow" }, { idx: 15, point: "wrist" }],
  hip: [{ idx: 23, point: "hip" }, { idx: 25, point: "knee" }],
  knee: [{ idx: 25, point: "knee" }, { idx: 27, point: "ankle" }],
  "ankle-foot": [{ idx: 27, point: "ankle" }, { idx: 31, point: "bigtoe" }, { idx: 29, point: "heel", optional: true, w: 0.8 }],
};

function limbPairs(lm: P[], spec: Spec[], side: Side, W: number, H: number): Pair[] | null {
  const out: Pair[] = [];
  for (const s of spec) {
    const p = lm[s.idx + (side === "right" ? 1 : 0)];
    if (inside(p)) out.push({ point: s.point, px: px(p, W, H), w: s.w });
    else if (!s.optional) return null;
  }
  return out;
}

/** the head from the face points: the top of the head and the chin are placed along the line from the eyes to the mouth, by the usual proportions of a head */
export function headCandidate(lm: P[], W: number, H: number): Cand | null {
  if ([2, 5, 9, 10].some((i) => !inside(lm[i], 0))) return null;
  const e = { x: ((lm[2].x + lm[5].x) / 2) * W, y: ((lm[2].y + lm[5].y) / 2) * H };
  const m = { x: ((lm[9].x + lm[10].x) / 2) * W, y: ((lm[9].y + lm[10].y) / 2) * H };
  const d = dist(e, m);
  if (d < Math.min(W, H) * 0.03) return null;
  const ux = (m.x - e.x) / d, uy = (m.y - e.y) / d;
  const top = { x: e.x - ux * d * 1.8, y: e.y - uy * d * 1.8 }, chin = { x: e.x + ux * d * 1.8, y: e.y + uy * d * 1.8 };
  return { regionId: "jaw-head", side: "left", view: "front", pairs: [{ point: "mid.headtop", px: top }, { point: "mid.chin", px: chin }], taps: [top, chin], score: (d * 3.6) / Math.min(W, H) * 0.9, conf: (lm[2].v + lm[5].v + lm[9].v + lm[10].v) / 4 };
}

/** a real trunk is neither a sliver nor a square: the width of the shoulders (and hips) against the length from shoulders to hips; side-on the shoulders lie close together, so only the length is judged */
function trunkIsHuman(lm: P[], W: number, H: number): boolean {
  const sm = { x: (lm[11].x + lm[12].x) / 2 * W, y: (lm[11].y + lm[12].y) / 2 * H }, hm = { x: (lm[23].x + lm[24].x) / 2 * W, y: (lm[23].y + lm[24].y) / 2 * H };
  const len = dist(sm, hm);
  if (len < Math.min(W, H) * 0.06) return false;
  const sw = dist(px(lm[11], W, H), px(lm[12], W, H)), hw = dist(px(lm[23], W, H), px(lm[24], W, H));
  return sw / len <= 1.6 && hw / len <= 1.6;   // a very wide and short "trunk" is something else (a hand, a pillow, a bag)
}

export function poseCandidates(lm: P[] | null | undefined, W: number, H: number): Cand[] {
  if (!lm || lm.length < 29) return [];
  const facing = bodyView(lm, W, H);
  const view: ViewName = facing?.view ?? "front";
  const swap = facing?.swap ?? false;
  const m = Math.min(W, H);
  const out: Cand[] = [];
  const vis = (ids: number[]) => ids.reduce((a, i) => a + (lm[i]?.v ?? 0), 0) / ids.length;   // how well the pose model sees the points a part uses (0..1)
  const push = (regionId: string, side: Side, pairs: Pair[] | null, bonus = 1, length?: number, conf = 0.8) => {
    if (!pairs || pairs.length < 2) return;
    const [a, b] = first2(pairs);
    out.push({ regionId, side, view, pairs, taps: [a, b], score: ((length ?? dist(a, b)) / m) * bonus, conf });
  };
  // the trunk: both shoulders and both hips (a side-on trunk is the spine's own view)
  if ([11, 12, 23, 24].every((i) => inside(lm[i])) && trunkIsHuman(lm, W, H)) {
    const [iL, iR, hL, hR] = swap ? [12, 11, 24, 23] : [11, 12, 23, 24];   // a model that has the two sides swapped: its "left" is the person's right
    const pairs: Pair[] = [{ point: "left.shoulder", px: px(lm[iL], W, H) }, { point: "right.shoulder", px: px(lm[iR], W, H) }, { point: "left.hip", px: px(lm[hL], W, H) }, { point: "right.hip", px: px(lm[hR], W, H) }];
    if (view === "left" || view === "right") {
      // side-on the two shoulders lie almost on one another: the picture only gives the length of the trunk (the shoulder middle to the hip middle)
      const sm = { x: (pairs[0].px.x + pairs[1].px.x) / 2, y: (pairs[0].px.y + pairs[1].px.y) / 2 }, hm = { x: (pairs[2].px.x + pairs[3].px.x) / 2, y: (pairs[2].px.y + pairs[3].px.y) / 2 };
      push("back", "left", [{ point: "mid.c7", px: sm }, { point: "mid.l5", px: hm }], 1.25, undefined, vis([11, 12, 23, 24]));
    } else {
      const sm = { x: (pairs[0].px.x + pairs[1].px.x) / 2, y: (pairs[0].px.y + pairs[1].px.y) / 2 }, hm = { x: (pairs[2].px.x + pairs[3].px.x) / 2, y: (pairs[2].px.y + pairs[3].px.y) / 2 };
      push(view === "back" ? "back" : "chest", "left", pairs, 1.25, dist(sm, hm), vis([11, 12, 23, 24]));   // the trunk is as prominent as it is long
      out[out.length - 1].across = { axis: ["mid.l5", "mid.c7"], joints: [{ a: "left.shoulder", b: "right.shoulder", img: acrossDistance(hm, sm, pairs[0].px, pairs[1].px) }, { a: "left.hip", b: "right.hip", img: acrossDistance(hm, sm, pairs[2].px, pairs[3].px) }] };
    }
  }
  // the limbs: a side-on person shows the side nearest the camera only
  for (const id of Object.keys(LIMB)) {
    for (const side of ["left", "right"] as Side[]) {
      if (view === "left" && side === "right") continue;
      if (view === "right" && side === "left") continue;
      const lp = limbPairs(lm, LIMB[id], side, W, H);
      push(id, swap ? (side === "left" ? "right" : "left") : side, lp, 1, undefined, vis(LIMB[id].filter((sp) => !sp.optional).map((sp) => sp.idx + (side === "right" ? 1 : 0))));
      if (lp && id !== "ankle-foot") out[out.length - 1].across = { axis: [lp[0].point, lp[1].point] };   // the width comes from the silhouette (the segmentation mask)
      if (lp) { const ch = chainFrom(lm, id === "shoulder" || id === "elbow" ? ARM_JOINTS : LEG_JOINTS, side, W, H); if (ch) out[out.length - 1].chain = ch; }
    }
  }
  const head = headCandidate(lm, W, H);
  if (head && view === "front") out.push(head);
  return out.sort((a, b) => b.score - a.score);
}

/**
 * The candidates of one picture, best first: a hand (when its model sees one) and the parts of the body the pose model sees. When the hand is at the end of an arm the pose model
 * sees, the two are one limb: the hand's wrist and fingertip finish the arm's line (shoulder - elbow - wrist - fingertip), and the pose model's anatomical left/right decides
 * which hand it is (the hand model's own answer can be wrong), with the palm or back worked out again for that side.
 */
/**
 * A pose model that is shown a close-up of an arm or a hand sometimes "finds" a whole person in it (a head and a trunk drawn on the palm). A part is dropped when the hand model
 * sees a hand and the part sits on that hand: at least half of its points are inside the hand's box, or its anchor is within a hand's length of the wrist and it is smaller than
 * the hand itself. The arm that the hand belongs to (its last joint is at the wrist) is kept.
 */
export function withoutHandGhosts(pose: Cand[], hand: Cand): Cand[] {
  const pts = hand.pairs.map((q) => q.px);
  if (pts.length < 5) return pose;
  const hw = hand.chain!.nodes[0].px, tip = hand.chain!.nodes[1].px;
  const hl = Math.max(dist(hw, tip), 1);
  const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
  const padX = (Math.max(...xs) - Math.min(...xs)) * 0.15 + 8, padY = (Math.max(...ys) - Math.min(...ys)) * 0.15 + 8;
  const box = { x0: Math.min(...xs) - padX, x1: Math.max(...xs) + padX, y0: Math.min(...ys) - padY, y1: Math.max(...ys) + padY };
  const inBox = (q: Pixel) => q.x >= box.x0 && q.x <= box.x1 && q.y >= box.y0 && q.y <= box.y1;
  return pose.filter((c) => {
    const nodes = c.chain?.nodes.map((n) => n.px) ?? [];
    const last = nodes[nodes.length - 1];
    if (c.chain && c.chain.nodes[c.chain.nodes.length - 1].point === "wrist" && last && dist(last, hw) <= Math.max(hl * 0.9, 24)) return true;   // the arm that ends in this hand
    const ps = c.pairs.map((q) => q.px);
    if (!ps.length) return true;
    const inside = ps.filter(inBox).length;
    if (inside >= Math.ceil(ps.length / 2)) return false;
    const [a, b] = c.taps;
    const span = dist(a, b);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return !(dist(mid, hw) < hl * 1.2 && span < hl * 0.8);
  });
}

export function allCandidates(pose0: Cand[], hand: Cand | null): Cand[] {
  if (!hand) return [...pose0].sort((a, b) => b.score - a.score);
  const pose = withoutHandGhosts(pose0, hand);
  const hw = hand.chain!.nodes[0].px, tip = hand.chain!.nodes[1].px;
  const reach = Math.max(dist(hw, tip) * 0.9, 24);
  let owner: Side | null = null;
  const merged = pose.map((c) => {
    if (!c.chain || (c.regionId !== "shoulder" && c.regionId !== "elbow")) return c;
    const last = c.chain.nodes[c.chain.nodes.length - 1];
    if (last.point !== "wrist" || dist(last.px, hw) > reach) return c;
    owner = c.side;
    return { ...c, chain: { nodes: [...c.chain.nodes.slice(0, -1), { point: "wrist", px: hw }, { point: "fingertip", px: tip }] } };
  });
  if (!owner) return [hand, ...merged].sort((a, b) => b.score - a.score);
  const side: Side = owner;
  const longest = merged.filter((c) => c.side === side && c.chain && c.chain.nodes.some((n) => n.point === "fingertip")).map((c) => c.chain!).sort((a, b) => b.nodes.length - a.nodes.length)[0];
  const h: Cand = { ...hand, side, view: hand.handCross === undefined ? hand.view : palmFacing(side, hand.handCross) ? "front" : "back", chain: longest ?? hand.chain };
  return [h, ...merged].sort((a, b) => b.score - a.score);
}

/**
 * When only a hand is seen (no elbow from the pose model), the forearm still shows in the silhouette: from the wrist, the longest straight run inside the person, within about
 * 70 degrees of straight back from the hand, is the forearm's direction. The elbow is put there at the standard forearm length (1.5 hands) so the forearm bends the way theirs does.
 */
export function forearmElbow(mask: ArrayLike<number>, mw: number, mh: number, wrist: Pixel, tip: Pixel, W: number, H: number): Pixel | null {
  const k = mw / W;
  const hand = dist(wrist, tip);
  if (hand < 12) return null;
  const back = Math.atan2(wrist.y - tip.y, wrist.x - tip.x);
  const at = (x: number, y: number) => { const ix = Math.round(x * k), iy = Math.round(y * k); return ix < 0 || iy < 0 || ix >= mw || iy >= mh ? 0 : mask[iy * mw + ix]; };
  let bestRun = 0, bestDeg = 999;
  const tol = hand * 0.04;
  for (let deg = -70; deg <= 70; deg += 5) {
    const ang = back + (deg * Math.PI) / 180;
    let run = 0;
    for (let r = hand * 0.25; r < hand * 3.2; r += Math.max(2, hand * 0.03)) { if (at(wrist.x + Math.cos(ang) * r, wrist.y + Math.sin(ang) * r) >= 0.5) run = r; else break; }
    if (run > bestRun + tol || (run >= bestRun - tol && Math.abs(deg) < Math.abs(bestDeg))) { if (run > bestRun) bestRun = run; bestDeg = deg; }   // the longest run; of equal ones the straightest
  }
  if (bestRun < hand * 0.7) return null;
  // the ray may run along an edge of the forearm: the elbow is put on the middle of the silhouette where the forearm is about as far as the standard length, so the line runs down the middle
  const ang = back + (bestDeg * Math.PI) / 180;
  const dd = Math.min(bestRun, hand * 1.5);
  const cx = wrist.x + Math.cos(ang) * dd, cy = wrist.y + Math.sin(ang) * dd;
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  let up = 0, down = 0;
  while (up < hand * 1.5 && at(cx + nx * (up + 1), cy + ny * (up + 1)) >= 0.5) up++;
  while (down < hand * 1.5 && at(cx - nx * (down + 1), cy - ny * (down + 1)) >= 0.5) down++;
  const shift = up < hand * 1.5 && down < hand * 1.5 ? (up - down) / 2 : 0;       // the edge of the silhouette on each side, or no shift when one side does not end
  const mx = cx + nx * shift, my = cy + ny * shift;
  const dir = Math.atan2(my - wrist.y, mx - wrist.x);
  // the standard forearm is 1.5 hands. A forearm nearer the camera than the hand looks longer: when the silhouette runs on to the edge of the picture (the elbow is out of it)
  // the forearm is at least that long in the picture, so the elbow is put farther (never beyond 2.8 hands); when the silhouette ends inside the picture the standard length is kept
  const endX = wrist.x + Math.cos(ang) * (bestRun + Math.max(2, hand * 0.03) * 1.5), endY = wrist.y + Math.sin(ang) * (bestRun + Math.max(2, hand * 0.03) * 1.5);
  const frameLimited = endX < 0 || endY < 0 || endX * k >= mw || endY * k >= mh || bestRun >= hand * 3;   // out of the picture, or still going when we stopped looking
  const length = frameLimited ? Math.min(Math.max(bestRun, hand * 1.5), hand * 2.8) : hand * 1.5;
  return { x: wrist.x + Math.cos(dir) * length, y: wrist.y + Math.sin(dir) * length };
}

/**
 * The person's width (px) at every joint of a limb's line, and where the middle of their silhouette is at each joint: the silhouette width at the middle of each segment, and at a
 * joint the average of its two segments.
 */
export function chainProfile(mask: ArrayLike<number>, mw: number, mh: number, chain: Chain, W: number): { widths: (number | undefined)[]; centers: (Pixel | undefined)[] } {
  const k = mw / W;
  const seg: ({ width: number; center: Pixel } | undefined)[] = [];
  for (let i = 0; i + 1 < chain.nodes.length; i++) {
    const a = chain.nodes[i].px, b = chain.nodes[i + 1].px;
    const pr = limbProfile(mask, mw, mh, { x: a.x * k, y: a.y * k }, { x: b.x * k, y: b.y * k });
    seg.push(pr ? { width: pr.width / k, center: { x: pr.center.x / k, y: pr.center.y / k } } : undefined);
  }
  const avg = (p?: Pixel, q?: Pixel): Pixel | undefined => (p && q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } : p ?? q);
  return {
    widths: chain.nodes.map((_, i) => { const l = i > 0 ? seg[i - 1]?.width : undefined, r = i < seg.length ? seg[i]?.width : undefined; return l !== undefined && r !== undefined ? (l + r) / 2 : l ?? r; }),
    centers: chain.nodes.map((_, i) => avg(i > 0 ? seg[i - 1]?.center : undefined, i < seg.length ? seg[i]?.center : undefined)),
  };
}

/** the widths only (kept for the checks) */
export function chainWidths(mask: ArrayLike<number>, mw: number, mh: number, chain: Chain, W: number): (number | undefined)[] {
  return chainProfile(mask, mw, mh, chain, W).widths;
}

export function regionSided(id: string): boolean { return !!LENS_BY_ID[id]?.sided; }
