// PNA Move games: the pure rules (no camera, no browser). Camera frames come in as MediaPipe landmarks; everything is worked out in PIXELS (x*w, y*h), never in the
// normalised square, so a 45 degree arm is 45 degrees on any screen. Every measurement says how sure it is (visibility), and the games only count a rep when the
// body part is really seen AND the form rules hold. Validated with synthetic poses in scripts/validate-games.ts.
import { angleAt, midpoint, segmentAngle, dist, type Pt } from "../formcheck/geometry.ts";
import type { Landmark } from "../formcheck/types.ts";

export type Bi = { en: string; ur: string };
export type MoveId = "star-catcher" | "balloon-neck" | "surf-lean" | "beam-ducker" | "tightrope";
export type LevelId = "gentle" | "standard" | "full";
export const LEVELS: LevelId[] = ["gentle", "standard", "full"];
export const MIN_VIS = 0.55;

const L = { nose: 0, lEar: 7, rEar: 8, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28 } as const;

export type Pose = { lm: Landmark[]; w: number; h: number };
const px = (p: Pose, i: number): Pt => ({ x: p.lm[i].x * p.w, y: p.lm[i].y * p.h });
const seen = (p: Pose, ...idx: number[]) => idx.every((i) => (p.lm[i]?.v ?? 0) >= MIN_VIS);

/** Elevation of one arm away from the body in the front view: angle at the shoulder between the trunk (shoulder to hip) and the arm (shoulder to wrist). 0 = arm by the side, 90 = out to the side, 180 = overhead. */
export function armElevation(p: Pose, side: "left" | "right") {
  const [sh, el, wr] = side === "left" ? [L.lSh, L.lEl, L.lWr] : [L.rSh, L.rEl, L.rWr];
  if (!seen(p, sh, el, wr, L.lHip, L.rHip, L.lSh, L.rSh)) return null;
  // the trunk axis is the line from the middle of the shoulders to the middle of the hips (so a narrower pelvis does not tilt the zero)
  const down = { x: midpoint(px(p, L.lHip), px(p, L.rHip)).x - midpoint(px(p, L.lSh), px(p, L.rSh)).x, y: midpoint(px(p, L.lHip), px(p, L.rHip)).y - midpoint(px(p, L.lSh), px(p, L.rSh)).y };
  const s0 = px(p, sh); const w0 = px(p, wr);
  const origin = { x: s0.x, y: s0.y };
  const angle = angleAt({ x: origin.x + down.x, y: origin.y + down.y }, origin, w0);
  const elbow = angleAt(s0, px(p, el), w0);
  return { angle, elbow };
}
const fold180 = (a: number) => (a > 90 ? a - 180 : a < -90 ? a + 180 : a);
/** Sideways tilt of the line between the shoulders, degrees (0 = level). */
export function shoulderTilt(p: Pose): number | null {
  if (!seen(p, L.lSh, L.rSh)) return null;
  return Math.abs(fold180(segmentAngle(px(p, L.lSh), px(p, L.rSh), "horizontal")));
}
/** Side bend of the trunk: the line hip-middle to shoulder-middle against the upright. Positive = leaning towards the right of the IMAGE. */
export function trunkLean(p: Pose): number | null {
  if (!seen(p, L.lSh, L.rSh, L.lHip, L.rHip)) return null;
  return segmentAngle(midpoint(px(p, L.lHip), px(p, L.rHip)), midpoint(px(p, L.lSh), px(p, L.rSh)), "vertical");
}
/** Ear-to-ear line against the horizontal: the head tilting (ear towards shoulder), degrees; positive when the image-right ear goes down. */
export function headTilt(p: Pose): number | null {
  if (!seen(p, L.lEar, L.rEar)) return null;
  // image coordinates: left ear (person's left) sits at image-right in an un-mirrored frame. Use image order: the ear with the larger x is "image right".
  const a = px(p, L.lEar), b = px(p, L.rEar);
  const [leftImg, rightImg] = a.x < b.x ? [a, b] : [b, a];
  return -segmentAngle(leftImg, rightImg, "horizontal");
}
/** Which way the face is turned in the image: +1 towards the image-right, -1 towards image-left, 0 when the nose is in the middle of the ears. Size comes from the face model. */
export function turnSign(p: Pose): 1 | -1 | 0 {
  if (!seen(p, L.nose, L.lEar, L.rEar)) return 0;
  const n = px(p, L.nose), a = px(p, L.lEar), b = px(p, L.rEar);
  const ears = dist(a, b) || 1;
  const off = (n.x - (a.x + b.x) / 2) / ears;
  return Math.abs(off) < 0.04 ? 0 : off > 0 ? 1 : -1;
}
/** Rough yaw from the pose model alone (when the face model is not loaded): nose offset against the ear distance. Only a fallback; a degree is not promised. */
export function yawFromNose(p: Pose): number | null {
  if (!seen(p, L.nose, L.lEar, L.rEar)) return null;
  const n = px(p, L.nose), a = px(p, L.lEar), b = px(p, L.rEar);
  const ears = dist(a, b) || 1;
  const off = (n.x - (a.x + b.x) / 2) / (ears / 2);
  return Math.asin(Math.max(-1, Math.min(1, off * 0.8))) * (180 / Math.PI);
}
/** Baseline for the neck game: only the head and shoulders need to be in view. */
export function upperBase(p: Pose): Base | null {
  if (!seen(p, L.lSh, L.rSh, L.lEar, L.rEar, L.nose)) return null;
  return { leg: 1, shoulderW: dist(px(p, L.lSh), px(p, L.rSh)), hipY: 0, hipX: 0, tilt0: shoulderTilt(p) ?? 0, lean0: 0 };
}
export type Base = { leg: number; shoulderW: number; hipY: number; hipX: number; tilt0: number; lean0: number; };
/** The standing baseline: taken from a few still frames at the start. Null while the whole body is not in view. */
export function standBase(p: Pose): Base | null {
  if (!seen(p, L.lSh, L.rSh, L.lHip, L.rHip, L.lAn, L.rAn, L.lKn, L.rKn)) return null;
  const hip = midpoint(px(p, L.lHip), px(p, L.rHip)), an = midpoint(px(p, L.lAn), px(p, L.rAn));
  const leg = dist(hip, an);
  if (leg < p.h * 0.12) return null; // too far away or cropped
  return { leg, shoulderW: dist(px(p, L.lSh), px(p, L.rSh)), hipY: hip.y, hipX: hip.x, tilt0: shoulderTilt(p) ?? 0, lean0: trunkLean(p) ?? 0 };
}
/** How far the hips have dropped, as a fraction of the standing leg length (0 = upright, ~0.12 mini squat, ~0.25 half squat, ~0.35 deep). Falls when the person steps back: the baseline is the standing leg. */
export function squatDepth(p: Pose, b: Base): number | null {
  if (!seen(p, L.lHip, L.rHip)) return null;
  const hip = midpoint(px(p, L.lHip), px(p, L.rHip));
  return Math.max(0, (hip.y - b.hipY) / b.leg);
}
/** Knee falling inwards (dynamic valgus) in the front view: how far each knee sits inside the hip-ankle line, as a fraction of the hip width. Positive = inside. Returns the worse side. */
export function kneeCollapse(p: Pose): number | null {
  if (!seen(p, L.lHip, L.rHip, L.lKn, L.rKn, L.lAn, L.rAn)) return null;
  const hw = dist(px(p, L.lHip), px(p, L.rHip)) || 1;
  const inward = (h: Pt, k: Pt, a: Pt, towardsMid: number) => {
    const t = (k.y - h.y) / ((a.y - h.y) || 1);
    const lineX = h.x + (a.x - h.x) * t;
    return ((k.x - lineX) * towardsMid) / hw;
  };
  const lh = px(p, L.lHip), rh = px(p, L.rHip);
  const midX = (lh.x + rh.x) / 2;
  const sl = lh.x < midX ? 1 : -1; // left hip on the image left -> inward is +x
  const a = inward(lh, px(p, L.lKn), px(p, L.lAn), sl);
  const b = inward(rh, px(p, L.rKn), px(p, L.rAn), -sl);
  return Math.max(a, b);
}
/** Foot lift for the balance game: which foot is up and by how much (fraction of the standing leg). */
export function footLift(p: Pose, b: Base): { foot: "left" | "right" | null; lift: number; stance: Pt } | null {
  if (!seen(p, L.lAn, L.rAn, L.lHip, L.rHip)) return null;
  const la = px(p, L.lAn), ra = px(p, L.rAn);
  const d = (la.y - ra.y) / b.leg; // positive: the right ankle is higher in the image
  const lift = Math.abs(d);
  const up = d > 0 ? "right" : "left";
  const stance = d > 0 ? la : ra;
  return { foot: lift > 0.04 ? up : null, lift, stance };
}
/** Sideways sway of the body centre from the standing position, as a fraction of shoulder width. */
export function sway(p: Pose, b: Base): number | null {
  if (!seen(p, L.lHip, L.rHip, L.lSh, L.rSh)) return null;
  const c = midpoint(midpoint(px(p, L.lHip), px(p, L.rHip)), midpoint(px(p, L.lSh), px(p, L.rSh)));
  return (c.x - b.hipX) / (b.shoulderW || 1);
}

export type Target = { id: string; value: number; label: Bi; hold: number };
export type Rules = { tol: number; hold: number };
export type GameDef = {
  id: MoveId; emoji: string; name: Bi; tagline: Bi; goal: Bi; unit: "°" | "%" | "s"; reps: number;
  targets: Record<LevelId, number[]>; tol: number; hold: Record<LevelId, number>; area: Bi; setup: Bi; stand: boolean; sides?: boolean; accent: string;
  muscles: Bi;
};
const S = (en: string, ur: string): Bi => ({ en, ur });
export const GAMES: Record<MoveId, GameDef> = {
  "star-catcher": {
    id: "star-catcher", emoji: "⭐", name: S("Star Catcher", "Star Catcher"), tagline: S("Lift your arm. Catch the stars.", "Bazu uthayein. Taare pakrein."), unit: "°", reps: 10, stand: true, sides: true, accent: "#facc15",
    goal: S("Raise the arm out to the side until it touches each star, hold, then lower.", "Bazu side se uthayein jab tak har taare ko na chhoo le, rukein, phir neeche layein."),
    area: S("Shoulder", "Kandha"), setup: S("Stand 2 metres from the camera so your head to knees are in view. Arms by your side.", "Camera se 2 meter door khare hon, sar se ghutne tak nazar aayein. Bazu body ke saath."),
    targets: { gentle: [40, 55, 70, 85], standard: [60, 80, 100, 120], full: [90, 120, 145, 165] }, tol: 9, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Deltoid, supraspinatus, trapezius, serratus", "Deltoid, supraspinatus, trapezius, serratus"),
  },
  "balloon-neck": {
    id: "balloon-neck", emoji: "🎈", name: S("Balloon Neck", "Balloon Neck"), tagline: S("Turn and tilt your head to pop balloons.", "Sar ghuma kar ya jhuka kar gubbare phorein."), unit: "°", reps: 10, stand: false, accent: "#38bdf8",
    goal: S("Turn your head slowly to each balloon (shoulders still), hold, and come back to the middle.", "Sar aahista har gubbare ki taraf ghumayein (kandhe sakit), rukein, phir beech mein aayein."),
    area: S("Neck", "Gardan"), setup: S("Sit or stand with your head and shoulders in view, face lit, about 1 metre away.", "Baith kar ya khare ho kar, sar aur kandhe nazar aayein, chehra roshan, takreeban 1 meter door."),
    targets: { gentle: [20, 30, 40], standard: [35, 50, 60], full: [55, 70, 80] }, tol: 7, hold: { gentle: 0.5, standard: 0.6, full: 0.7 },
    muscles: S("Sternocleidomastoid, rotators, upper trapezius", "Sternocleidomastoid, rotators, upper trapezius"),
  },
  "surf-lean": {
    id: "surf-lean", emoji: "🏄", name: S("Surf Lean", "Surf Lean"), tagline: S("Lean side to side. Ride the waves.", "Side par jhukein. Lehron par chalein."), unit: "°", reps: 10, stand: true, accent: "#2dd4bf",
    goal: S("Bend your trunk to the side to reach each coin on the wave. Keep your knees straight and hips still.", "Dhar ko side par jhukayein taake lehar ka har sikka milay. Ghutne seedhe aur hips sakit rakhein."),
    area: S("Back (side bend)", "Kamar (side bend)"), setup: S("Stand facing the camera, 2 metres away, whole body in view. Hands on your thighs, not above your head.", "Camera ki taraf munh karke 2 meter door khare hon, poora jism nazar aaye. Haath raanon par, sar ke upar nahi."),
    targets: { gentle: [6, 9, 12], standard: [10, 14, 18], full: [15, 20, 25] }, tol: 3, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Quadratus lumborum, obliques, erector spinae", "Quadratus lumborum, obliques, erector spinae"),
  },
  "beam-ducker": {
    id: "beam-ducker", emoji: "🛡️", name: S("Beam Ducker", "Beam Ducker"), tagline: S("Squat low under the glowing beams.", "Chamakti beams ke neeche jhuk kar squat karein."), unit: "%", reps: 10, stand: true, accent: "#a78bfa",
    goal: S("Bend your knees and sit back to duck under each beam, hold, then stand tall. Keep your knees over your toes.", "Ghutne mor kar beam ke neeche jhukein, rukein, phir seedhe khare hon. Ghutne pairon ki ungliyon ke upar rakhein."),
    area: S("Knee and hip", "Ghutna aur hip"), setup: S("Face the camera, 2.5 metres away, feet shoulder-width apart, head to feet in view. Hold a chair back if you need support.", "Camera ki taraf munh, 2.5 meter door, pair kandhon jitne khule, sar se pairon tak nazar aayein. Zaroorat ho to kursi pakar lein."),
    targets: { gentle: [8, 12, 16], standard: [14, 20, 26], full: [22, 30, 38] }, tol: 3, hold: { gentle: 0.8, standard: 0.8, full: 1 },
    muscles: S("Quadriceps, gluteus maximus, hamstrings", "Quadriceps, gluteus maximus, hamstrings"),
  },
  tightrope: {
    id: "tightrope", emoji: "🎪", name: S("Tightrope", "Tightrope"), tagline: S("Stand on one leg. Keep the ball on the rope.", "Aik taang par khare hon. Gend rassi par rakhein."), unit: "s", reps: 6, stand: true, accent: "#fb7185",
    goal: S("Lift one foot, stay tall and steady, keep the ball inside the green zone for the time shown. Then the other leg.", "Aik pair uthayein, seedhe aur sakit rahein, gend ko hare zone mein dikhaye gaye waqt tak rakhein. Phir doosri taang."),
    area: S("Balance (ankle, hip)", "Tawazun (ankle, hip)"), setup: S("Stand beside a wall or counter you can touch. 2.5 metres from the camera, head to feet in view, facing it.", "Deewar ya counter ke paas khare hon jise pakar saken. Camera se 2.5 meter door, sar se pairon tak nazar aayein, munh camera ki taraf."),
    targets: { gentle: [3, 5, 8], standard: [8, 12, 15], full: [15, 20, 30] }, tol: 0, hold: { gentle: 0, standard: 0, full: 0 },
    muscles: S("Gluteus medius, ankle stabilisers, core", "Gluteus medius, ankle stabilisers, core"),
  },
};
export const MOVE_IDS = Object.keys(GAMES) as MoveId[];

/** Rep plan: which target comes next. Targets rise through the level, and the plan repeats until the reps are done. */
export function repPlan(id: MoveId, level: LevelId, side?: "left" | "right"): { value: number; dir: 1 | -1 }[] {
  const g = GAMES[id]; const list = g.targets[level]; const out: { value: number; dir: 1 | -1 }[] = [];
  for (let i = 0; out.length < g.reps; i++) {
    const v = list[i % list.length];
    if (id === "balloon-neck" || id === "surf-lean") out.push({ value: v, dir: i % 2 === 0 ? 1 : -1 });
    else out.push({ value: v, dir: side === "left" ? -1 : 1 });
  }
  return out;
}

export type Cue = { key: string; en: string; ur: string };
export const CUES: Record<string, Cue> = {
  elbow: { key: "elbow", en: "Keep your elbow straight", ur: "Kuhni seedhi rakhein" },
  shoulders: { key: "shoulders", en: "Keep your shoulders level", ur: "Kandhe barabar rakhein" },
  trunk: { key: "trunk", en: "Stay tall. Do not lean", ur: "Seedhe rahein. Jhukein nahi" },
  turnBody: { key: "turnBody", en: "Turn only your head, not your body", ur: "Sirf sar ghumayein, jism nahi" },
  knees: { key: "knees", en: "Keep your knees straight", ur: "Ghutne seedhe rakhein" },
  hips: { key: "hips", en: "Keep your hips still", ur: "Hips sakit rakhein" },
  valgus: { key: "valgus", en: "Push your knees out over your toes", ur: "Ghutne bahar pairon ki taraf rakhein" },
  slow: { key: "slow", en: "Nice and slow", ur: "Aahista aahista" },
  wall: { key: "wall", en: "Touch the wall if you wobble", ur: "Dagmagayein to deewar ko chhoo lein" },
};

export type Eval = { value: number | null; cues: string[]; ok: boolean; seen: boolean };
/** One frame, one game: the measured value (in the game's unit) and the form cues that are broken right now. `yaw` is the face model's turn size in degrees when it is available. */
export function evaluate(id: MoveId, p: Pose, base: Base | null, opt: { side?: "left" | "right"; yaw?: number | null; dir?: 1 | -1 } = {}): Eval {
  const cues: string[] = [];
  if (id === "star-catcher") {
    const side = opt.side ?? "right"; const a = armElevation(p, side);
    if (!a) return { value: null, cues, ok: false, seen: false };
    const tilt = shoulderTilt(p); const lean = trunkLean(p);
    if (a.angle > 25 && a.elbow < 150) cues.push("elbow");
    if (tilt !== null && base && Math.abs(tilt - base.tilt0) > 9) cues.push("shoulders");
    if (lean !== null && base && Math.abs(lean - base.lean0) > 9) cues.push("trunk");
    return { value: a.angle, cues, ok: cues.length === 0, seen: true };
  }
  if (id === "balloon-neck") {
    const yaw = opt.yaw ?? yawFromNose(p); const sign = turnSign(p);
    if (yaw === null || yaw === undefined || !seen(p, L.nose, L.lEar, L.rEar)) return { value: null, cues, ok: false, seen: false };
    const signed = sign === 0 ? 0 : sign * Math.abs(yaw);
    if (base && seen(p, L.lSh, L.rSh)) { const w = dist(px(p, L.lSh), px(p, L.rSh)); if (Math.abs(w - base.shoulderW) / base.shoulderW > 0.18) cues.push("turnBody"); }
    const tilt = shoulderTilt(p); if (tilt !== null && base && Math.abs(tilt - base.tilt0) > 9) cues.push("shoulders");
    return { value: signed, cues, ok: cues.length === 0, seen: true };
  }
  if (id === "surf-lean") {
    const lean = trunkLean(p);
    if (lean === null || !base) return { value: null, cues, ok: false, seen: false };
    if (seen(p, L.lKn, L.rKn, L.lHip, L.rHip, L.lAn, L.rAn)) {
      const k = Math.min(angleAt(px(p, L.lHip), px(p, L.lKn), px(p, L.lAn)), angleAt(px(p, L.rHip), px(p, L.rKn), px(p, L.rAn)));
      if (k < 160) cues.push("knees");
    }
    const hipShift = Math.abs(midpoint(px(p, L.lHip), px(p, L.rHip)).x - base.hipX) / (base.shoulderW || 1);
    if (hipShift > 0.28) cues.push("hips");
    return { value: lean - base.lean0, cues, ok: cues.length === 0, seen: true };
  }
  if (id === "beam-ducker") {
    if (!base) return { value: null, cues, ok: false, seen: false };
    const d = squatDepth(p, base); if (d === null) return { value: null, cues, ok: false, seen: false };
    const v = kneeCollapse(p); if (v !== null && v > 0.22 && d > 0.06) cues.push("valgus");
    const lean = trunkLean(p); if (lean !== null && Math.abs(lean - base.lean0) > 14) cues.push("trunk");
    return { value: d * 100, cues, ok: cues.length === 0, seen: true };
  }
  // tightrope: value is the lift in percent of the leg; balance is judged by the game from sway
  if (!base) return { value: null, cues, ok: false, seen: false };
  const f = footLift(p, base); if (!f) return { value: null, cues, ok: false, seen: false };
  const s = sway(p, base); const lean = trunkLean(p);
  if (lean !== null && Math.abs(lean - base.lean0) > 12) cues.push("trunk");
  return { value: f.foot ? f.lift * 100 : 0, cues, ok: cues.length === 0 && s !== null, seen: true };
}

/** Is the value on the target? Targets are one-sided ranges: `dir` says which way the signed values go (neck and lean), the others are magnitudes. */
export function onTarget(id: MoveId, value: number, target: number, dir: 1 | -1, tol: number): boolean {
  if (id === "beam-ducker") return value >= target - tol && value <= target + 10; // deep enough, but not far deeper than asked
  if (id === "balloon-neck" || id === "surf-lean") return Math.abs(value * dir - target) <= tol;
  return Math.abs(value - target) <= tol;
}
/** Back at rest, ready for the next rep. */
export function atRest(id: MoveId, value: number): boolean {
  if (id === "star-catcher") return value < 25;
  if (id === "balloon-neck") return Math.abs(value) < 12;
  if (id === "surf-lean") return Math.abs(value) < 3.5;
  if (id === "beam-ducker") return value < 5;
  return value < 6;
}
/** Tightrope: the balance score for one frame, 0..1 (1 = very still). `swayFrac` is the sideways sway as a fraction of shoulder width. */
export const SWAY_OK = 0.22;
export const SWAY_MAX = 0.55;
export const steadiness = (swayFrac: number) => Math.max(0, Math.min(1, 1 - (Math.abs(swayFrac) - 0.05) / (SWAY_MAX - 0.05)));

export const REP_POINTS = 100;
export function repScore(holdSec: number, formClean: boolean, streak: number) { return Math.round(REP_POINTS * (formClean ? 1 : 0.6) + Math.min(streak, 5) * 10 + Math.min(holdSec, 3) * 5); }
export function maxScore(id: MoveId) { const g = GAMES[id]; return g.reps * (REP_POINTS + 50 + 15) + 500; }

/** Synthetic poses for the validators and the no-camera mode: a standing person drawn from a few numbers (all in the normalised 0..1 square of a w x h picture). */
export function syntheticPose(o: { w?: number; h?: number; armLeft?: number; armRight?: number; lean?: number; squat?: number; footLeft?: number; footRight?: number; headTurn?: number; sway?: number; kneeIn?: number; elbowBend?: number } = {}): Pose {
  const w = o.w ?? 720, h = o.h ?? 1280; const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.99 }));
  const set = (i: number, x: number, y: number) => { lm[i] = { x: x / w, y: y / h, v: 0.99 }; };
  const cx = w / 2 + (o.sway ?? 0), top = h * 0.2, sh = 90, torso = 260, leg = 480, thigh = leg * 0.5;
  const rad = Math.PI / 180; const lean = (o.lean ?? 0) * rad; const drop = (o.squat ?? 0) * leg;
  const hipY = top + torso + drop; const hipC = { x: cx, y: hipY };
  const shC = { x: hipC.x + Math.sin(lean) * torso, y: hipC.y - Math.cos(lean) * torso };
  // person's right is at image-left in a raw (un-mirrored) frame
  const hipW = 70;
  set(L.rHip, hipC.x - hipW, hipC.y); set(L.lHip, hipC.x + hipW, hipC.y);
  const perp = { x: Math.cos(lean), y: Math.sin(lean) };
  set(L.rSh, shC.x - perp.x * sh, shC.y - perp.y * sh); set(L.lSh, shC.x + perp.x * sh, shC.y + perp.y * sh);
  const ankleY = top + torso + leg; const kin = (o.kneeIn ?? 0) * hipW;
  const bend = Math.min(1, (o.squat ?? 0) / 0.4);
  const kneeY = hipC.y + thigh * (1 - 0.15 * bend) * 0.95; const kOut = bend * 22;
  const lift = (f?: number) => (f ?? 0) * leg;
  set(L.rKn, hipC.x - hipW - kOut + kin, kneeY - lift(o.footRight) * 0.6); set(L.rAn, hipC.x - hipW + (o.sway ?? 0) * 0, ankleY - lift(o.footRight));
  set(L.lKn, hipC.x + hipW + kOut - kin, kneeY - lift(o.footLeft) * 0.6); set(L.lAn, hipC.x + hipW, ankleY - lift(o.footLeft));
  const arm = (shP: Pt, deg: number, outward: number, bendDeg = 0) => {
    const len = 150; const a = deg * rad; const dir = { x: Math.sin(a) * outward, y: Math.cos(a) };
    const el = { x: shP.x + dir.x * len, y: shP.y + dir.y * len };
    const b2 = (bendDeg * rad); const d2 = { x: Math.sin(a - b2) * outward, y: Math.cos(a - b2) };
    return [el, { x: el.x + d2.x * len, y: el.y + d2.y * len }] as const;
  };
  const rs = { x: lm[L.rSh].x * w, y: lm[L.rSh].y * h }, ls = { x: lm[L.lSh].x * w, y: lm[L.lSh].y * h };
  const [rel, rwr] = arm(rs, o.armRight ?? 0, -1, o.elbowBend ?? 0); set(L.rEl, rel.x, rel.y); set(L.rWr, rwr.x, rwr.y);
  const [lel, lwr] = arm(ls, o.armLeft ?? 0, 1, o.elbowBend ?? 0); set(L.lEl, lel.x, lel.y); set(L.lWr, lwr.x, lwr.y);
  const headC = { x: shC.x, y: shC.y - 70 }; const turn = Math.sin((o.headTurn ?? 0) * rad);
  set(L.lEar, headC.x + 42, headC.y); set(L.rEar, headC.x - 42, headC.y); set(L.nose, headC.x + turn * 40, headC.y + 8);
  return { lm, w, h };
}
