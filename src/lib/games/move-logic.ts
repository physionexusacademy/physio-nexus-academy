// PNA Move games: the pure rules (no camera, no browser). Camera frames come in as MediaPipe landmarks; everything is worked out in PIXELS (x*w, y*h), never in the
// normalised square, so a 45 degree arm is 45 degrees on any screen. Every measurement says how sure it is (visibility), and the games only count a rep when the
// body part is really seen AND the form rules hold. Validated with synthetic poses in scripts/validate-games.ts.
import { angleAt, midpoint, segmentAngle, dist, type Pt } from "../formcheck/geometry.ts";
import type { Landmark } from "../formcheck/types.ts";

export type Bi = { en: string; ur: string };
export type MoveId = "star-catcher" | "balloon-neck" | "surf-lean" | "beam-ducker" | "tightrope" | "side-kick" | "march-parade" | "piano-pinch" | "fist-fireworks";
/** Where the movement is read from: the body pose model, the face model (neck), or the hand model (fingers). */
export type Source = "pose" | "face" | "hand";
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
/** The angle of one leg (hip to ankle) against the trunk axis (shoulder middle to hip middle), degrees; 0 = the leg hangs along the trunk. */
export function legAngle(p: Pose, side: "left" | "right"): number | null {
  const [hip, an] = side === "left" ? [L.lHip, L.lAn] : [L.rHip, L.rAn];
  if (!seen(p, hip, an, L.lSh, L.rSh, L.lHip, L.rHip)) return null;
  const shM = midpoint(px(p, L.lSh), px(p, L.rSh)), hM = midpoint(px(p, L.lHip), px(p, L.rHip)); const h0 = px(p, hip);
  return angleAt({ x: h0.x + (hM.x - shM.x), y: h0.y + (hM.y - shM.y) }, h0, px(p, an));
}
/** Hip abduction in the front view: how far the leg has moved out from its own standing angle. */
export function hipAbduction(p: Pose, side: "left" | "right", b: Base): number | null {
  const a = legAngle(p, side); if (a === null) return null;
  return Math.max(0, a - ((side === "left" ? b.legL0 : b.legR0) ?? 0));
}
/** Hip flexion (marching) in the front view: the thigh swings forward, so the knee rises and the drop hip to knee shrinks by cos(angle). */
export function hipFlexion(p: Pose, side: "left" | "right", b: Base): number | null {
  const [hip, kn, t0] = side === "left" ? [L.lHip, L.lKn, b.thighL0] : [L.rHip, L.rKn, b.thighR0];
  if (!seen(p, hip, kn) || !t0 || t0 <= 0) return null;
  const drop = (px(p, kn).y - px(p, hip).y) / t0;
  return Math.acos(Math.max(-1, Math.min(1, drop))) * (180 / Math.PI);
}
/** Baseline for the neck game: only the head and shoulders need to be in view. */
export function upperBase(p: Pose): Base | null {
  if (!seen(p, L.lSh, L.rSh, L.lEar, L.rEar, L.nose)) return null;
  return { leg: 1, shoulderW: dist(px(p, L.lSh), px(p, L.rSh)), hipY: 0, hipX: 0, tilt0: shoulderTilt(p) ?? 0, lean0: 0 };
}
export type Base = { leg: number; shoulderW: number; hipY: number; hipX: number; tilt0: number; lean0: number; /** the standing drop hip to knee (px), right and left */ thighR0?: number; thighL0?: number; /** the standing angle of each leg against the trunk, degrees */ legR0?: number; legL0?: number; /** the open hand (hand games) */ open?: number; yaw0?: number };
/** The standing baseline: taken from a few still frames at the start. Null while the whole body is not in view. */
export function standBase(p: Pose): Base | null {
  if (!seen(p, L.lSh, L.rSh, L.lHip, L.rHip, L.lAn, L.rAn, L.lKn, L.rKn)) return null;
  const hip = midpoint(px(p, L.lHip), px(p, L.rHip)), an = midpoint(px(p, L.lAn), px(p, L.rAn));
  const leg = dist(hip, an);
  if (leg < p.h * 0.12) return null; // too far away or cropped
  return { leg, shoulderW: dist(px(p, L.lSh), px(p, L.rSh)), hipY: hip.y, hipX: hip.x, tilt0: shoulderTilt(p) ?? 0, lean0: trunkLean(p) ?? 0, thighR0: px(p, L.rKn).y - px(p, L.rHip).y, thighL0: px(p, L.lKn).y - px(p, L.lHip).y, legR0: legAngle(p, "right") ?? 0, legL0: legAngle(p, "left") ?? 0 };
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

// ---------- hand (the hand model: 21 landmarks per hand) ----------
export type HandPose = { lm: { x: number; y: number; z?: number }[]; w: number; h: number };
const hp = (h: HandPose, i: number): Pt => ({ x: h.lm[i].x * h.w, y: h.lm[i].y * h.h });
const TIPS = [8, 12, 16, 20] as const; // index, middle, ring, little finger tips
/** The size of the hand: wrist to the knuckle of the middle finger (px). Everything about a hand is a ratio of this, so distance from the camera does not matter. */
export const handSize = (h: HandPose) => dist(hp(h, 0), hp(h, 9));
/** Mean distance fingertip to wrist as a multiple of the hand size: about 1.9 for an open hand, about 1.0 for a fist. */
export function fingerReach(h: HandPose): number | null { const s = handSize(h); if (!(s > 8)) return null; return TIPS.reduce((a, t) => a + dist(hp(h, t), hp(h, 0)), 0) / TIPS.length / s; }
/** How closed the hand is, 0 (open, as in the baseline) to 100 (fist). */
export function curlPercent(h: HandPose, open: number): number | null { const r = fingerReach(h); if (r === null) return null; const fist = open * 0.52; return Math.max(0, Math.min(100, ((open - r) / (open - fist)) * 100)); }
/** Which fingers (1 index .. 4 little) the thumb tip is touching: thumb tip to fingertip closer than 0.26 of the hand size (fingertips of a relaxed hand are about 0.28 apart, so only one can be touched). */
export function pinching(h: HandPose): number[] { const s = handSize(h); if (!(s > 8)) return []; const t = hp(h, 4); return TIPS.map((tip, i) => (dist(t, hp(h, tip)) / s < 0.26 ? i + 1 : 0)).filter(Boolean); }
export function handBase(h: HandPose): Base | null {
  const r = fingerReach(h); if (r === null || r < 1.55) return null; // the hand must be open to set the baseline
  return { leg: 1, shoulderW: handSize(h), hipY: 0, hipX: 0, tilt0: 0, lean0: 0, open: r };
}
export function evaluateHand(id: MoveId, h: HandPose | null, base: Base | null): Eval {
  const cues: string[] = [];
  if (!h || !base || !base.open) return { value: null, cues, ok: false, seen: false };
  const wristSeen = h.lm[0].y > 0.02 && h.lm[0].y < 0.98 && h.lm[12].y > 0.02;
  if (!wristSeen) { cues.push("handIn"); return { value: null, cues, ok: false, seen: false }; }
  if (id === "piano-pinch") {
    const f = pinching(h); const value = f.length === 0 ? 0 : f.length === 1 ? f[0] : -1;
    if (f.length > 1) cues.push("onefinger");
    return { value, cues, ok: f.length <= 1, seen: true };
  }
  const c = curlPercent(h, base.open); if (c === null) return { value: null, cues, ok: false, seen: false };
  return { value: c, cues, ok: true, seen: true };
}

// ---------- face (the face model: 478 landmarks and a head-rotation matrix) ----------
export type FacePose = { lm: { x: number; y: number }[]; w: number; h: number; /** head turn size from the face model's matrix, degrees (sign unknown) */ yawAbs: number | null };
const fp = (f: FacePose, i: number): Pt => ({ x: f.lm[i].x * f.w, y: f.lm[i].y * f.h });
/** Which way the face is turned in the picture: +1 towards the image-right, -1 towards image-left (the nose against the middle of the two cheeks). */
export function faceSign(f: FacePose): 1 | -1 | 0 {
  const a = fp(f, 234), b = fp(f, 454), n = fp(f, 1); const wdt = dist(a, b) || 1; const off = (n.x - (a.x + b.x) / 2) / wdt;
  return Math.abs(off) < 0.025 ? 0 : off > 0 ? 1 : -1;
}
/** Yaw from the landmarks alone (fallback when the matrix is missing): nose offset against the cheek-to-cheek width. */
export function faceYawFromLandmarks(f: FacePose): number { const a = fp(f, 234), b = fp(f, 454), n = fp(f, 1); const off = (n.x - (a.x + b.x) / 2) / ((dist(a, b) || 1) / 2); return Math.asin(Math.max(-1, Math.min(1, off * 0.9))) * (180 / Math.PI); }
/** Sideways tilt of the head: the line through the two outer eye corners against the horizontal, degrees (positive = the image-right eye lower). */
export function faceRoll(f: FacePose): number {
  const a = fp(f, 33), b = fp(f, 263); const [l, r] = a.x < b.x ? [a, b] : [b, a];
  return -segmentAngle(l, r, "horizontal");
}
export function faceBase(f: FacePose | null): Base | null {
  if (!f || f.lm.length < 455) return null;
  const ew = dist(fp(f, 234), fp(f, 454)); if (ew < f.w * 0.1) return null; // too far away
  return { leg: 1, shoulderW: ew, hipY: 0, hipX: 0, tilt0: faceRoll(f), lean0: 0, yaw0: f.yawAbs ?? Math.abs(faceYawFromLandmarks(f)) };
}
export function evaluateFace(f: FacePose | null, base: Base | null): Eval {
  const cues: string[] = [];
  if (!f || !base || f.lm.length < 455) return { value: null, cues, ok: false, seen: false };
  const mag = f.yawAbs !== null ? Math.max(0, f.yawAbs - (base.yaw0 ?? 0)) : Math.abs(faceYawFromLandmarks(f));
  const sign = faceSign(f);
  const roll = Math.abs(faceRoll(f) - base.tilt0); if (roll > 14 && mag > 8) cues.push("tilt");
  return { value: sign === 0 ? 0 : sign * mag, cues, ok: cues.length === 0, seen: true };
}

export type Target = { id: string; value: number; label: Bi; hold: number };
export type Rules = { tol: number; hold: number };
export type GameDef = {
  id: MoveId; emoji: string; name: Bi; tagline: Bi; goal: Bi; unit: "°" | "%" | "s"; reps: number;
  targets: Record<LevelId, number[]>; tol: number; hold: Record<LevelId, number>; area: Bi; setup: Bi; stand: boolean; sides?: boolean; accent: string; source: Source; legs?: boolean;
  muscles: Bi;
};
const S = (en: string, ur: string): Bi => ({ en, ur });
export const GAMES: Record<MoveId, GameDef> = {
  "star-catcher": {
    source: "pose", id: "star-catcher", emoji: "⭐", name: S("Star Catcher", "Star Catcher"), tagline: S("Lift your arm. Catch the stars.", "Bazu uthayein. Taare pakrein."), unit: "°", reps: 10, stand: true, sides: true, accent: "#facc15",
    goal: S("Raise the arm out to the side until it touches each star, hold, then lower.", "Bazu side se uthayein jab tak har taare ko na chhoo le, rukein, phir neeche layein."),
    area: S("Shoulder", "Kandha"), setup: S("Stand 2 metres from the camera so your head to knees are in view. Arms by your side.", "Camera se 2 meter door khare hon, sar se ghutne tak nazar aayein. Bazu body ke saath."),
    targets: { gentle: [40, 55, 70, 85], standard: [60, 80, 100, 120], full: [90, 120, 145, 165] }, tol: 9, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Deltoid, supraspinatus, trapezius, serratus", "Deltoid, supraspinatus, trapezius, serratus"),
  },
  "balloon-neck": {
    source: "face", id: "balloon-neck", emoji: "🎈", name: S("Balloon Neck", "Balloon Neck"), tagline: S("Turn and tilt your head to pop balloons.", "Sar ghuma kar ya jhuka kar gubbare phorein."), unit: "°", reps: 10, stand: false, accent: "#38bdf8",
    goal: S("Turn your head slowly to each balloon (shoulders still), hold, and come back to the middle.", "Sar aahista har gubbare ki taraf ghumayein (kandhe sakit), rukein, phir beech mein aayein."),
    area: S("Neck", "Gardan"), setup: S("Sit or stand with your head and shoulders in view, face lit, about 1 metre away.", "Baith kar ya khare ho kar, sar aur kandhe nazar aayein, chehra roshan, takreeban 1 meter door."),
    targets: { gentle: [20, 30, 40], standard: [35, 50, 60], full: [55, 70, 80] }, tol: 7, hold: { gentle: 0.5, standard: 0.6, full: 0.7 },
    muscles: S("Sternocleidomastoid, rotators, upper trapezius", "Sternocleidomastoid, rotators, upper trapezius"),
  },
  "surf-lean": {
    source: "pose", id: "surf-lean", emoji: "🏄", name: S("Surf Lean", "Surf Lean"), tagline: S("Lean side to side. Ride the waves.", "Side par jhukein. Lehron par chalein."), unit: "°", reps: 10, stand: true, accent: "#2dd4bf",
    goal: S("Bend your trunk to the side to reach each coin on the wave. Keep your knees straight and hips still.", "Dhar ko side par jhukayein taake lehar ka har sikka milay. Ghutne seedhe aur hips sakit rakhein."),
    area: S("Back (side bend)", "Kamar (side bend)"), setup: S("Stand facing the camera, 2 metres away, whole body in view. Hands on your thighs, not above your head.", "Camera ki taraf munh karke 2 meter door khare hon, poora jism nazar aaye. Haath raanon par, sar ke upar nahi."),
    targets: { gentle: [6, 9, 12], standard: [10, 14, 18], full: [15, 20, 25] }, tol: 3, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Quadratus lumborum, obliques, erector spinae", "Quadratus lumborum, obliques, erector spinae"),
  },
  "beam-ducker": {
    source: "pose", id: "beam-ducker", emoji: "🛡️", name: S("Beam Ducker", "Beam Ducker"), tagline: S("Squat low under the glowing beams.", "Chamakti beams ke neeche jhuk kar squat karein."), unit: "%", reps: 10, stand: true, accent: "#a78bfa",
    goal: S("Bend your knees and sit back to duck under each beam, hold, then stand tall. Keep your knees over your toes.", "Ghutne mor kar beam ke neeche jhukein, rukein, phir seedhe khare hon. Ghutne pairon ki ungliyon ke upar rakhein."),
    area: S("Knee and hip", "Ghutna aur hip"), setup: S("Face the camera, 2.5 metres away, feet shoulder-width apart, head to feet in view. Hold a chair back if you need support.", "Camera ki taraf munh, 2.5 meter door, pair kandhon jitne khule, sar se pairon tak nazar aayein. Zaroorat ho to kursi pakar lein."),
    targets: { gentle: [8, 12, 16], standard: [14, 20, 26], full: [22, 30, 38] }, tol: 3, hold: { gentle: 0.8, standard: 0.8, full: 1 },
    muscles: S("Quadriceps, gluteus maximus, hamstrings", "Quadriceps, gluteus maximus, hamstrings"),
  },
  tightrope: {
    source: "pose", id: "tightrope", emoji: "🎪", name: S("Tightrope", "Tightrope"), tagline: S("Stand on one leg. Keep the ball on the rope.", "Aik taang par khare hon. Gend rassi par rakhein."), unit: "s", reps: 6, stand: true, accent: "#fb7185",
    goal: S("Lift one foot, stay tall and steady, keep the ball inside the green zone for the time shown. Then the other leg.", "Aik pair uthayein, seedhe aur sakit rahein, gend ko hare zone mein dikhaye gaye waqt tak rakhein. Phir doosri taang."),
    area: S("Balance (ankle, hip)", "Tawazun (ankle, hip)"), setup: S("Stand beside a wall or counter you can touch. 2.5 metres from the camera, head to feet in view, facing it.", "Deewar ya counter ke paas khare hon jise pakar saken. Camera se 2.5 meter door, sar se pairon tak nazar aayein, munh camera ki taraf."),
    targets: { gentle: [3, 5, 8], standard: [8, 12, 15], full: [15, 20, 30] }, tol: 0, hold: { gentle: 0, standard: 0, full: 0 },
    muscles: S("Gluteus medius, ankle stabilisers, core", "Gluteus medius, ankle stabilisers, core"),
  },
  "side-kick": {
    source: "pose", legs: true, id: "side-kick", emoji: "⚽", name: S("Side Kick", "Side Kick"), tagline: S("Swing your leg out to the side to score.", "Taang side par jhula kar goal karein."), unit: "°", reps: 10, stand: true, accent: "#4ade80",
    goal: S("Lift one leg out to the side to hit each glowing ball, hold, then bring it back. Stay tall and keep your hips level.", "Aik taang side par uthakar har chamakti gend ko lagayein, rukein, wapas layein. Seedhe rahein aur hips barabar rakhein."),
    area: S("Hip (abduction)", "Hip (abduction)"), setup: S("Face the camera 2.5 metres away, whole body in view. Stand beside a wall or chair you can hold. Legs and feet clear of furniture.", "Camera ki taraf munh, 2.5 meter door, poora jism nazar aaye. Deewar ya kursi ke paas khare hon jise pakar saken. Taangon ke aas paas jagah khali ho."),
    targets: { gentle: [8, 12, 15], standard: [15, 20, 25], full: [25, 30, 35] }, tol: 3.5, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Gluteus medius, gluteus minimus, TFL", "Gluteus medius, gluteus minimus, TFL"),
  },
  "march-parade": {
    source: "pose", legs: true, id: "march-parade", emoji: "🥁", name: S("March Parade", "March Parade"), tagline: S("Lift your knees to the beat.", "Beat par ghutne uthayein."), unit: "°", reps: 12, stand: true, accent: "#fb923c",
    goal: S("March on the spot: lift each knee up to the drum, hold, then lower it slowly. Stay tall.", "Jagah par march karein: har ghutna dhol ke saath uthayein, rukein, aahista neeche layein. Seedhe rahein."),
    area: S("Hip (flexion)", "Hip (flexion)"), setup: S("Face the camera 2.5 metres away, head to feet in view. Stand next to a wall or chair for support.", "Camera ki taraf munh, 2.5 meter door, sar se pairon tak nazar aayein. Sahare ke liye deewar ya kursi ke paas khare hon."),
    targets: { gentle: [25, 35, 45], standard: [45, 60, 70], full: [70, 80, 90] }, tol: 6, hold: { gentle: 0.4, standard: 0.4, full: 0.5 },
    muscles: S("Iliopsoas, rectus femoris, hip stabilisers", "Iliopsoas, rectus femoris, hip stabilisers"),
  },
  "piano-pinch": {
    source: "hand", id: "piano-pinch", emoji: "🎹", name: S("Piano Pinch", "Piano Pinch"), tagline: S("Touch your thumb to each finger. Play the notes.", "Angoothe ko har ungli se milayein. Sur bajayein."), unit: "%", reps: 12, stand: false, accent: "#e879f9",
    goal: S("Touch your thumb tip to the lit finger tip, hold the note, then open your hand. Index, middle, ring, little.", "Angoothe ki nok ko roshan ungli ki nok se milayein, sur rokein, phir haath kholein. Shahadat, beech, anamika, chhoti."),
    area: S("Hand (thumb opposition)", "Haath (angoothe ka muqabil)"), setup: S("Hold one hand up in front of the camera, palm towards it, about 40 cm away, in good light. Keep your fingers spread.", "Aik haath camera ke samne uthayein, hatheli camera ki taraf, takreeban 40 cm door, achi roshni mein. Ungliyan khuli rakhein."),
    targets: { gentle: [1, 2, 3, 4], standard: [1, 2, 3, 4], full: [4, 3, 2, 1] }, tol: 0, hold: { gentle: 0.5, standard: 0.35, full: 0.25 },
    muscles: S("Thenar muscles, opponens pollicis, finger flexors", "Thenar muscles, opponens pollicis, finger flexors"),
  },
  "fist-fireworks": {
    source: "hand", id: "fist-fireworks", emoji: "🎆", name: S("Fist Fireworks", "Fist Fireworks"), tagline: S("Make a fist. Open wide. Light the sky.", "Mutthi banayein. Poora kholein. Aasman roshan karein."), unit: "%", reps: 10, stand: false, accent: "#f472b6",
    goal: S("Close your hand into a fist to the target, hold, then open your fingers wide. Slow and smooth.", "Haath ki mutthi target tak band karein, rukein, phir ungliyan poori kholein. Aahista aur narmi se."),
    area: S("Hand (grip and release)", "Haath (grip aur release)"), setup: S("Hold one hand up in front of the camera, palm towards it, about 40 cm away, in good light. Start with the hand fully open.", "Aik haath camera ke samne uthayein, hatheli camera ki taraf, takreeban 40 cm door, achi roshni mein. Pehle haath poora khula rakhein."),
    targets: { gentle: [40, 55, 70], standard: [60, 75, 90], full: [80, 90, 100] }, tol: 6, hold: { gentle: 0.5, standard: 0.5, full: 0.6 },
    muscles: S("Finger flexors and extensors, intrinsic hand muscles", "Finger flexors aur extensors, intrinsic hand muscles"),
  },
};
export const MOVE_IDS = Object.keys(GAMES) as MoveId[];

/** Rep plan: which target comes next. Targets rise through the level, and the plan repeats until the reps are done. */
export function repPlan(id: MoveId, level: LevelId, side?: "left" | "right"): { value: number; dir: 1 | -1 }[] {
  const g = GAMES[id]; const list = g.targets[level]; const out: { value: number; dir: 1 | -1 }[] = [];
  for (let i = 0; out.length < g.reps; i++) {
    const v = list[i % list.length];
    if (id === "balloon-neck" || id === "surf-lean" || id === "side-kick" || id === "march-parade") out.push({ value: v, dir: i % 2 === 0 ? 1 : -1 });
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
  handIn: { key: "handIn", en: "Keep your whole hand in view", ur: "Poora haath nazar mein rakhein" },
  onefinger: { key: "onefinger", en: "Touch only one finger at a time", ur: "Aik waqt mein sirf aik ungli" },
  tilt: { key: "tilt", en: "Turn your head without tilting it", ur: "Sar ghumayein, jhukayein nahi" },
  standknee: { key: "standknee", en: "Keep your standing knee straight", ur: "Khari taang ka ghutna seedha rakhein" },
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
  if (id === "side-kick" || id === "march-parade") {
    if (!base) return { value: null, cues, ok: false, seen: false };
    const side = (opt.dir ?? 1) === 1 ? "right" : "left";
    const v = id === "side-kick" ? hipAbduction(p, side, base) : hipFlexion(p, side, base);
    if (v === null) return { value: null, cues, ok: false, seen: false };
    const lean = trunkLean(p); if (lean !== null && Math.abs(lean - base.lean0) > (id === "side-kick" ? 8 : 9)) cues.push("trunk");
    const tilt = shoulderTilt(p); void tilt;
    if (seen(p, L.lHip, L.rHip)) { const hipTilt = Math.abs(fold180(segmentAngle(px(p, L.lHip), px(p, L.rHip), "horizontal"))); if (hipTilt > 7) cues.push("hips"); }
    if (seen(p, L.lKn, L.rKn, L.lHip, L.rHip, L.lAn, L.rAn)) { const kn = side === "right" ? angleAt(px(p, L.rHip), px(p, L.rKn), px(p, L.rAn)) : angleAt(px(p, L.lHip), px(p, L.lKn), px(p, L.lAn)); const st = side === "right" ? angleAt(px(p, L.lHip), px(p, L.lKn), px(p, L.lAn)) : angleAt(px(p, L.rHip), px(p, L.rKn), px(p, L.rAn)); if (id === "side-kick" && kn < 160) cues.push("knees"); if (st < 160) cues.push("standknee"); }
    return { value: v, cues, ok: cues.length === 0, seen: true };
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
  if (id === "march-parade") return value >= target - tol && value <= target + 18; // high enough, not much higher than asked
  if (id === "fist-fireworks") return value >= target - tol && value <= target + 14;
  if (id === "piano-pinch") return value === target; // value = the finger touching the thumb (1..4), 0 = none, -1 = more than one
  if (id === "balloon-neck" || id === "surf-lean") return Math.abs(value * dir - target) <= tol;
  return Math.abs(value - target) <= tol;
}
/** Back at rest, ready for the next rep. */
export function atRest(id: MoveId, value: number): boolean {
  if (id === "star-catcher") return value < 25;
  if (id === "balloon-neck") return Math.abs(value) < 12;
  if (id === "surf-lean") return Math.abs(value) < 3.5;
  if (id === "beam-ducker") return value < 5;
  if (id === "side-kick") return value < 5;
  if (id === "march-parade") return value < 14;
  if (id === "fist-fireworks") return value < 15;
  if (id === "piano-pinch") return value === 0;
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
export function syntheticPose(o: { w?: number; h?: number; armLeft?: number; armRight?: number; lean?: number; squat?: number; footLeft?: number; footRight?: number; headTurn?: number; sway?: number; kneeIn?: number; elbowBend?: number; abdL?: number; abdR?: number; marchL?: number; marchR?: number } = {}): Pose {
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
  const legSwing = (side: "L" | "R", abd: number | undefined, march: number | undefined) => {
    if (!abd && !march) return;
    const hipI = side === "L" ? L.lHip : L.rHip, knI = side === "L" ? L.lKn : L.rKn, anI = side === "L" ? L.lAn : L.rAn; const out = side === "L" ? 1 : -1;
    const hx = lm[hipI].x * w, hy = lm[hipI].y * h;
    if (abd) { const a = abd * rad; set(knI, hx + out * Math.sin(a) * thigh, hy + Math.cos(a) * thigh); set(anI, hx + out * Math.sin(a) * leg, hy + Math.cos(a) * leg); }
    if (march) { const a = march * rad; const ky = hy + Math.cos(a) * thigh * 0.95; set(knI, hx, ky); set(anI, hx, ky + thigh * 0.9); }
  };
  legSwing("L", o.abdL, o.marchL); legSwing("R", o.abdR, o.marchR);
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

/** A synthetic hand (for the validators and the no-camera mode): `curl` 0 (open) to 1 (fist); `pinch` 1..4 puts the thumb tip on that fingertip. */
export function syntheticHand(o: { curl?: number; pinch?: number } = {}): HandPose {
  const w = 640, h = 480, c = o.curl ?? 0; const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 })); const size = 110;
  const wr = { x: 320, y: 400 }; const set = (i: number, x: number, y: number) => { lm[i] = { x: x / w, y: y / h, z: 0 }; };
  set(0, wr.x, wr.y);
  const xs = [-0.7, -0.42, -0.14, 0.14, 0.42]; // thumb base, index, middle, ring, little knuckle offsets (x) in hand sizes
  const reach = 1.95 - 0.95 * c; // tip distance from the wrist, in hand sizes
  [5, 9, 13, 17].forEach((mcp, k) => { const x = xs[k + 1]; set(mcp, wr.x + x * size, wr.y - 1.0 * size * (1 - 0.02 * k)); const tip = mcp + 3; set(mcp + 1, wr.x + x * size, wr.y - (1.0 + (reach - 1.0) * 0.4) * size); set(mcp + 2, wr.x + x * size, wr.y - (1.0 + (reach - 1.0) * 0.75) * size); set(tip, wr.x + x * size * (1 - 0.3 * c), wr.y - reach * size); });
  const tipPos = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  set(1, wr.x - 0.35 * size, wr.y - 0.35 * size); set(2, wr.x - 0.6 * size, wr.y - 0.7 * size); set(3, wr.x - 0.75 * size, wr.y - 0.95 * size);
  if (o.pinch) { const t = tipPos([0, 8, 12, 16, 20][o.pinch]); set(4, t.x, t.y); set(3, t.x - 12, t.y + 30); } else set(4, wr.x - 0.95 * size, wr.y - 1.25 * size);
  return { lm, w, h };
}
/** A synthetic face (478 landmarks, only the ones the game reads are set): `yaw` degrees (positive = towards the image-right) and `roll`. */
export function syntheticFace(o: { yaw?: number; roll?: number; yawAbs?: number | null } = {}): FacePose {
  const w = 640, h = 480; const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const cx = 320, cy = 240, half = 90, rad = Math.PI / 180; const yaw = (o.yaw ?? 0) * rad, roll = (o.roll ?? 0) * rad;
  const rot = (x: number, y: number) => ({ x: cx + x * Math.cos(roll) - y * Math.sin(roll), y: cy + x * Math.sin(roll) + y * Math.cos(roll) });
  const set = (i: number, x: number, y: number) => { const q = rot(x, y); lm[i] = { x: q.x / w, y: q.y / h }; };
  set(234, -half * Math.cos(yaw), 0); set(454, half * Math.cos(yaw), 0); set(1, Math.sin(yaw) * half * 0.95, 10);
  set(33, -half * 0.62 * Math.cos(yaw), -30); set(263, half * 0.62 * Math.cos(yaw), -30);
  return { lm, w, h, yawAbs: o.yawAbs === undefined ? Math.abs(o.yaw ?? 0) : o.yawAbs };
}
