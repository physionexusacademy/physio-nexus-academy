/**
 * Checks the Full Posture Scan maths against hand-worked examples (the expected numbers were worked out on paper, not produced by the code under test).
 *   npm run validate:posture-scan
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { bendNotes, compareScans, readBack, readBend, regionSeverity, skeletonPose, summarise, summariseScan, toSaved, isSaved, type Captures, type ScanCapture } from "../src/lib/posture/scan.ts";
import { MIN_FRAMES } from "../src/lib/posture/measures.ts";
import { SCAN_TERMS, VIEW_TEXT, BEND_TEXT, REGION_TEXT, FACTORS, REPORT_SAFE } from "../src/lib/posture/scan-text.ts";
import { LM, type Frame, type LandmarkName } from "../src/lib/formcheck/types.ts";

const W = 720, H = 1280;
function skeleton(points: Partial<Record<LandmarkName, [number, number]>>, visible: Partial<Record<LandmarkName, number>> = {}): Frame {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
  for (const [name, [x, y]] of Object.entries(points) as [LandmarkName, [number, number]][]) lm[LM[name]] = { x: x / W, y: y / H, v: visible[name] ?? 0.95 };
  return { t: 0, w: W, h: H, lm };
}
const near = (actual: number | undefined, expected: number, tolerance: number, label: string) =>
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} (+/- ${tolerance}), got ${actual}`);

// ---- BACK view. Facing away, the person's LEFT is on the LEFT of the picture. The model's own labels are not trusted: the same picture with the labels swapped gives the same answer.
{
  const tilted = (swap: boolean) => {
    const a: [number, number] = [260, 290], b: [number, number] = [460, 310]; // the picture-left shoulder is the higher one (smaller y)
    const [ls, rs] = swap ? [b, a] : [a, b];
    return skeleton({ leftShoulder: ls, rightShoulder: rs, leftHip: swap ? [430, 600] : [290, 600], rightHip: swap ? [290, 600] : [430, 600], leftEar: swap ? [400, 170] : [320, 170], rightEar: swap ? [320, 170] : [400, 170] });
  };
  for (const swap of [false, true]) {
    const r = readBack(tilted(swap));
    // atan2(20, 200) = 5.71 degrees, positive because the person's left (picture-left) shoulder is higher
    near(r.shoulderTilt, 5.71, 0.01, `shoulder tilt, labels swapped = ${swap}`);
    near(r.hipTilt, 0, 0.01, "level hips");
    near(r.headTilt, 0, 0.01, "level ears");
    near(r.trunkShift, 0, 0.01, "shoulders over hips");
  }
  // hips 20 px to the picture-right of the shoulder midline, shoulder width 200 px: the shoulders sit to the person's LEFT of the hips: +10
  const shifted = readBack(skeleton({ leftShoulder: [260, 300], rightShoulder: [460, 300], leftHip: [310, 600], rightHip: [450, 600] }));
  near(shifted.trunkShift, 10, 0.01, "trunk shift to the person's left");
  const other = readBack(skeleton({ leftShoulder: [260, 300], rightShoulder: [460, 300], leftHip: [270, 600], rightHip: [410, 600] }));
  near(other.trunkShift, -10, 0.01, "trunk shift to the person's right");
  // a landmark that is not seen well enough is left out, not guessed
  const hidden = readBack(skeleton({ leftShoulder: [260, 290], rightShoulder: [460, 310] }, { rightShoulder: 0.3 }));
  assert.equal(hidden.shoulderTilt, undefined, "an unseen shoulder gives no tilt");
}

// ---- FORWARD BEND, seen from the side, facing the right, left side near the camera
const bend = (shoulder: [number, number], finger: [number, number] = [600, 1000]) =>
  skeleton({ leftShoulder: shoulder, leftHip: [360, 600], leftKnee: [360, 860], leftAnkle: [360, 1100], leftIndex: finger }, { rightShoulder: 0.2, rightHip: 0.2, rightKnee: 0.2, rightAnkle: 0.2, rightIndex: 0.2 });
{
  const level = readBend(bend([560, 600]));
  near(level.bendTrunk, 90, 0.01, "trunk level with the floor is 90 degrees");
  near(level.bendKnee, 180, 0.01, "straight knees");
  // shoulder 260 px from the hip at 60 degrees from upright: dx 225, dy -130, atan2(225, 130) = 59.99 degrees; the angle at the hip between trunk and thigh is 120 degrees
  const sixty = readBend(bend([585, 470]));
  near(sixty.bendTrunk, 60, 0.1, "trunk 60 degrees from upright");
  near(sixty.bendHip, 120, 0.1, "angle at the hip");
  // leg 500 px (hip y 600, ankle y 1100); fingertip at y 1000 is 100 px above the ankle: 20 percent; at the ankle: 0; 50 px below the ankle: -10
  near(readBend(bend([585, 470], [600, 1000])).reach, 20, 0.01, "fingertips 20 percent of the leg above the ankle");
  near(readBend(bend([585, 470], [600, 1100])).reach, 0, 0.01, "fingertips at the ankle");
  near(readBend(bend([585, 470], [600, 1150])).reach, -10, 0.01, "fingertips below the ankle");
  // standing upright: hip over shoulder gives 0
  near(readBend(bend([360, 300])).bendTrunk, 0, 0.01, "upright trunk");
}

// ---- A capture: the median of the frames, with its spread, and the same rules as the other views
{
  const frames = Array.from({ length: MIN_FRAMES + 10 }, () => bend([585, 470], [600, 1100]));
  const cap = summariseScan(frames, "bend");
  assert.ok(cap.ok);
  if (cap.ok) {
    const trunk = cap.results.find((r) => r.id === "bendTrunk")!;
    near(trunk.value, 60, 0.1, "median trunk bend");
    assert.equal(trunk.wobble, 0);
    assert.equal(trunk.plusMinus, 3, "the stated uncertainty is never below the floor");
    assert.ok(trunk.steady);
    assert.deepEqual(bendNotes(cap), ["straight", "reaches_ankle"]);
    assert.equal(cap.side, "left");
  }
  // fingertips at the height of the knee (about 50 percent of the leg above the ankle) have NOT reached the ankle; at 20 percent they have not either; at the ankle they have
  const handsAt = (y: number) => Array.from({ length: MIN_FRAMES }, () => bend([585, 470], [600, y]));
  for (const [y, expected] of [[850, "stops_short"], [1000, "stops_short"], [1100, "reaches_ankle"], [1150, "reaches_ankle"]] as const) {
    const c = summariseScan(handsAt(y), "bend");
    assert.ok(c.ok && bendNotes(c).includes(expected), `hands at y ${y} must be "${expected}", got ${c.ok ? bendNotes(c).join(",") : "unreadable"}`);
  }
  const few = summariseScan(frames.slice(0, MIN_FRAMES - 1), "bend");
  assert.deepEqual(few, { ok: false, reason: "too_few_frames", frames: MIN_FRAMES - 1 });
  const empty = Array.from({ length: MIN_FRAMES }, () => ({ t: 0, w: W, h: H, lm: [] }));
  assert.deepEqual(summariseScan(empty, "back"), { ok: false, reason: "no_person", frames: MIN_FRAMES });
  // bent knees are noticed
  const bentKnees = Array.from({ length: MIN_FRAMES }, () => skeleton({ leftShoulder: [585, 470], leftHip: [360, 600], leftKnee: [440, 860], leftAnkle: [360, 1100], leftIndex: [600, 900] }, { rightShoulder: 0.2, rightHip: 0.2, rightKnee: 0.2, rightAnkle: 0.2 }));
  const bk = summariseScan(bentKnees, "bend");
  assert.ok(bk.ok && bendNotes(bk).includes("bent_knees"), "bent knees are named");
}

// ---- Putting the captures together
const make = (view: "front" | "back" | "side", results: { id: string; value: number; plusMinus: number }[]): ScanCapture =>
  ({ ok: true, view, results: results.map((r) => ({ ...r, wobble: 0, frames: 30, steady: true })) as never, unreadable: [], frames: 30 });
{
  const agree: Captures = { front: make("front", [{ id: "shoulderTilt", value: 2, plusMinus: 1 }]), back: make("back", [{ id: "shoulderTilt", value: 4, plusMinus: 1 }]) };
  const s = summarise(agree);
  near(s.shoulderTilt?.value, 3, 0.001, "front and back averaged");
  assert.equal(s.shoulderTilt?.disagree, false);
  assert.deepEqual(s.shoulderTilt?.sources, ["front", "back"]);
  const clash = summarise({ front: make("front", [{ id: "shoulderTilt", value: 2, plusMinus: 1 }]), back: make("back", [{ id: "shoulderTilt", value: -4, plusMinus: 1 }]) });
  assert.equal(clash.shoulderTilt?.disagree, true, "opposite directions are flagged, not averaged away silently");
  // a difference inside the uncertainty is not a disagreement
  const noise = summarise({ front: make("front", [{ id: "shoulderTilt", value: 0.5, plusMinus: 1 }]), back: make("back", [{ id: "shoulderTilt", value: -0.5, plusMinus: 1 }]) });
  assert.equal(noise.shoulderTilt?.disagree, false);
  assert.deepEqual(summarise({}).viewsDone, []);
  assert.equal(summarise({ side: make("side", []) }).headForward, undefined);

  // severity per region: from the provisional bands (head forward 25 percent is "marked", 15 is "mild", 5 is "typical"); no data means null, never a guess
  const sev = regionSeverity(summarise({ side: make("side", [{ id: "headForward", value: 25, plusMinus: 2 }, { id: "earShoulderAngle", value: 80, plusMinus: 2 }]) }));
  assert.equal(sev.neck, 2);
  assert.equal(sev.trunk, null);
  assert.equal(sev.shoulders, null);
  assert.equal(regionSeverity(summarise({ side: make("side", [{ id: "headForward", value: 15, plusMinus: 2 }]) })).neck, 1);
  assert.equal(regionSeverity(summarise({ side: make("side", [{ id: "headForward", value: 5, plusMinus: 2 }]) })).neck, 0);
  // the side knee angle speaks for both knees
  const knees = regionSeverity(summarise({ side: make("side", [{ id: "kneeAngle", value: 150, plusMinus: 2.5 }]) }));
  assert.equal(knees.leftKnee, 2); assert.equal(knees.rightKnee, 2);

  // the skeleton is drawn level where the number is inside its own uncertainty, and is limited so it can never be drawn absurdly
  const pose = skeletonPose(summarise({ front: make("front", [{ id: "shoulderTilt", value: 0.8, plusMinus: 1 }, { id: "hipTilt", value: 4, plusMinus: 1 }]), side: make("side", [{ id: "headForward", value: 90, plusMinus: 2 }]) }));
  assert.equal(pose.shoulderTilt, 0, "a tilt smaller than its uncertainty is drawn level");
  assert.equal(pose.hipTilt, 4);
  assert.equal(pose.headForward, 40, "capped");
  assert.equal(pose.known.shoulderTilt, true);
  assert.equal(pose.known.trunkLean, undefined, "what was not measured is marked unknown");
  assert.equal(skeletonPose(summarise({})).headForward, 0);
}

// ---- Comparing two scans: a change smaller than the two uncertainties together is not called a change
{
  const c = (value: number, plusMinus: number) => ({ value, plusMinus, sources: ["front" as const], disagree: false });
  assert.equal(compareScans(c(4, 1), c(1, 1)), "better");
  assert.equal(compareScans(c(2, 1), c(1.5, 1)), "same");
  assert.equal(compareScans(c(-1, 1), c(-5, 1)), "worse", "the size matters, not the sign");
  assert.equal(compareScans(undefined, c(1, 1)), null);
  assert.equal(compareScans(c(52, 2), c(66, 2), 90), "better", "an ear-shoulder angle closer to 90 is better, not worse");
  assert.equal(compareScans(c(174, 2), c(160, 2), 180), "worse", "a knee further from straight is worse");
}

// ---- Saving keeps numbers only
{
  const saved = toSaved(summarise({ side: make("side", [{ id: "headForward", value: 12, plusMinus: 2 }]) }), "2026-11-26T00:00:00.000Z");
  assert.ok(isSaved(JSON.parse(JSON.stringify(saved))));
  assert.ok(!isSaved({ v: 2 }));
  const text = JSON.stringify(saved);
  assert.ok(!/data:image|base64|blob:/i.test(text), "no picture is ever part of a saved scan");
}


// ---- The pages: honest limits, nothing sent, camera stopped, the heavy code kept out of the Worker
{
  const read = (p: string) => fs.readFileSync(p, "utf8");
  const screen = read("src/app/health-calculators/posture/scan/ScanScreen.tsx");
  const report = read("src/app/health-calculators/posture/scan/ScanReport.tsx");
  const viewer = read("src/components/posture/SkeletonViewer.tsx");
  const build = read("src/components/posture/skeleton-rig.ts");
  const serverPage = read("src/app/health-calculators/posture/scan/page.tsx");
  const loader = read("src/app/health-calculators/posture/scan/ScanLoader.tsx");
  const config = read("next.config.js");
  const hub = read("src/app/health-calculators/page.tsx");
  const sitemap = read("src/app/sitemap.ts");

  const terms = SCAN_TERMS.items.map((i) => i.en).join(" ");
  for (const needle of ["not a diagnosis", "illustration", "NOT an X-ray", "cannot see your spine", "does not check for scoliosis", "can be wrong", "uploaded", "under 16", "Skip the forward bend"]) assert.ok(terms.includes(needle), `the terms must say: ${needle}`);
  for (const item of SCAN_TERMS.items) assert.ok(item.ur.trim().length > 10 && item.ur !== item.en, "every term needs Roman Urdu");
  for (const v of ["front", "side", "back", "bend"] as const) { assert.ok(VIEW_TEXT[v].guide.length >= 3); for (const g of VIEW_TEXT[v].guide) assert.ok(g.ur !== g.en && g.ur.length > 10, `${v} guide needs Roman Urdu`); }
  for (const b of Object.values(BEND_TEXT)) assert.ok(b.label.ur !== b.label.en || /degree/.test(b.unit.ur));
  for (const r of Object.values(REGION_TEXT)) assert.ok(r.label.ur.length > 2 && r.says.ur.length > 5);
  for (const f of Object.values(FACTORS)) assert.ok(f.label.ur !== f.label.en && f.note.ur !== f.note.en);
  assert.match(REPORT_SAFE.en, /See a physiotherapist or doctor/);
  assert.match(REPORT_SAFE.en, /illustration/);
  // no claim the tool cannot back up
  for (const text of [terms, screen, report, JSON.stringify(VIEW_TEXT), JSON.stringify(BEND_TEXT)]) assert.doesNotMatch(text, /\b(diagnos(e|es|ed|ing) your|detects? scoliosis|measures? (your )?(cobb|spinal curve)|X-ray of your|accurate to)\b/i, "no diagnostic or accuracy claim");

  // the camera is stopped after every capture and when the page is left; the picture never leaves the page
  assert.match(screen, /const stop = useCallback\(\(\) => \{[^}]*closeCamera\(video\.current, stream\.current\)/, "stop() must turn the camera off");
  assert.match(screen, /useEffect\(\(\) => stop, \[stop\]\)/, "the camera must be stopped when the page is left");
  assert.match(screen, /stop\(\);\s*setStage\("viewdone"\)/, "the camera must be stopped as soon as the capture ends");
  for (const [name, code] of [["ScanScreen", screen], ["ScanReport", report], ["SkeletonViewer", viewer], ["skeleton-rig", build]] as const) {
    assert.doesNotMatch(code, /XMLHttpRequest|sendBeacon|WebSocket|MediaRecorder|captureStream|indexedDB/, `${name}: nothing is sent or recorded`);
    // the only network read is the skeleton's own static files, under /posture-skeleton/
    for (const call of code.match(/\bfetch\([^)]*\)/g) ?? []) assert.match(call, /BASE|posture-skeleton/, `${name}: fetch may only read the skeleton's static files`);
    assert.doesNotMatch(code, /\bfetch\([^)]*\{[^)]*(method|body)/, `${name}: nothing is posted`);
  }
  // the bones are PNA's own model, rebuilt from the scripts in the repository
  for (const f of ["skeleton-male.glb", "skeleton-meta.json"]) assert.ok(fs.existsSync(`public/posture-skeleton/${f}`), `public/posture-skeleton/${f} must exist`);
  for (const f of ["build_parts.py", "assemble.mjs", "sdf.py", "mesh.py", "spine.py", "thorax.py", "upper.py", "lower.py", "skull.py", "digits.py"]) assert.ok(fs.existsSync(`scripts/posture-skeleton/own/${f}`), `scripts/posture-skeleton/own/${f} must be kept`);
  assert.ok(fs.statSync("public/posture-skeleton/skeleton-male.glb").size < 3 * 1024 * 1024, "the skeleton file must stay under 3 MB");
  const meta = JSON.parse(read("public/posture-skeleton/skeleton-meta.json"));
  assert.match(meta.source, /PNA's own/, "the skeleton must be PNA's own model");
  for (const need of ["skull", "mandible", "teeth", "pelvis", "femur_l", "femur_r", "patella_l", "lower_leg_r", "foot_l", "clavicle_l", "scapula_r", "humerus_l", "forearm_r", "hand_l", "sternum"]) assert.ok(meta.pieces.some((p: { group: string }) => p.group === need), `the skeleton must have ${need}`);
  const count = (re: RegExp) => meta.pieces.filter((p: { name: string }) => re.test(p.name)).length;
  assert.deepEqual([count(/^spine_cervical_/), count(/^spine_thoracic_/), count(/^spine_lumbar_/)], [7, 12, 5], "7 cervical, 12 thoracic and 5 lumbar vertebrae, each its own piece");
  assert.ok(count(/^ribs_l_/) === 12 && count(/^ribs_r_/) === 12, "12 ribs a side, each its own piece");
  assert.ok(count(/^costal_l_/) === 10 && count(/^costal_r_/) === 10, "costal cartilage for ribs 1 to 10 (11 and 12 float)");
  for (const p of meta.pieces as { name: string; centroid: number[] }[]) assert.ok(p.centroid.every(Number.isFinite) && p.centroid[1] > -0.01 && p.centroid[1] < 1.8, `${p.name} sits inside the body's height`);
  // left and right are mirror images
  for (const p of meta.pieces as { name: string; centroid: number[] }[]) {
    const m = /_l(_\d+)?$/.exec(p.name); if (!m) continue;
    const twin = (meta.pieces as { name: string; centroid: number[] }[]).find((q) => q.name === p.name.replace(/_l(_\d+)?$/, `_r${m[1] ?? ""}`));
    assert.ok(twin && Math.abs(twin.centroid[0] + p.centroid[0]) < 1e-4 && Math.abs(twin.centroid[1] - p.centroid[1]) < 1e-4, `${p.name} has a mirrored right twin`);
  }
  for (const j of ["hip_l", "knee_l", "ankle_l", "shoulder_l", "hip_r", "knee_r", "ankle_r", "shoulder_r"]) assert.ok(Array.isArray(meta.joints[j]), `joint ${j}`);
  assert.doesNotMatch(report, /\.src\b[^;]*localStorage|localStorage[^;]*photos|photos[^;]*localStorage/, "pictures must never be written to storage");
  assert.match(report, /toSaved\(summary/, "only the numbers are saved");
  assert.doesNotMatch(screen, /localStorage|sessionStorage/, "the capture screen stores nothing");
  assert.match(screen, /reloadIfPolicyBlocksCamera/, "the scan must load itself as its own document when an in-app link left it with the previous page's camera policy");
  assert.match(screen, /opened\.problem === "policy" && reloadIfPolicyBlocksCamera\(\)/);

  // the heavy code (camera, pose library, three.js) stays out of the Worker
  assert.doesNotMatch(serverPage, /ScanScreen|ScanReport|SkeletonViewer|skeleton-rig|from "three"/, "the server page must not import the scan, the report or the 3D code");
  assert.match(loader, /dynamic\(\(\) => import\("\.\/ScanScreen"\), \{\s*ssr: false/, "the scan must load in the browser only");
  assert.match(report, /dynamic\(\(\) => import\("@\/components\/posture\/SkeletonViewer"\), \{ ssr: false/, "the 3D viewer must load in the browser only");

  // the route is allowed its own camera and is listed
  assert.ok(/source: '\/health-calculators\/posture\/:path\*',\s*headers: \[\{ key: 'Permissions-Policy', value: 'camera=\(self\), microphone=\(\)' \}\]/.test(config), "the scan route must be allowed its own camera");
  assert.ok(/health-calculators\/posture\(\?:\/\|\$\)/.test(config), "the blanket camera ban must exclude the posture family");
  assert.ok(hub.includes("/health-calculators/posture/scan") && /fullLoad: true/.test(hub), "the hub must link to the scan with a plain (full page load) link");
  assert.ok(sitemap.includes("/health-calculators/posture/scan"), "the scan must be in the sitemap");

  // the viewer pauses when hidden or off screen, frees its memory, and respects calm motion
  assert.match(viewer, /IntersectionObserver/); assert.match(viewer, /document\.hidden/); assert.match(viewer, /renderer\.dispose\(\)/); assert.match(viewer, /motionReduced\(\)/);
  assert.match(build, /const dispose = /); assert.match(viewer, /rig\.dispose\(\)|s\.rig\.dispose\(\)/);
}


/* ---------- the PDF report: the writer, the wording and the wiring ---------- */
{
  const { PdfDoc, textWidth, wrap } = await import("../src/lib/posture/pdf-writer.ts");
  const { buildReportPdf } = await import("../src/lib/posture/report-pdf.ts");
  const { directionOf, glanceLines, PDF_TEXT } = await import("../src/lib/posture/report-text.ts");
  const tiny = { bytes: new Uint8Array(Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgaKKK9o8g/9k=", "base64")), w: 8, h: 8 };
  const text = (u: Uint8Array) => Buffer.from(u).toString("latin1");

  // the writer: a valid file with correct offsets
  const d = new PdfDoc({ title: "T", author: "A" });
  d.addPage(); d.text("Hello (world) 12° ± 3 — ok", 40, 60, { size: 12, bold: true }); d.rect(40, 80, 100, 40, { fill: [1, 0, 0], stroke: [0, 0, 0], radius: 6 }); d.image(tiny, 40, 140, 80, 80);
  d.addPage(); d.line(10, 10, 100, 100); d.footerOnAll((i) => ({ y: 800, left: "footer", right: "Page " + i }));
  const pdf = d.bytes(); const src = text(pdf);
  assert.ok(src.startsWith("%PDF-1.4") && src.trimEnd().endsWith("%%EOF"), "the file starts and ends like a PDF");
  const startx = Number(/startxref\s+(\d+)/.exec(src)![1]);
  assert.ok(src.slice(startx).startsWith("xref"), "startxref points at the cross-reference table");
  const entries = [...src.slice(startx).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  assert.ok(entries.length >= 8 && entries.every((off, i) => src.slice(off).startsWith(String(i + 1) + " 0 obj")), "every object is where the table says it is");
  assert.ok(/\/Count 2\b/.test(src) && /\/Subtype \/Image/.test(src) && /\/DCTDecode/.test(src), "two pages and a JPEG picture");
  assert.ok(src.includes("(Hello \\(world\\) 12\xb0 \xb1 3 \x97 ok)"), "brackets are escaped and the degree, plus-minus and dash signs are written in WinAnsi");
  const narrow = textWidth("one two three", 10);
  assert.ok(textWidth("Hello", 10) > 20 && wrap("one two three four five six seven", narrow, 10).every((l) => textWidth(l, 10) <= narrow + 0.01), "wrapping keeps every line inside the width");

  // the wording: direction words and the glance
  assert.equal(directionOf("shoulderTilt", 5.3, 1.1)?.en, "Your left shoulder is higher.", "a positive shoulder tilt says the LEFT shoulder is higher");
  assert.equal(directionOf("shoulderTilt", -5.3, 1.1)?.en, "Your right shoulder is higher.", "a negative shoulder tilt says the RIGHT shoulder is higher");
  assert.equal(directionOf("hipTilt", 0.5, 1), null, "a tilt inside its margin of error claims no direction");
  assert.equal(directionOf("trunkLean", -10.3, 1.5)?.en, "Leaning back.", "a negative trunk lean is leaning back");
  assert.equal(directionOf("leftKnee", 8, 2)?.en, "The knee falls inwards.", "a positive knee value is falling inwards");
  assert.equal(directionOf("trunkShift", 10, 2)?.en, "The shoulders sit to your left of the hips.", "a positive trunk shift is to the left");
  for (const id of ["headForward", "earShoulderAngle", "trunkLean", "standingOffset", "kneeAngle", "shoulderTilt", "hipTilt", "headTilt", "trunkShift", "leftKnee", "rightKnee"] as const) {
    const dd = directionOf(id, id === "earShoulderAngle" ? 50 : id === "kneeAngle" ? 160 : 25, 1);
    assert.ok(!dd || (dd.ur.trim().length > 8 && dd.ur !== dd.en), "every direction has Roman Urdu: " + id);
  }
  const glance = glanceLines({ severities: { neck: 2, shoulders: 2, trunk: 1, pelvis: 0, leftKnee: 0, rightKnee: null }, label: (r) => r, lang: "en" });
  assert.ok(glance[0].startsWith("2 areas are worth a closer look") && glance.some((g) => g.startsWith("Not measured")), "the glance counts the regions and names the ones not measured");
  assert.ok(PDF_TEXT.limitsList.every((b) => b.ur.length > 10 && b.ur !== b.en) && PDF_TEXT.limitsList.some((b) => /provisional/.test(b.en)), "the report's limits are in both languages and say the ranges are provisional");

  // a whole report builds, with and without pictures
  const base = {
    title: "T", subtitle: "S", brand: "B", patientLabel: "Name", patientName: "Test", dateLabel: "Date", dateText: "1 January 2027", glanceTitle: "G", glance: ["a"], skeletonTitle: "K", skeleton: [{ label: "Front", jpeg: tiny }], skeletonNote: "n",
    legend: ["a", "b", "c"] as [string, string, string], regionsTitle: "R", regions: [{ label: "Neck", sev: 2 as const, chip: "x", says: "y" }, { label: "Knee", sev: null, chip: "x", says: "y" }], photosTitle: "P", photos: [{ label: "Front", jpeg: tiny }], photosNote: "n",
    numbersTitle: "N", metrics: Array.from({ length: 14 }, (_, i) => ({ label: "M" + i, value: "1°", margin: "± 1°", band: "mild" as const, chip: "c", line: "line ".repeat(30), direction: "dir", note: "note", what: "what ".repeat(40), whatLabel: "What" })),
    bendTitle: "B", bend: [{ label: "x", value: "1", margin: "±1", what: "w" }], bendNotes: ["n"], factorsTitle: "F", factors: [{ label: "a", note: "b" }], nextTitle: "X", next: ["a"], safeTitle: "S", safe: "safe", limitsTitle: "L", limits: ["a"], footer: "f", pageWord: "Page",
  };
  const full = text(buildReportPdf(base));
  const noPics = text(buildReportPdf({ ...base, photos: [], skeleton: [] }));
  assert.ok(Number(/\/Count (\d+)/.exec(full)![1]) >= 3 && /\/Subtype \/Image/.test(full) && !/\/Subtype \/Image/.test(noPics), "a long report runs to several pages, and the pictures are in the file only when they are given");
  assert.ok(buildReportPdf(base).length < 200_000, "the report without real photographs is small");

  // the wiring: built on the device, loaded only when asked, never in the Worker, and the pictures are the person's choice
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const rep = read("src/app/health-calculators/posture/scan/ScanReport.tsx");
  assert.ok(/await import\("@\/lib\/posture\/report-pdf"\)/.test(rep) && !/^import .*report-pdf/m.test(rep), "the PDF code is loaded only when Download is pressed");
  assert.ok(/pdfPhotos/.test(rep) && /includePhotos/.test(rep), "including the pictures is the person's choice");
  assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest/.test(read("src/lib/posture/pdf-writer.ts") + read("src/lib/posture/report-pdf.ts") + read("src/app/health-calculators/posture/scan/pdf-client.ts")), "the PDF code sends nothing anywhere");
  assert.ok(!/report-pdf|pdf-writer|pdf-client/.test(read("src/app/health-calculators/posture/scan/page.tsx") + read("src/app/health-calculators/posture/scan/ScanLoader.tsx")), "the server page does not import the PDF code");
}

console.log("Posture scan checks passed: back view (labels not trusted), forward bend, capture rules, combining four views, severity per region, skeleton pose limits, scan comparison, numbers-only saving, and the pages (honest limits, nothing sent, camera stopped, heavy code kept out of the Worker, camera policy).");
