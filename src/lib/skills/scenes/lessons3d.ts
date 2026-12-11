/**
 * 3D demonstrations made for the PNA Teacher lessons (movement and kinesiology topics): the Virtual Patient performs the movement
 * slowly with live read-outs. Keyed "lesson/<id>"; they are not Skills Lab atlas items, so they live apart from SCENES and are
 * found through `sceneFor` (scenes.ts). Pure data, no three.js import.
 */
import { P } from "../../virtual-patient/parts.ts";
import type { Scene } from "../scene-types.ts";
import { clamp01, ease, gaitParts, ramp, tri } from "./shared.ts";

type Parts = Parameters<typeof P>[1];
const base = { kind: "task" as const, hidePlinth: true, position: "standing" as const };
const r0 = (v: number) => Math.round(v);

/* ---------------- one gait cycle in slow motion ---------------- */
const PHASES: [number, string, string][] = [
  [0.1, "Loading response", "Heel strike, then the foot comes flat and the knee bends a little to absorb the shock"],
  [0.3, "Mid-stance", "The body passes over the planted foot; the other leg swings through"],
  [0.5, "Terminal stance", "The heel rises and the body moves ahead of the foot (push-off begins)"],
  [0.6, "Pre-swing", "Toe-off: the weight moves to the other leg and the knee starts to bend"],
  [0.73, "Initial swing", "The foot leaves the floor and the knee bends to clear it"],
  [0.87, "Mid-swing", "The leg swings forward under the body, the foot clearing the floor"],
  [1, "Terminal swing", "The knee straightens and the leg prepares for the next heel strike"],
];
const gaitCycle: Scene = {
  ...base,
  title: "One gait cycle, slow motion",
  loopMs: 12000,
  frame: { focus: "spine03", zoom: 4.2, view: [1, 0.12, 0.2], around: ["foot"] },
  root: (s, u) => ({ dz: -0.7 + 1.4 * u }),
  pose: (s, u) => P(s, gaitParts(u, { stride: 1 })),
  beats: PHASES.map(([to, chip, text]) => ({ to, chip, text })),
  hud: [
    { t: "stat", label: "Phase", value: (c) => (c.u < 0.6 ? "Stance (about 60%)" : "Swing (about 40%)"), tone: "cyan" },
    { t: "bar", label: "Gait cycle", unit: "%", min: 0, max: 100, value: (c) => c.u * 100, marks: [{ at: 60, label: "toe-off" }] },
  ],
  overlays: [
    { t: "beacon", at: "foot", label: "Heel strike", tone: "amber", when: [0, 0.07] },
    { t: "angle", vertex: "lowerleg01", a: "upperleg01", b: "foot", label: (c, d) => `Knee ${r0(180 - d)}°`, tone: "green", when: [0.5, 0.95] },
  ],
};

/* ---------------- scapulohumeral rhythm ---------------- */
const lift = (u: number) => ramp(u, 0.12, 0.62) * (1 - ramp(u, 0.78, 0.96));
const shoulderRhythm: Scene = {
  ...base,
  title: "Raising the arm: shoulder joint plus shoulder blade",
  planted: "toe3-1",
  loopMs: 12000,
  frame: { focus: "spine04", zoom: 2.6, view: [0.4, 0.15, -1], around: ["finger3-3>", "@nose"] },
  pose: (s, u) => P(s, { shoulder: { abd: 180 * lift(u) }, elbow: { flex: 4 }, "shoulder:o": { flex: 6 }, "elbow:o": { flex: 20 } }),
  beats: [
    { to: 0.12, text: "Stand with the arm by the side and watch from behind", chip: "Start" },
    { to: 0.62, text: "As the arm rises, two things move together: the humerus on the shoulder blade (glenohumeral) and the shoulder blade on the chest wall (scapulothoracic)", chip: "Raise" },
    { to: 0.78, text: "At full elevation about 120° comes from the joint and about 60° from the shoulder blade: roughly 2° at the joint for every 1° of blade rotation", chip: "Total 180°" },
    { to: 1, text: "Lowering reverses it. If the blade does not rotate (for example a stiff or weak scapula), the arm cannot reach overhead properly", chip: "Lower" },
  ],
  hud: [
    { t: "bar", label: "Arm elevation", unit: "°", min: 0, max: 180, value: (c) => 180 * lift(c.u) },
    { t: "stat", label: "Shoulder joint (2/3)", value: (c) => `${r0((120 * lift(c.u)))}°`, tone: "cyan", at: "tr" },
    { t: "stat", label: "Shoulder blade (1/3)", value: (c) => `${r0((60 * lift(c.u)))}°`, tone: "amber", at: "br" },
  ],
};

/* ---------------- screw-home mechanism ---------------- */
const kneeExt = (u: number) => 90 * (1 - ramp(u, 0.12, 0.62)) * (u < 0.7 ? 1 : 0) + 90 * ramp(u, 0.8, 0.97) * (u >= 0.7 ? 1 : 0);
const screwHome: Scene = {
  kind: "task",
  title: "Screw-home: the knee locks in the last 20 to 30 degrees",
  position: "sitting",
  hidePlinth: true,
  loopMs: 12000,
  frame: { focus: "knee", zoom: 2.4, view: [1, 0.05, 0.5], around: ["foot", "hip"] },
  pose: (s, u) => {
    const f = kneeExt(u);
    const rot = -10 * clamp01((30 - f) / 30);
    return P(s, { knee: { flex: f, rot }, hip: { flex: 90 }, "hip:o": { flex: 90 }, "knee:o": { flex: 90 } });
  },
  beats: [
    { to: 0.12, text: "Sit with the knee bent to 90°. The knee is mainly a hinge", chip: "Bent" },
    { to: 0.38, text: "Extend the knee (open chain): the tibia rolls and glides forward on the femur", chip: "Hinge" },
    { to: 0.62, text: "In the last 20 to 30° the tibia also rotates externally and the knee locks into its close-packed position", chip: "Screw-home" },
    { to: 0.8, text: "Locked: the ligaments are tight, so standing costs the muscles little effort", chip: "Locked" },
    { to: 1, text: "To bend from full extension, popliteus first unlocks the knee by rotating it the other way", chip: "Unlock" },
  ],
  hud: [
    { t: "bar", label: "Knee flexion", unit: "°", min: 0, max: 90, value: (c) => kneeExt(c.u) },
    { t: "stat", label: "Tibial rotation", value: (c) => `${r0(10 * clamp01((30 - kneeExt(c.u)) / 30))}° outwards`, sub: "last 20 to 30° only", tone: "amber" },
  ],
};

/* ---------------- lumbopelvic rhythm ---------------- */
const bend = (u: number) => ramp(u, 0.1, 0.6) * (1 - ramp(u, 0.7, 0.95));
const lumbar = (m: number) => 50 * ease(clamp01(m / 0.75));
const hips = (m: number) => 55 * ramp(m, 0.2, 1);
const lumbopelvic: Scene = {
  ...base,
  title: "Bending forward: lumbar spine and hips share the movement",
  planted: "toe3-1",
  loopMs: 12000,
  frame: { focus: "spine03", zoom: 3.4, view: [1, 0.1, 0.1], around: ["foot", "@nose"] },
  pose: (s, u) => {
    const m = bend(u);
    return P(s, { trunk: { flex: lumbar(m) }, hip: { flex: hips(m) }, "hip:o": { flex: hips(m) }, shoulder: { flex: 10 * m }, "shoulder:o": { flex: 10 * m } });
  },
  beats: [
    { to: 0.1, text: "Stand tall with straight knees", chip: "Upright" },
    { to: 0.6, text: "Bend forward: the lumbar spine flexes early, then the pelvis tips forward on the hips (hip flexion) and does more of the work", chip: "Bend" },
    { to: 0.7, text: "Total trunk movement is about 90 to 110°: about 40 to 60° from the lumbar spine and the rest from the hips", chip: "Total" },
    { to: 1, text: "Coming up, the hips extend first and the lumbar spine finishes. Tight hamstrings or stiff hips make the back flex more to reach the same depth", chip: "Return" },
  ],
  hud: [
    { t: "stat", label: "Lumbar spine", value: (c) => `${r0(lumbar(bend(c.u)))}°`, tone: "cyan", at: "tr" },
    { t: "stat", label: "Hips (pelvis)", value: (c) => `${r0(hips(bend(c.u)))}°`, tone: "amber", at: "br" },
    { t: "bar", label: "Total bend", unit: "°", min: 0, max: 110, value: (c) => lumbar(bend(c.u)) + hips(bend(c.u)) },
  ],
};

/* ---------------- ankle, hip and stepping strategies ---------------- */
const strat = (u: number) => (u < 0.34 ? 0 : u < 0.67 ? 1 : 2);
const balanceStrategies: Scene = {
  ...base,
  title: "Balance strategies: ankle, hip and step",
  planted: "toe3-1",
  plantedWhen: [[0, 0.7]],
  loopMs: 18000,
  frame: { focus: "spine03", zoom: 3.6, view: [1, 0.1, 0.3], around: ["foot", "@nose"] },
  root: (s, u) => ({ dz: 0.22 * ramp(u, 0.72, 0.8) }),
  pose: (s, u) => {
    const k = strat(u);
    if (k === 0) {
      const sway = Math.sin(u / 0.34 * Math.PI * 2);
      return P(s, { ankle: { flex: 5 * sway }, "ankle:o": { flex: 5 * sway }, trunk: { flex: 4 * sway }, shoulder: { flex: 8 }, "shoulder:o": { flex: 8 } });
    }
    if (k === 1) {
      const m = tri((u - 0.34) / 0.33, 1);
      return P(s, { hip: { flex: 28 * m }, "hip:o": { flex: 28 * m }, trunk: { flex: 14 * m }, shoulder: { flex: 25 * m }, "shoulder:o": { flex: 25 * m } });
    }
    const m = ramp(u, 0.7, 0.8) * (1 - ramp(u, 0.88, 0.97));
    return P(s, { "hip:o": { flex: 38 * m }, "knee:o": { flex: 30 * m }, trunk: { flex: 10 * (1 - ramp(u, 0.8, 0.9)) * ramp(u, 0.68, 0.74) }, shoulder: { abd: 25 * m }, "shoulder:o": { abd: 25 * m } });
  },
  beats: [
    { to: 0.34, text: "Ankle strategy: for a small, slow push on a firm floor the body sways like an inverted pendulum about the ankles (calf and tibialis anterior work)", chip: "Ankle" },
    { to: 0.67, text: "Hip strategy: for a larger, faster push, or a narrow or soft surface, the trunk bends at the hips to bring the centre of mass back", chip: "Hip" },
    { to: 1, text: "Stepping strategy: if the centre of mass leaves the base of support, one quick step makes a new base", chip: "Step" },
  ],
  hud: [{ t: "stat", label: "Strategy", value: (c) => ["Ankle: small, slow", "Hip: bigger, faster", "Step: COM leaves the base"][strat(c.u)], tone: "cyan" }],
};

export const lessonScenes: Record<string, Scene> = {
  "lesson/gait-cycle": gaitCycle,
  "lesson/shoulder-rhythm": shoulderRhythm,
  "lesson/screw-home": screwHome,
  "lesson/lumbopelvic-rhythm": lumbopelvic,
  "lesson/balance-strategies": balanceStrategies,
};
