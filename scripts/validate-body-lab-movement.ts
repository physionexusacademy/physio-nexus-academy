// Body Lab movement engine: made-up squats and single-leg stances with a KNOWN fault are measured and flagged correctly; good ones raise nothing.
import { analyseRom, analyseSingleLeg, analyseSquat } from "../src/lib/bodylab/analysis.ts";
import { CAUSES } from "../src/lib/bodylab/causes.ts";
import { FINDING_TEXT } from "../src/lib/bodylab/findings-text.ts";
import { LM, type Frame, type Landmark } from "../src/lib/formcheck/types.ts";

const W = 720, H = 1280;
const mk = (): Landmark[] => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.95 }));
const put = (lm: Landmark[], n: keyof typeof LM, x: number, y: number) => { lm[LM[n]] = { x: x / W, y: y / H, v: 0.95 }; };

/** Two squats in 8 s, front view. depth: how far the hips go down (px, out of ~460 leg length); valgus: knee inward px at the bottom; shift: hip sideways px; tilt: shoulder tilt deg */
function squat(o: { depth?: number; valgus?: number; shift?: number; tilt?: number; still?: boolean }): Frame[] {
  const out: Frame[] = [];
  for (let i = 0; i < 120; i++) {
    const k = o.still ? 0 : 0.5 - 0.5 * Math.cos((i / 60) * Math.PI * 2); // 0 standing .. 1 bottom
    const lm = mk();
    const hipY = 640 + (o.depth ?? 230) * k, hx = 360 + (o.shift ?? 0) * k;
    put(lm, "leftHip", hx - 60, hipY); put(lm, "rightHip", hx + 60, hipY);
    put(lm, "leftAnkle", 300, 1100); put(lm, "rightAnkle", 420, 1100);
    const kneeY = (hipY + 1100) / 2 - 20 * k;
    put(lm, "leftKnee", 300 - 0 + ((hx - 60) - 300) * 0.5 + (o.valgus ?? 0) * k, kneeY);
    put(lm, "rightKnee", 420 + ((hx + 60) - 420) * 0.5 - (o.valgus ?? 0) * k, kneeY);
    const ty = ((o.tilt ?? 0) * Math.PI) / 180;
    put(lm, "leftShoulder", 270, 340 + hipY - 640 - 90 * Math.sin(ty)); put(lm, "rightShoulder", 450, 340 + hipY - 640 + 90 * Math.sin(ty));
    out.push({ t: i * 66.7, w: W, h: H, lm, luma: 130 });
  }
  return out;
}
/** Standing on the left leg and lifting the right foot for `hold` seconds, hip line tilted by `tiltDeg` while up. */
function sls(o: { hold?: number; tiltDeg?: number; sway?: number }): Frame[] {
  const out: Frame[] = [];
  const hold = o.hold ?? 10;
  for (let i = 0; i < 180; i++) {
    const t = i / 15, up = t >= 1 && t < 1 + hold;
    const lm = mk();
    const tilt = up ? ((o.tiltDeg ?? 1) * Math.PI) / 180 : 0;
    const sw = up ? ((o.sway ?? 1) / 2) * Math.sin(t * 3) * (Math.PI / 180) : 0;
    put(lm, "leftHip", 360 - 60 * Math.cos(tilt), 640 - 60 * Math.sin(tilt)); put(lm, "rightHip", 360 + 60 * Math.cos(tilt), 640 + 60 * Math.sin(tilt));
    put(lm, "leftShoulder", 360 + Math.sin(sw) * 300 - 90, 340); put(lm, "rightShoulder", 360 + Math.sin(sw) * 300 + 90, 340);
    put(lm, "leftKnee", 300, 860); put(lm, "rightKnee", 420, up ? 800 : 860);
    put(lm, "leftAnkle", 300, 1100); put(lm, "rightAnkle", 420, up ? 980 : 1100);
    out.push({ t: i * 66.7, w: W, h: H, lm, luma: 130 });
  }
  return out;
}

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
const val = (r: ReturnType<typeof analyseSquat>, id: string) => r.findings.find((f) => f.id === id)?.value;

const good = analyseSquat(squat({}), "front");
check(good.ok, "a clean squat is readable");
check(good.faults.length === 0, `a clean squat must raise nothing, got ${good.faults.join(",")}`);
check((val(good, "squatDepth") ?? 0) > 38, `depth near 50 for a parallel squat, got ${val(good, "squatDepth")}`);

const valgus = analyseSquat(squat({ valgus: 55 }), "front");
check(valgus.faults.includes("kneeValgus"), `knees collapsing inward must be flagged (got ${valgus.faults.join(",")})`);
check(!analyseSquat(squat({ valgus: 0 }), "front").faults.includes("kneeValgus"), "straight knees must not be flagged");

check(analyseSquat(squat({ shift: 70 }), "front").faults.includes("hipShift"), "a sideways hip shift must be flagged");
check(analyseSquat(squat({ depth: 90 }), "front").faults.includes("squatShallow"), "a shallow squat must be noted");
check(analyseSquat(squat({ tilt: 12 }), "front").faults.includes("squatShoulderTilt"), "tilted shoulders must be flagged");
check(analyseSquat(squat({ still: true }), "front").reason === "no_movement", "standing still is refused with the reason");

const ok1 = analyseSingleLeg(sls({ hold: 12 }));
check(ok1.ok && ok1.faults.length === 0, `a steady 12 s single-leg stance must raise nothing, got ${ok1.faults.join(",")}`);
const hold = ok1.findings.find((f) => f.id === "holdSeconds");
check(!!hold && Math.abs(hold.value - 12) < 1.5, `hold time near 12 s, got ${hold?.value}`);
check(analyseSingleLeg(sls({ hold: 3 })).faults.includes("holdShort"), "a 3 s hold must be flagged as short");
check(analyseSingleLeg(sls({ tiltDeg: 11 })).faults.includes("pelvicDrop"), "an 11 degree pelvic drop on one leg must be flagged");
check(analyseSingleLeg(squat({ still: true })).reason === "no_movement", "no raised foot is refused");

for (const id of ["squatDepth", "kneeValgus", "hipShift", "squatShoulderTilt", "squatLean", "holdSeconds", "pelvicDrop", "stanceSway"]) check(!!FINDING_TEXT[id], `${id} has labels in both languages`);
for (const id of ["squatShallow", "kneeValgus", "hipShift", "squatShoulderTilt", "squatLean", "holdShort", "pelvicDrop", "stanceSway"]) check(!!CAUSES[id], `${id} has a cause entry`);

// range of motion: a knee bent to a known angle is read back near that angle and compared with the usual range
function kneeBend(maxDeg: number): Frame[] {
  const out: Frame[] = [];
  for (let i = 0; i < 120; i++) {
    const k = 0.5 - 0.5 * Math.cos((i / 60) * Math.PI * 2);
    const a = (maxDeg * k * Math.PI) / 180; // shank rotated back by a
    const lm = mk();
    put(lm, "rightHip", 360, 640); put(lm, "rightKnee", 360, 1000); put(lm, "rightAnkle", 360 - 360 * Math.sin(a), 1000 + 360 * Math.cos(a));
    put(lm, "leftHip", 340, 640); put(lm, "leftKnee", 340, 1000); put(lm, "leftAnkle", 340, 1360);
    for (const n of ["leftShoulder", "rightShoulder"] as const) put(lm, n, 350, 340);
    out.push({ t: i * 66.7, w: W, h: H, lm, luma: 130 });
  }
  return out;
}
const full = analyseRom(kneeBend(130), "knee", "right");
const fullV = full.findings.find((f) => f.id === "rom_knee")?.value ?? 0;
check(full.ok && Math.abs(fullV - 130) < 8, `a 130 degree knee bend is read near 130, got ${fullV}`);
check(full.faults.length === 0, "a near-full knee bend raises nothing");
const stiff = analyseRom(kneeBend(80), "knee", "right");
check(stiff.faults.includes("rom_knee"), "an 80 degree knee bend is flagged as limited");
check(analyseRom(kneeBend(2), "knee", "right").reason === "no_movement", "no movement is refused");
for (const id of ["rom_knee", "rom_elbow", "rom_shoulderAbd", "rom_shoulderFlex", "rom_hip", "rom_trunk", "romPct"]) check(!!FINDING_TEXT[id], `${id} has labels`);
for (const id of ["rom_knee", "rom_elbow", "rom_shoulderAbd", "rom_shoulderFlex", "rom_hip", "rom_trunk"]) check(!!CAUSES[id], `${id} has a cause entry`);
if (problems.length) { console.error("Body Lab movement validation failed:\n - " + problems.join("\n - ")); process.exit(1); }
console.log("Body Lab movement OK: squat knee, shift, depth and shoulder faults and single-leg hold, pelvic drop are found; clean movements raise nothing; non-movements are refused.");
