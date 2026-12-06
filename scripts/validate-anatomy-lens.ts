import fs from "node:fs";
import { LENS_REGIONS } from "../src/lib/anatomy-lens/lens-regions.ts";
import { CONDITION_TITLES } from "../src/lib/anatomy-lens/condition-titles.ts";
import { DESCRIPTIONS, describe } from "../src/lib/anatomy-lens/descriptions.ts";
import { GROUP_KEYS, groupOf } from "../src/lib/anatomy-lens/groups.ts";
import { tapsFromLandmarks } from "../src/components/anatomy-lens/pose-fit.ts";
import { CONF_TEXT, MIN_CONF, cmPerPx, confidenceLevel, errorCm, errorStats, sortNear, triDepth, triDist, validationCsv, type ValRow } from "../src/components/anatomy-lens/clinical.ts";
import { partsOf } from "../src/components/anatomy-lens/body-parts.ts";
import { warpPoint, type WarpSpec } from "../src/components/anatomy-lens/limb-warp.ts";
import { acrossDistance, allCandidates, chainWidths, forearmElbow, handCandidate, headCandidate, limbWidth, poseCandidates, tapsFromHand } from "../src/components/anatomy-lens/auto-part.ts";

/**
 * The Anatomy Lens: real 3D anatomy (BodyParts3D, CC BY 4.0) drawn on the person's own photo. Checks that every model file and every part the page asks for exists, the body points
 * the photo is lined up with are there, every muscle/ligament/tendon has a plain explanation, the body-finder's mapping is right, the credit is shown, the photo never leaves the
 * phone, and the heavy code stays out of the first load.
 */
const read = (f: string) => fs.readFileSync(f, "utf8");
let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks++; if (!c) failures.push(m); };

const DIR = "public/anatomy-lens/models";
type Part = { f: number; n: string; k: string; l: string; t: string; s: string };
const index = JSON.parse(read(`${DIR}/regions.json`)) as { credit: string; points: Record<string, Record<string, number[]>>; regions: Record<string, { files: string[]; parts: Part[] }> };

ok(/CC BY 4\.0/.test(index.credit) && /BodyParts3D/.test(index.credit) && /Database Center for Life Science/.test(index.credit), "the credit names BodyParts3D, its owner and CC BY 4.0");
const MODELS = ["head-neck", "shoulder", "spine-trunk", "elbow-forearm", "wrist-hand", "hip-pelvis", "knee", "ankle-foot"];
ok(MODELS.every((m) => !!index.regions[m]), "all eight model sets are in the index");

// the glTF files: real binaries, sensible size, and every part's node is in them
const nodeNames = new Map<string, Set<string>>();
function glbNodes(file: string): Set<string> {
  if (nodeNames.has(file)) return nodeNames.get(file)!;
  const buf = fs.readFileSync(`${DIR}/${file}`);
  ok(buf.toString("ascii", 0, 4) === "glTF", `${file} is a glTF binary`);
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + len)) as { nodes: { name?: string; mesh?: number }[] };
  const set = new Set(json.nodes.filter((n) => n.mesh !== undefined && n.name).map((n) => n.name as string));
  nodeNames.set(file, set);
  ok(buf.length < 5_000_000, `${file} is under 5 MB`);
  return set;
}
const SENSITIVE = /prostate|uterus|vagin|penis|testi|ovar|scrot|genital|breast|bladder|rectum|anus|vulva|nipple/i;
const TYPES = new Set(["bone", "muscle", "ligament", "tendon", "joint"]);
let totalParts = 0;
for (const [rid, r] of Object.entries(index.regions)) {
  ok(r.parts.some((p) => p.t === "bone"), `${rid}: has bones`);
  ok(r.parts.some((p) => p.t === "muscle") || rid === "head-neck", `${rid}: has muscles`);
  for (const f of r.files) ok(fs.existsSync(`${DIR}/${f}`), `${rid}: file ${f} exists`);
  for (const p of r.parts) {
    totalParts++;
    ok(r.files[p.f] !== undefined && glbNodes(r.files[p.f]).has(p.n), `${rid}: part ${p.n} is not in ${r.files[p.f]}`);
    ok(TYPES.has(p.t) && ["left", "right", "mid"].includes(p.s), `${rid}: part ${p.n} has a kind and a side`);
    ok(!SENSITIVE.test(p.l) && !SENSITIVE.test(p.k), `${rid}: ${p.l} is an organ the tool must not show`);
    ok(p.l.length > 2 && p.k.length > 2, `${rid}: part ${p.n} has a name`);
  }
}
ok(totalParts > 400, "the parts of every region are listed");

// the body points
const need = ["shoulder", "elbow", "wrist", "fingertip", "hip", "knee", "ankle", "bigtoe"];
for (const side of ["left", "right"]) for (const k of need) ok((index.points[side]?.[k] ?? []).length === 3 && index.points[side][k].every(Number.isFinite), `points.${side}.${k}`);
for (const k of ["c7", "l5", "headtop", "chin"]) ok((index.points.mid?.[k] ?? []).length === 3, `points.mid.${k}`);
ok(index.points.left.shoulder[0] > 0.05 && index.points.right.shoulder[0] < -0.05, "the person's left is +x");
ok(index.points.left.hip[1] < index.points.left.shoulder[1] && index.points.left.knee[1] < index.points.left.hip[1] && index.points.left.ankle[1] < index.points.left.knee[1], "joints run down the body in order");
ok(index.points.mid.headtop[1] > index.points.mid.chin[1] && index.points.mid.chin[1] > index.points.mid.c7[1] - 0.12, "the head points are above the neck points");

// the regions the page offers
ok(LENS_REGIONS.length === 10 && new Set(LENS_REGIONS.map((r) => r.id)).size === 10, "ten parts of the body");
for (const r of LENS_REGIONS) {
  ok(!!index.regions[r.model], `${r.id}: model ${r.model} exists`);
  ok(r.name.en && r.name.ur && r.blurb.en && r.blurb.ur, `${r.id}: names in both languages`);
  ok(r.spots.length >= 1 && r.spots.every((s) => s.x > 0 && s.x < 100 && s.y > 0 && s.y < 100), `${r.id}: a tap spot on the body map`);
  for (const t of r.taps) {
    const [group, key] = t.point.includes(".") ? t.point.split(".") : ["left", t.point];
    ok(!!index.points[group]?.[key] && (!r.sided || !!index.points.right[key] || group === "mid"), `${r.id}: tap point ${t.point} exists`);
    ok(t.say.en.length > 10 && t.say.ur.length > 10, `${r.id}: the tap is explained in both languages`);
  }
  ok(r.problems.length >= 3, `${r.id}: at least three condition links`);
  for (const slug of r.problems) ok(fs.existsSync(`public/conditions-data/${slug}.json`) && !!CONDITION_TITLES[slug], `${r.id}: condition ${slug} exists and has a name`);
  if (r.pose) for (const list of r.pose) ok(list.every((i) => Number.isInteger(i) && i >= 0 && i <= 32), `${r.id}: pose numbers are valid`);
}

// every muscle, ligament and tendon the model shows is explained in plain words, in both languages
const slugs = new Map<string, string>();
for (const r of Object.values(index.regions)) for (const p of r.parts) if (["muscle", "ligament", "tendon"].includes(p.t)) slugs.set(p.k, p.t);
for (const [slug, type] of slugs) {
  ok(!!DESCRIPTIONS[slug], `no explanation for ${type} ${slug}`);
  const d = describe(slug, type);
  ok(d.en.length > 20 && d.ur.length > 20, `${slug}: explained in both languages`);
}
for (const k of GROUP_KEYS) ok(!!DESCRIPTIONS[k], `no explanation for the group ${k}`);
for (const t of ["bone", "joint", "nerve", "vessel"]) ok(describe("whatever", t).en.length > 20, `a plain line for ${t}`);

// groups
ok(groupOf("first-metacarpal-bone", "x").k === "g-metacarpals" && groupOf("distal-phalanx-of-middle-finger", "x").k === "g-finger-bones" && groupOf("third-rib", "x").k === "g-ribs" && groupOf("fifth-lumbar-vertebra", "x").k === "g-lumbar-vertebrae" && groupOf("scaphoid", "Scaphoid").k === "scaphoid", "similar small structures are named together, others keep their name");
ok(groupOf("atlas", "Atlas").k === "atlas" && groupOf("axis", "Axis").k === "axis", "the atlas and axis keep their own names");

// the body-finder's mapping (BlazePose numbers; the right limb is the left number + 1)
const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.99 }));
lm[13] = { x: 0.3, y: 0.4, v: 0.99 }; lm[15] = { x: 0.2, y: 0.6, v: 0.99 }; lm[14] = { x: 0.7, y: 0.4, v: 0.99 }; lm[16] = { x: 0.8, y: 0.6, v: 0.99 };
const elbow = LENS_REGIONS.find((r) => r.id === "elbow")!;
const left = tapsFromLandmarks(lm, elbow.pose!, true, "left", 1000, 500);
const right = tapsFromLandmarks(lm, elbow.pose!, true, "right", 1000, 500);
ok(left && Math.abs(left[0].x - 300) < 1 && Math.abs(left[1].y - 300) < 1, "the left elbow and wrist are found at the right place in pixels");
ok(right && Math.abs(right[0].x - 700) < 1 && Math.abs(right[1].x - 800) < 1, "the right limb uses the next numbers");
lm[15].v = 0.2;
ok(tapsFromLandmarks(lm, elbow.pose!, true, "left", 1000, 500) === null, "a joint that is not seen well is not used");
lm[15] = { x: 1.4, y: 0.6, v: 0.99 };
ok(tapsFromLandmarks(lm, elbow.pose!, true, "left", 1000, 500) === null, "a joint outside the picture is not used");
const trunk = LENS_REGIONS.find((r) => r.id === "chest")!;
const lm2 = Array.from({ length: 33 }, (_, i) => ({ x: i % 2 ? 0.6 : 0.4, y: i < 20 ? 0.3 : 0.6, v: 0.99 }));
const mid = tapsFromLandmarks(lm2, trunk.pose!, false, "left", 100, 100);
ok(mid && Math.abs(mid[0].x - 50) < 1.5 && Math.abs(mid[0].y - 30) < 1, "the trunk uses the middle of the two shoulders and of the two hips");

// choosing the part by itself, and which face of it the camera sees
type LmT = { x: number; y: number; v: number };
const blank = (): LmT[] => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0 }));
const mk = (set: Record<number, [number, number]>): LmT[] => { const l = blank(); for (const [i, [x, y]] of Object.entries(set)) l[Number(i)] = { x, y, v: 0.99 }; return l; };
const standing: Record<number, [number, number]> = { 11: [0.6, 0.25], 12: [0.4, 0.25], 23: [0.57, 0.55], 24: [0.43, 0.55], 13: [0.68, 0.38], 14: [0.32, 0.38], 15: [0.72, 0.5], 16: [0.28, 0.5], 25: [0.58, 0.75], 26: [0.42, 0.75], 27: [0.58, 0.92], 28: [0.42, 0.92], 29: [0.57, 0.95], 31: [0.62, 0.96], 30: [0.43, 0.95], 32: [0.38, 0.96] };
const facing = mk({ ...standing, 0: [0.5, 0.12], 2: [0.48, 0.11], 5: [0.52, 0.11], 7: [0.45, 0.12], 8: [0.55, 0.12], 9: [0.49, 0.14], 10: [0.51, 0.14] });
const cands = poseCandidates(facing, 600, 1000);
ok(cands.length >= 5 && cands[0].regionId === "chest" && cands[0].view === "front", "a person who faces the camera: the chest first, from the front");
ok(cands[0].pairs.length === 4 && cands[0].pairs.map((p) => p.point).join() === "left.shoulder,right.shoulder,left.hip,right.hip", "the trunk is matched with both shoulders and both hips");
const ids = new Set(cands.map((c) => c.regionId));
ok(["chest", "shoulder", "elbow", "hip", "knee", "ankle-foot", "jaw-head"].every((r) => ids.has(r)), "every part whose joints are seen is a candidate");
ok(cands.find((c) => c.regionId === "ankle-foot")!.pairs.length === 3, "the foot is matched with the ankle, the heel and the toe");
const away = poseCandidates(mk({ ...standing, 11: [0.4, 0.25], 12: [0.6, 0.25], 23: [0.43, 0.55], 24: [0.57, 0.55] }), 600, 1000);
ok(away[0].regionId === "back" && away[0].view === "back" && away.every((c) => c.view === "back"), "a person with their back to the camera (the left shoulder on the left of the picture): the back, seen from behind");
ok(!away.some((c) => c.regionId === "jaw-head"), "the head is offered only from the front");
const swapped = poseCandidates(mk({ ...standing, 11: [0.4, 0.25], 12: [0.6, 0.25], 23: [0.43, 0.55], 24: [0.57, 0.55], 0: [0.5, 0.12], 2: [0.48, 0.11], 5: [0.52, 0.11] }), 600, 1000);
ok(swapped[0].view === "front" && swapped[0].pairs[0].point === "left.shoulder" && Math.abs(swapped[0].pairs[0].px.x - 360) < 1, "a face to the camera with the model's two sides swapped is still the front, and the sides are put right");
const sideOn = mk({ 0: [0.4, 0.12], 11: [0.5, 0.25], 12: [0.51, 0.25], 23: [0.5, 0.55], 24: [0.51, 0.55], 25: [0.52, 0.75], 27: [0.52, 0.92], 29: [0.55, 0.95], 31: [0.46, 0.96], 13: [0.52, 0.4], 15: [0.5, 0.52] });
const sc = poseCandidates(sideOn, 600, 1000);
ok(sc[0].view === "left" && sc.every((c) => c.view === "left") && sc.some((c) => c.regionId === "back") && !sc.some((c) => c.side === "right" && ["shoulder", "elbow", "hip", "knee", "ankle-foot"].includes(c.regionId)), "a person who looks toward the left of the picture, side-on: their left side, and only the near limbs");
const sr = poseCandidates(sideOn.map((p, i) => (i === 0 ? { x: 0.62, y: 0.12, v: 0.99 } : p)), 600, 1000);
ok(sr.length > 0 && sr[0].view === "right", "looking toward the right of the picture: their right side");
const legOnly = poseCandidates(mk({ 25: [0.5, 0.4], 27: [0.5, 0.8] }), 600, 1000);
const legIds = new Set(legOnly.map((c) => c.regionId));
ok(legIds.has("knee") && !legIds.has("chest") && !legIds.has("shoulder") && legOnly.every((c) => c.view === "front"), "only a leg in the picture gives only the knee");
const face = mk({ 2: [0.45, 0.4], 5: [0.55, 0.4], 9: [0.47, 0.55], 10: [0.53, 0.55] });
const head = headCandidate(face, 1000, 1000);
ok(head && head.regionId === "jaw-head" && head.taps[0].y < 400 && head.taps[1].y > 400 && Math.abs(head.taps[0].x - 500) < 1, "the head is found from the face points, the top above the eyes and the chin below");

// a person lying down (on their back, face down, on a side) or leaning is read like one who stands: the view comes from the person's own trunk, not from the picture's up and down
const turnBody = (l: LmT[], deg: number) => l.map((p) => { const a = (deg * Math.PI) / 180, x = (p.x - 0.5) * 1000, y = (p.y - 0.5) * 1000; return { x: 0.5 + (x * Math.cos(a) - y * Math.sin(a)) / 1000, y: 0.5 + (x * Math.sin(a) + y * Math.cos(a)) / 1000, v: p.v }; });
const standFront = mk({ ...standing, 0: [0.5, 0.12], 2: [0.48, 0.11], 5: [0.52, 0.11] });
const standBack = mk({ ...standing, 11: [0.4, 0.25], 12: [0.6, 0.25], 23: [0.43, 0.55], 24: [0.57, 0.55] });
for (const deg of [0, 30, 90, 180, -90, -135]) {
  const f = poseCandidates(turnBody(standFront.map((p) => ({ ...p, x: 0.3 + p.x * 0.4, y: 0.3 + p.y * 0.4 })), deg), 1000, 1000);
  const b = poseCandidates(turnBody(standBack.map((p) => ({ ...p, x: 0.3 + p.x * 0.4, y: 0.3 + p.y * 0.4 })), deg), 1000, 1000);
  ok(f.length > 0 && f[0].regionId === "chest" && f[0].view === "front", `a person facing the camera, turned ${deg} degrees in the picture (lying down): still the front`);
  ok(b.length > 0 && b[0].regionId === "back" && b[0].view === "back", `a person with their back to the camera, turned ${deg} degrees in the picture (lying face down): still the back`);
}

// the whole body at once: every part the camera finds becomes one part of the body, each limb from its longest line of joints
const wholeFront = partsOf(poseCandidates(facing, 600, 1000));
const keys = wholeFront.map((p) => p.key).sort().join();
ok(keys === "arm-left,arm-right,head,leg-left,leg-right,trunk", "a whole person facing the camera is six parts: head, trunk, two arms, two legs");
ok(wholeFront.find((p) => p.key === "arm-left")!.chain!.nodes.map((n) => n.point).join() === "shoulder,elbow,wrist" && wholeFront.find((p) => p.key === "leg-right")!.chain!.nodes.map((n) => n.point).join() === "hip,knee,ankle,bigtoe", "an arm is a line shoulder-elbow-wrist and a leg hip-knee-ankle-toe");
ok(wholeFront.find((p) => p.key === "trunk")!.pairs.length === 4 && wholeFront.every((p) => p.view === "front"), "the trunk is matched at four points and every part is seen from the front");
const wholeBack = partsOf(poseCandidates(standBack, 600, 1000));
ok(!wholeBack.some((p) => p.key === "head") && wholeBack.every((p) => p.view === "back") && wholeBack.length === 5, "from behind: five parts (no head), all seen from the back");
const lying = partsOf(poseCandidates(turnBody(facing.map((p) => ({ ...p, x: 0.3 + p.x * 0.4, y: 0.3 + p.y * 0.4 })), 90), 1000, 1000));
ok(lying.length >= 5 && lying.every((p) => p.view === "front"), "a person lying on their back (the picture turned a quarter) is the same six parts from the front");
ok(partsOf([]).length === 0, "nothing found, no parts");

// the hand: which hand, and whether the palm or the back of the hand faces the camera
const handLm = (indexRight: boolean) => { const h = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 })); h[0] = { x: 0.5, y: 0.85 }; h[12] = { x: 0.5, y: 0.35 }; h[5] = { x: indexRight ? 0.6 : 0.4, y: 0.6 }; h[17] = { x: indexRight ? 0.4 : 0.6, y: 0.62 }; h[9] = { x: 0.5, y: 0.58 }; return h; };
const rp = handCandidate(handLm(true), "Right", 800, 600);      // a right hand with the index knuckle to the right (fingers up) = the palm to the camera
ok(rp && rp.side === "right" && rp.view === "front", "a right hand, index finger to the right (fingers up): the palm faces the camera");
ok(handCandidate(handLm(false), "Right", 800, 600)?.view === "back", "the same right hand with the index finger to the left: the back of the hand");
ok(handCandidate(handLm(false), "Left", 800, 600)?.side === "left" && handCandidate(handLm(false), "Left", 800, 600)?.view === "front", "a left hand, index finger to the left: the palm");
ok(handCandidate(handLm(true), "Left", 800, 600)?.view === "back", "a left hand, index finger to the right: the back of the hand");
ok(rp!.pairs.length === 9 && rp!.pairs[0].point === "wrist" && rp!.pairs.some((p) => p.point === "mcp2") && rp!.pairs.some((p) => p.point === "mcp5"), "the hand is matched at the wrist, three knuckles and the five fingertips");
ok(tapsFromHand(handLm(true).map((p, i) => (i === 12 ? { x: 0.5, y: 0.83 } : p)), 800, 600) === null, "a hand that is too small in the picture is not used");
ok(handCandidate(handLm(true).map((p, i) => (i === 3 ? { x: 1.4, y: 0.5 } : p)), "Right", 800, 600) === null, "a hand that leaves the picture is not used");
ok(allCandidates(cands, rp)[0].regionId === "wrist-hand", "a clearly seen hand is chosen before the body");
ok(fs.statSync("public/formcheck/models/hand_landmarker.task").size > 1_000_000 && fs.statSync("public/formcheck/models/selfie_segmenter.tflite").size > 100_000, "the hand model and the silhouette model are in the site files");
const livePage = read("src/app/anatomy-lens/AnatomyLens.tsx");
ok(/openCamera/.test(livePage) && !/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB/.test(livePage.replace(/fetch\(MODELS|loadIndex = \(\) => \(indexPromise \?\?= fetch\(MODELS \+ "regions.json"\)/g, "")), "the live camera is read on the phone; nothing is sent or stored");
const idx = JSON.parse(fs.readFileSync("public/anatomy-lens/models/regions.json", "utf8")).points;
for (const sd of ["left", "right"]) ok(["wrist", "mcp2", "mcp3", "mcp5", "thumbtip", "indextip", "fingertip", "ringtip", "pinkytip", "heel", "bigtoe", "ankle", "knee", "hip", "shoulder", "elbow"].every((k) => Array.isArray(idx[sd][k]) && idx[sd][k].length === 3), `the ${sd} side has every point the lining-up needs`);
ok(idx.left.mcp2[0] > idx.left.mcp5[0] && idx.right.mcp2[0] < idx.right.mcp5[0], "the index knuckle lies toward the thumb and the little one away from it, on both hands");

// the width of a limb from the silhouette mask, and of a hand / trunk from its joints
const MW = 200, MH = 200;
const band = (x0: number, x1: number) => { const m = new Float32Array(MW * MH); for (let y = 0; y < MH; y++) for (let x = x0; x < x1; x++) m[y * MW + x] = 1; return m; };
const wLimb = limbWidth(band(80, 120), MW, MH, { x: 100, y: 40 }, { x: 100, y: 160 });
ok(wLimb !== null && Math.abs(wLimb - 40) <= 2, "a 40 px wide limb is measured as 40 px wide across its line");
const tilted = (() => { const m = new Float32Array(MW * MH); for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (Math.abs((x - 100) - (y - 100)) * Math.SQRT1_2 <= 15) m[y * MW + x] = 1; return m; })();
const wTilt = limbWidth(tilted, MW, MH, { x: 70, y: 70 }, { x: 130, y: 130 });
ok(wTilt !== null && Math.abs(wTilt - 31) <= 3, "the width is measured across the limb's own line, whatever way it leans");
ok(limbWidth(band(0, 200), MW, MH, { x: 100, y: 40 }, { x: 100, y: 160 }) === null, "a width that runs on to the edge (the body behind the limb) is not taken for the limb");
ok(limbWidth(band(10, 30), MW, MH, { x: 100, y: 40 }, { x: 100, y: 160 }) === null, "a line outside the person gives no width");
ok(Math.abs(acrossDistance({ x: 0, y: 100 }, { x: 0, y: 0 }, { x: 10, y: 50 }, { x: 40, y: 80 }) - 30) < 1e-9, "a distance across a vertical line is the sideways part of it");
ok(rp!.across!.axis.join() === "wrist,mcp3" && rp!.across!.joints![0].a === "mcp2" && rp!.across!.joints![0].img > 0, "the hand carries the width of its palm (knuckle to knuckle) for the lining-up");
const tr = poseCandidates(facing, 600, 1000)[0];
ok(tr.across && tr.across.joints!.length === 2 && tr.across.joints![0].img > 100 && tr.across.joints![1].img > 50, "the trunk carries its shoulder width and hip width");
const arm = poseCandidates(facing, 600, 1000).find((c) => c.regionId === "elbow")!;
ok(arm.across && !arm.across.joints && arm.across.axis.join() === "elbow,wrist", "a limb waits for the silhouette width (the segmentation) of the segment between its two joints");
ok(!poseCandidates(facing, 600, 1000).find((c) => c.regionId === "ankle-foot")!.across, "the foot has no width measure (the picture does not give one)");

// the limb warp: the anatomy follows a bending limb
const rest: WarpSpec["rest"] = [[0, 0], [0, -1], [0, -2]];            // a straight arm hanging down, metres
const same: WarpSpec = { rest, target: rest, k: [1, 1, 1] };
const near = (a: [number, number], b: [number, number], e = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < e;
ok(near(warpPoint([0.1, -0.7], same), [0.1, -0.7]) && near(warpPoint([-0.2, -1.6], same), [-0.2, -1.6]), "a limb that is as the standard model gets no change");
const moved: WarpSpec = { rest, target: rest.map(([x, y]) => [x + 5, y + 3] as [number, number]), k: [1, 1, 1] };
ok(near(warpPoint([0.1, -0.7], moved), [5.1, 2.3]), "a limb moved in the picture moves the anatomy with it");
const bent: WarpSpec = { rest, target: [[0, 0], [0, -1], [1, -1]], k: [1, 1, 1] };   // the forearm turned to point sideways at the elbow
ok(near(warpPoint([0, -1.5], bent), [0.5, -1]), "a point on the forearm's line goes onto the person's bent forearm");
ok(near(warpPoint([0, -0.5], bent), [0, -0.5]), "the upper arm is unchanged");
const side = warpPoint([0.1, -1.5], bent);
ok(Math.abs(side[1] - -0.9) < 1e-6 && Math.abs(side[0] - 0.5) < 1e-6, "a point to the side of the forearm stays on the same side of it after the bend");
const wide: WarpSpec = { rest, target: rest, k: [1.4, 1.4, 1.4] };
ok(near(warpPoint([0.1, -0.7], wide), [0.14, -0.7]), "a limb wider than the standard model makes the anatomy wider across the limb and not longer");
let jump = 0, prev = warpPoint([0.05, -0.8], bent);
for (let y = -0.8; y >= -1.2; y -= 0.002) { const q = warpPoint([0.05, y], bent); jump = Math.max(jump, Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; }
ok(jump < 0.02, "the bend at the joint has no crack: points one step apart stay one step apart");
const taper: WarpSpec = { rest, target: rest, k: [1, 1.5, 1] };
ok(warpPoint([0.1, -1], taper)[0] > warpPoint([0.1, -0.5], taper)[0] && near([warpPoint([0.1, -1], taper)[0], 0], [0.15, 0], 1e-6), "the width follows the person's own width at each joint (a thicker elbow, thinner wrist)");

// finding the forearm from the silhouette, and widths along a limb
const FW = 400, FH = 300;
const armMask = new Float32Array(FW * FH);
for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const dx = x - 100, dy = y - 150; const along = dx * Math.cos(-0.3) - dy * Math.sin(-0.3), across = dx * Math.sin(-0.3) + dy * Math.cos(-0.3); if (along > 0 && along < 130 && Math.abs(across) < 25) armMask[y * FW + x] = 1; }
const wrist = { x: 100, y: 150 }, tip = { x: 100 - 60 * Math.cos(-0.3), y: 150 + 60 * Math.sin(-0.3) };
const elbowFound = forearmElbow(armMask, FW, FH, wrist, tip, FW, FH);
ok(elbowFound !== null && Math.abs(Math.atan2(elbowFound.y - 150, elbowFound.x - 100) - 0.3) < 0.1 && Math.abs(Math.hypot(elbowFound.x - 100, elbowFound.y - 150) - 90) < 2, "with only a hand seen, the forearm's direction is found in the silhouette and the elbow put at 1.5 hands");
ok(forearmElbow(new Float32Array(FW * FH), FW, FH, wrist, tip, FW, FH) === null, "no silhouette behind the wrist: no forearm is invented");
const longArm = new Float32Array(FW * FH);
for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const dx = x - 100, dy = y - 150; const along = dx * Math.cos(-0.3) - dy * Math.sin(-0.3), across = dx * Math.sin(-0.3) + dy * Math.cos(-0.3); if (along > 0 && Math.abs(across) < 25) longArm[y * FW + x] = 1; }
const elbowLong = forearmElbow(longArm, FW, FH, wrist, tip, FW, FH);
ok(elbowLong !== null && Math.hypot(elbowLong.x - 100, elbowLong.y - 150) > 120 && Math.hypot(elbowLong.x - 100, elbowLong.y - 150) <= 60 * 2.8 + 1, "a forearm that runs on to the edge of the picture (nearer the camera than the hand) gets a longer forearm, never beyond 2.8 hands");
const cw = chainWidths(longArm, FW, FH, { nodes: [{ point: "elbow", px: { x: 100 + 300 * Math.cos(-0.3), y: 150 - 300 * Math.sin(-0.3) } }, { point: "wrist", px: wrist }] }, FW);
ok(cw.length === 2 && cw.every((w) => w !== undefined && Math.abs(w - 51) < 4), "the widths along a limb are read from the silhouette (51 px here)");
const handAlone = handCandidate(handLm(true), "Right", 800, 600)!;
const poseArm = (() => { const l = mk({ 11: [0.7, 0.3], 13: [0.55, 0.5], 15: [0.5, 0.65], 12: [0.3, 0.3], 23: [0.65, 0.8], 24: [0.35, 0.8] }); return l; })();
const withPose = allCandidates(poseCandidates(poseArm, 800, 600), { ...handAlone, chain: { nodes: [{ point: "wrist", px: { x: 400, y: 390 } }, { point: "fingertip", px: { x: 400, y: 300 } }] } });
const mergedHand = withPose.find((c) => c.regionId === "wrist-hand")!;
ok(mergedHand.chain!.nodes.map((n) => n.point).join() === "shoulder,elbow,wrist,fingertip" && mergedHand.side === "left", "a hand at the end of an arm the pose model sees makes one limb line (shoulder, elbow, wrist, fingertip) and takes the arm's anatomical side");
ok(poseCandidates(poseArm, 800, 600).find((c) => c.regionId === "elbow")!.chain!.nodes.length === 3, "the pose model's arm is a line of three joints");
const armOnly = partsOf(allCandidates(poseCandidates(poseArm, 800, 600), { ...handAlone, chain: { nodes: [{ point: "wrist", px: { x: 400, y: 390 } }, { point: "fingertip", px: { x: 400, y: 300 } }] } }));
const armPart = armOnly.find((p) => p.key === "arm-left");
ok(!!armPart && armPart.chain!.nodes.at(-1)!.point === "fingertip" && armPart.pairs.some((q) => q.point === "mcp2") && armPart.pairs.filter((q) => q.point === "wrist").length === 1, "an arm with a hand at the end is one part: the line of joints to the fingertip, with the hand's knuckle points, nothing twice");

// for the clinician: how sure a fit is, the structures near a marked spot, the accuracy check
ok(confidenceLevel(0.9) === "good" && confidenceLevel(0.6) === "fair" && confidenceLevel(0.4) === "low" && MIN_CONF > 0 && MIN_CONF < 0.5, "a fit is good, fair or low by how well the camera sees the points it uses");
ok(Object.keys(CONF_TEXT).length === 3 && CONF_TEXT.low.en.includes("do not rely"), "a low-confidence fit says in words that nobody should rely on it");
const weak = mk({ ...standing, 11: [0.6, 0.25], 12: [0.4, 0.25] }).map((p, i) => ([11, 12, 23, 24].includes(i) ? { ...p, v: 0.52 } : p));
const weakParts = partsOf(poseCandidates(weak, 600, 1000));
ok(weakParts.every((p) => p.conf >= MIN_CONF) && (weakParts.find((p) => p.key === "trunk")?.conf ?? 1) < 0.6, "parts carry a confidence from the visibility of their points, and a part below the minimum is not drawn");
const T = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
ok(triDist({ x: 2, y: 2 }, T[0], T[1], T[2]) === 0 && Math.abs(triDist({ x: -3, y: 0 }, T[0], T[1], T[2]) - 3) < 1e-9 && Math.abs(triDist({ x: 8, y: 8 }, T[0], T[1], T[2]) - 6 / Math.SQRT2) < 1e-9, "a point inside a triangle is at distance 0, outside it the distance to its nearest edge");
ok(Math.abs(triDepth({ x: 0, y: 0 }, T[0], T[1], T[2], 5, 7, 9) - 5) < 1e-9 && Math.abs(triDepth({ x: 10, y: 0 }, T[0], T[1], T[2], 5, 7, 9) - 7) < 1e-9, "the depth at a corner of a triangle is the depth of that corner");
const sorted = sortNear([{ k: "a", l: "A", t: "bone", d: 0, z: 1 }, { k: "b", l: "B", t: "muscle", d: 0, z: 5 }, { k: "c", l: "C", t: "tendon", d: 7, z: 0 }, { k: "d", l: "D", t: "nerve", d: 3, z: 0 }, { k: "e", l: "E", t: "bone", d: 30, z: 0 }], 10);
ok(sorted.under.map((n) => n.k).join() === "b,a" && sorted.near.map((n) => n.k).join() === "d,c", "structures under the spot come nearest the viewer first, the ones within the zone nearest first, and ones outside the zone are left out");
ok(Math.abs(cmPerPx({ x: 0, y: 0 }, { x: 300, y: 400 }, 10) - 0.02) < 1e-12 && cmPerPx({ x: 5, y: 5 }, { x: 5, y: 5 }, 10) === 0, "the scale is the known length over the distance between the two taps");
const vr: ValRow[] = [0, 3, 4, 6].map((e, i) => ({ participant: "P1", region: "wrist-hand", side: "left", view: "front", landmark: "wrist", predX: 100, predY: 100, trueX: 100 + e, trueY: 100, cmPerPx: 0.1 + i * 0 }));
ok(Math.abs(errorCm(vr[3]) - 0.6) < 1e-9, "the error in cm is the distance in pixels times the scale");
const st = errorStats(vr)!;
ok(st.n === 4 && Math.abs(st.meanCm - 0.325) < 1e-9 && Math.abs(st.medianCm - 0.35) < 1e-9 && Math.abs(st.maxCm - 0.6) < 1e-9 && st.sdCm > 0, "the study numbers: n, mean, median, SD, maximum");
const csv = validationCsv([{ ...vr[1], note: 'a, "quoted" note' }]);
ok(csv.split("\n")[0] === "participant,region,side,view,landmark,pred_x_px,pred_y_px,true_x_px,true_y_px,error_px,cm_per_px,error_cm,note" && csv.includes('"a, ""quoted"" note"') && csv.split("\n")[1].startsWith("P1,wrist-hand,left,front,wrist,100.0,100.0,103.0,100.0,3.00,0.10000,0.30"), "the CSV has one line per landmark with the error in pixels and cm, and quotes are escaped");
ok(errorStats([{ ...vr[0], cmPerPx: 0 }]) === null, "without a scale there are no cm numbers");
const ui2 = read("src/app/anatomy-lens/AnatomyLens.tsx") + read("src/app/anatomy-lens/ClinicalPanels.tsx");
ok(/not a finding and not a cause of the pain/.test(ui2) && /referred/.test(ui2), "the structures near a spot are shown as candidates to consider, not a cause, and the page says pain can be referred");
ok(/Nothing leaves this phone/.test(ui2) && !/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB/.test(read("src/app/anatomy-lens/ClinicalPanels.tsx")), "the accuracy check keeps everything on the phone (a CSV the researcher downloads)");

// files and wiring
ok(fs.readdirSync("public/anatomy-lens").every((f) => f === "models"), "public/anatomy-lens holds only the model files");
const ui = read("src/app/anatomy-lens/AnatomyLens.tsx");
ok(!/from "three"|from "@mediapipe/.test(ui) && !/from "@\/components\/anatomy-lens\/engine"/.test(ui.replace(/import type[^\n]*\n/g, "")), "three.js is not in the first load of the page");
ok(/import\("@\/components\/anatomy-lens\/engine"\)/.test(ui) && /import\("@\/components\/anatomy-lens\/live-detect"\)/.test(ui), "the 3D engine and the body-finder are loaded only when used");
ok(!/sendBeacon|XMLHttpRequest|FormData|WebSocket|localStorage|sessionStorage/.test(ui) && !/fetch\((?!MODELS)/.test(ui), "the page sends and stores nothing");
ok(/URL\.createObjectURL/.test(ui) && /URL\.revokeObjectURL/.test(ui), "the photo is only an in-memory object URL and is let go");
ok(/CC BY 4\.0/.test(ui) && /BodyParts3D/.test(ui) && /Database Center for Life Science/.test(ui), "the page and the saved picture carry the credit");
ok(/standard adult anatomy model/.test(ui) && /not what is inside YOUR body/.test(ui), "the page says it is a standard model, not the person's own body");
ok(/\(approx\.\)/.test(read("src/components/anatomy-lens/schematic.ts")), "nerves and arteries are marked as approximate");
ok(/userData\?\.name/.test(read("src/components/anatomy-lens/engine.ts")), "the engine reads the original node names (the loader drops the colons)");
ok(/aria-pressed/.test(ui) && /role="status"/.test(ui), "the controls are announced");
const page = read("src/app/anatomy-lens/page.tsx");
ok(/dynamic\(\(\) => import\("\.\/AnatomyLens"\), \{\s*ssr: false/.test(read("src/app/anatomy-lens/AnatomyLensLoader.tsx")) && /AnatomyLensLoader/.test(page) && !/from "\.\/AnatomyLens"/.test(page), "the tool is client-only, so three.js and the body-finder stay out of the Worker");
ok(!/"use client"/.test(page) && /export const metadata/.test(page), "the page is a server page with metadata");
ok(read("src/app/sitemap.ts").includes('"/anatomy-lens"'), "the page is in the sitemap");

// a pose "person" drawn on a close-up hand (a head and a trunk on the palm) is dropped; a real person next to a hand is kept
{
  const ghostLm = mk({ 11: [0.58, 0.40], 12: [0.50, 0.40], 23: [0.57, 0.50], 24: [0.50, 0.50], 0: [0.53, 0.30], 2: [0.52, 0.29], 5: [0.55, 0.29], 9: [0.53, 0.32], 10: [0.55, 0.32] });
  const hand = handCandidate(handLm(true).map((p) => ({ x: 0.45 + p.x * 0.2, y: 0.25 + p.y * 0.3 })), "Right", 800, 1000);
  ok(!!hand, "fixture: a hand is seen");
  const ghosts = poseCandidates(ghostLm, 800, 1000);
  ok(ghosts.length > 0, "fixture: the pose model finds a ghost person");
  const merged = allCandidates(ghosts, hand);
  ok(!merged.some((c) => c.regionId === "chest" || c.regionId === "jaw-head"), "a head and a trunk sitting on the hand are dropped");
  const real = allCandidates(poseCandidates(facing, 600, 1000), handCandidate(handLm(true).map((p) => ({ x: 0.85 + p.x * 0.1, y: 0.62 + p.y * 0.1 })), "Right", 600, 1000));
  ok(real.some((c) => c.regionId === "chest"), "a real person with a hand far from their trunk keeps the trunk");
  const wide = mk({ 11: [0.2, 0.4], 12: [0.8, 0.4], 23: [0.3, 0.45], 24: [0.7, 0.45] });
  ok(!poseCandidates(wide, 800, 1000).some((c) => c.regionId === "chest"), "a very wide and short 'trunk' is not a trunk");
  const lone = partsOf(poseCandidates(mk({ 0: [0.5, 0.3], 2: [0.49, 0.29], 5: [0.51, 0.29], 9: [0.5, 0.32], 10: [0.51, 0.32] }).map((p) => ({ ...p, v: p.v ? 0.5 : 0 })), 800, 1000));
  ok(lone.length === 0, "one weakly read head alone is not drawn");
}

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Anatomy Lens: ${checks} checks passed (real 3D anatomy with credit, every part in its file, points, explanations, body-finder mapping, photo stays on the phone).`);
