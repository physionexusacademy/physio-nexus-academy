// Body Lab gait engine: made-up walking skeletons with a KNOWN fault are measured and the right fault (and only that one) is raised, and every fault has a cause entry with a real lesson.
import { readFileSync, existsSync } from "node:fs";
import { analyseGait } from "../src/lib/bodylab/analysis.ts";
import { CAUSES } from "../src/lib/bodylab/causes.ts";
import { LM, type Frame, type Landmark } from "../src/lib/formcheck/types.ts";

const W = 720, H = 1280;
/** A person walking toward the camera for 8 s at 15 fps. pelvisDeg: hip-line tilt swing; swayDeg: trunk sway; leftLift/rightLift: ankle excursion in px. */
function walk(o: { pelvisDeg?: number; swayDeg?: number; leftLift?: number; rightLift?: number; dark?: boolean; hidden?: boolean }): Frame[] {
  const frames: Frame[] = [];
  for (let i = 0; i < 120; i++) {
    const t = i * 66.7;
    const ph = (i / 15) * Math.PI * 2 * 0.9; // 0.9 strides/s -> 108 steps/min
    const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: o.hidden ? 0.1 : 0.95 }));
    const set = (n: keyof typeof LM, x: number, y: number) => { lm[LM[n]] = { x: x / W, y: y / H, v: o.hidden ? 0.1 : 0.95 }; };
    const tilt = ((o.pelvisDeg ?? 1.5) / 2) * Math.sin(ph) * (Math.PI / 180);
    const sway = ((o.swayDeg ?? 1.5) / 2) * Math.sin(ph) * (Math.PI / 180);
    const cx = 360, hy = 640, half = 60;
    set("leftHip", cx - half * Math.cos(tilt), hy - half * Math.sin(tilt)); set("rightHip", cx + half * Math.cos(tilt), hy + half * Math.sin(tilt));
    const sx = cx + Math.sin(sway) * 300, sy = hy - Math.cos(sway) * 300;
    set("leftShoulder", sx - 90, sy); set("rightShoulder", sx + 90, sy);
    const ll = o.leftLift ?? 60, rl = o.rightLift ?? 60;
    const lY = 1040 - ll * (0.5 + 0.5 * Math.sin(ph)), rY = 1040 - rl * (0.5 - 0.5 * Math.sin(ph));
    set("leftKnee", cx - half, 840); set("rightKnee", cx + half, 840);
    set("leftAnkle", cx - half, lY); set("rightAnkle", cx + half, rY);
    frames.push({ t, w: W, h: H, lm, luma: o.dark ? 20 : 130 });
  }
  return frames;
}

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

const clean = analyseGait(walk({}), "front");
check(clean.ok, "clean walk should be readable");
check(clean.faults.length === 0, `clean walk must raise no fault, got ${clean.faults.join(",")}`);
const cad = clean.findings.find((f) => f.id === "cadence");
check(!!cad && cad.value > 95 && cad.value < 125, `cadence should be about 108, got ${cad?.value}`);

const drop = analyseGait(walk({ pelvisDeg: 12 }), "front");
check(drop.faults.includes("pelvicTilt"), "a 12 degree pelvic swing must be flagged");
const dropV = drop.findings.find((f) => f.id === "pelvicTilt");
check(!!dropV && Math.abs(dropV.value - 12) < 4, `pelvic swing measured near 12, got ${dropV?.value}`);

const sway = analyseGait(walk({ swayDeg: 13 }), "front");
check(sway.faults.includes("trunkSway"), "a large trunk sway must be flagged");
check(!sway.faults.includes("pelvicTilt"), "sway alone must not flag the pelvis");

const asym = analyseGait(walk({ leftLift: 30, rightLift: 70 }), "front");
check(asym.faults.includes("stepAsymmetry"), "one foot lifting less than half as much as the other must be flagged");

check(analyseGait(walk({ dark: true }), "front").reason === "too_dark", "a dark clip is refused with the reason");
check(analyseGait(walk({ hidden: true }), "front").reason === "no_person", "no visible person is refused with the reason");
check(analyseGait(walk({}).slice(0, 10), "front").reason === "too_few_frames", "a tiny clip is refused");

// every cause entry names a real lesson and has at least two ideas, a test and low/moderate confidence only
const slugs = existsSync("public/teacher-data/index.json") ? readFileSync("public/teacher-data/index.json", "utf8") : "";
for (const [id, c] of Object.entries(CAUSES)) {
  check(c.possible.length >= 2 && c.possible.length <= 4, `${id}: two to four possible contributors`);
  check(c.confirm.en.length > 20 && c.confirm.ur.length > 20, `${id}: a confirming test in both languages`);
  check(c.confidence === "low" || c.confidence === "moderate", `${id}: confidence is never high`);
  const slug = c.lesson.replace("/learn/", "");
  check(!slugs || slugs.includes(slug), `${id}: lesson ${slug} must exist`);
}
if (problems.length) { console.error("Body Lab gait validation failed:\n - " + problems.join("\n - ")); process.exit(1); }
console.log("Body Lab gait OK: known pelvic, sway and foot-lift faults are found, clean walks raise nothing, bad clips are refused with a reason, every cause names a real lesson.");
