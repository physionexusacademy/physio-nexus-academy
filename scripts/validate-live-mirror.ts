import fs from "node:fs";
import { bodyFromLandmarks, BodySmoother, regionsForMetric, type V3 } from "../src/lib/formcheck/live-body.ts";
import { CAMERA_SPECS } from "../src/lib/formcheck/specs.ts";
import { LM, type Landmark } from "../src/lib/formcheck/types.ts";

/**
 * The 3D mirror of the camera check: the pose points become limb directions and trunk angles in the right axes, small or missing readings are held still or dropped, every exercise cue
 * can colour a part of the body, and the code stays on the device and out of the Worker.
 */
const read = (f: string) => fs.readFileSync(f, "utf8");
let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks++; if (!c) failures.push(m); };
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;

// a person facing the camera, standing straight: left (their left) on the right of the picture
const stand = (): Landmark[] => {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.99 }));
  const set = (i: number, x: number, y: number, z = 0) => { lm[i] = { x, y, z, v: 0.99 }; };
  set(LM.leftShoulder, 0.6, 0.3); set(LM.rightShoulder, 0.4, 0.3); set(LM.leftHip, 0.57, 0.55); set(LM.rightHip, 0.43, 0.55);
  set(LM.leftElbow, 0.62, 0.42); set(LM.rightElbow, 0.38, 0.42); set(LM.leftWrist, 0.63, 0.54); set(LM.rightWrist, 0.37, 0.54);
  set(LM.leftKnee, 0.57, 0.72); set(LM.rightKnee, 0.43, 0.72); set(LM.leftAnkle, 0.57, 0.9); set(LM.rightAnkle, 0.43, 0.9);
  set(LM.leftEar, 0.56, 0.18); set(LM.rightEar, 0.44, 0.18);
  return lm;
};
const A = 0.5625; // 9:16 portrait

const rest = bodyFromLandmarks(stand(), A)!;
ok(!!rest, "a standing person must be read");
ok(rest.seg.shinL![1] < -0.99 && rest.seg.thighR![1] < -0.99, "straight legs point straight down");
ok(rest.seg.armL![1] < -0.9, "a hanging arm points down");
ok(near(rest.shoulderTilt, 0, 1) && near(rest.hipTilt, 0, 1) && near(rest.trunkShift, 0, 3) && near(rest.trunkLean, 0, 2), "an upright, level person has no tilt, shift or lean");

// the left arm raised out to the side points toward +x (the person's left) and up
const arm = stand(); arm[LM.leftElbow] = { x: 0.78, y: 0.3, z: 0, v: 0.99 }; arm[LM.leftWrist] = { x: 0.95, y: 0.3, z: 0, v: 0.99 };
const armBody = bodyFromLandmarks(arm, A)!;
ok(armBody.seg.armL![0] > 0.95 && Math.abs(armBody.seg.armL![1]) < 0.2, "the left arm raised sideways points along +x (the person's left)");
ok(armBody.seg.armR![1] < -0.9, "the right arm stays down");

// the left shoulder higher gives a positive tilt (left higher); the right higher a negative one
const tilt = stand(); tilt[LM.leftShoulder] = { x: 0.6, y: 0.26, z: 0, v: 0.99 };
ok(bodyFromLandmarks(tilt, A)!.shoulderTilt > 5, "the left shoulder higher is a positive shoulder tilt");
const tilt2 = stand(); tilt2[LM.rightHip] = { x: 0.43, y: 0.5, z: 0, v: 0.99 };
ok(bodyFromLandmarks(tilt2, A)!.hipTilt < -5, "the right hip higher is a negative hip tilt");

// shoulders over to the person's left of the hips: positive shift
const shift = stand(); shift[LM.leftShoulder].x = 0.68; shift[LM.rightShoulder].x = 0.48;
ok(bodyFromLandmarks(shift, A)!.trunkShift > 15, "shoulders to the person's left give a positive shift");

// shoulders nearer the camera than the hips (smaller z) is a lean forward (positive)
const lean = stand(); lean[LM.leftShoulder].z = -0.15; lean[LM.rightShoulder].z = -0.15;
ok(bodyFromLandmarks(lean, A)!.trunkLean > 10, "shoulders nearer the camera than the hips are a forward lean");

// a limb not seen is left out; the trunk not seen gives nothing
const hidden = stand(); hidden[LM.leftAnkle].v = 0.1;
ok(!bodyFromLandmarks(hidden, A)!.seg.shinL && !!bodyFromLandmarks(hidden, A)!.seg.thighL, "a limb whose end point is not seen is left out, the rest stays");
const noTrunk = stand(); noTrunk[LM.leftHip].v = 0.2;
ok(bodyFromLandmarks(noTrunk, A) === null && bodyFromLandmarks(null, A) === null && bodyFromLandmarks([], A) === null, "no trunk, no landmarks: nothing to mirror");
const nan = stand(); nan[LM.leftKnee].x = NaN;
ok(!bodyFromLandmarks(nan, A)!.seg.thighL, "a broken number never reaches the skeleton");

// a person turned side-on has no sideways tilt invented from a tiny shoulder width
const side = stand(); side[LM.leftShoulder].x = 0.51; side[LM.rightShoulder].x = 0.49; side[LM.leftHip].x = 0.51; side[LM.rightHip].x = 0.49;
const sideBody = bodyFromLandmarks(side, A)!;
ok(sideBody.shoulderTilt === 0 && sideBody.hipTilt === 0 && sideBody.trunkShift === 0, "a side-on person is not given a made-up tilt");

// all directions are unit vectors
const unit = (v: V3 | undefined) => !v || near(Math.hypot(v[0], v[1], v[2]), 1, 1e-6);
ok(Object.values(armBody.seg).every(unit), "every limb direction is a unit vector");

// smoothing: a jump is eased in, a still person does not shake, a lost limb is held a moment and then let go
const sm = new BodySmoother(0.5, 3);
sm.push(rest);
const half = sm.push(armBody)!;
ok(half.seg.armL![0] > rest.seg.armL![0] && half.seg.armL![0] < armBody.seg.armL![0], "smoothing eases a limb toward its new direction");
const small = JSON.parse(JSON.stringify(rest)); small.trunkLean = 2;
const sm2 = new BodySmoother(1, 3); sm2.push(rest);
ok(sm2.push(small)!.trunkLean === 0, "a lean of a couple of degrees (depth noise) is held still");
const sm3 = new BodySmoother(0.5, 2); sm3.push(rest);
const gone = { ...rest, seg: { ...rest.seg } }; delete gone.seg.shinL;
ok(!!sm3.push(gone)!.seg.shinL && !!sm3.push(gone)!.seg.shinL && !sm3.push(gone)!.seg.shinL, "a lost limb is held for a short time, then let go");
ok(sm3.push(null) === null, "losing the person clears the mirror");

// every cue of every exercise can colour a part of the body
const metrics = new Set<string>();
for (const spec of CAMERA_SPECS) for (const cue of spec.cues) metrics.add(cue.metric);
const unmapped = [...metrics].filter((m) => regionsForMetric(m).length === 0);
ok(metrics.size > 20, "the exercises' cues must be found");
ok(unmapped.length === 0, `these cue metrics colour no part of the mirror: ${unmapped.join(", ")}`);

// wiring: lazy, on the device only, never in the Worker, guarded
const panel = read("src/components/rehabverse/formcheck/FormCheckPanel.tsx");
ok(/dynamic\(\(\) => import\("\.\/LiveMirror"\), \{ ssr: false \}\)/.test(panel), "the mirror (three.js) is loaded only when it is used, never on the server");
ok(/mirrorAutoOk\(\)/.test(panel) && /rememberMirrorOff\(\)/.test(panel), "the mirror starts by itself only on a capable device and switches itself off when the check slows");
ok(/data-pna-formcheck-mirror-toggle/.test(panel), "there is a 3D mirror button for every other device");
ok(/say\(hintText, "skip"\)/.test(panel), "set-up commands are spoken too");
for (const f of ["src/components/rehabverse/formcheck/LiveMirror.tsx", "src/lib/formcheck/live-body.ts", "src/lib/mirror-policy.ts"]) {
  ok(!/\bfetch\(|sendBeacon|XMLHttpRequest|WebSocket|localStorage/.test(read(f).replace(/skeleton-meta[^\n]*/g, "")) || f.endsWith("LiveMirror.tsx") && !/sendBeacon|XMLHttpRequest|WebSocket|localStorage/.test(read(f)), `${f} must not send or store anything`);
}
ok(!/toDataURL|getImageData|captureStream|MediaRecorder/.test(read("src/components/rehabverse/formcheck/LiveMirror.tsx")), "nothing is read back from the mirror's canvas or recorded");
const dayPages = ["src/app/rehabverse/me/day/[id]/page.tsx"].filter((f) => fs.existsSync(f));
for (const f of dayPages) ok(!/LiveMirror|live-body/.test(read(f)), `${f} (server page) must not import the mirror`);

// while the camera check is open only it speaks: the 3D guide behind it is silent and cannot cut its line short
const rec = read("src/lib/speech/recorded.ts");
ok(/export function enterStudio/.test(rec) && /export function leaveStudio/.test(rec), "the recorded voice must know when the camera check is open");
ok(/if \(studios > 0 && !studio\) return \{/.test(rec), "a line from anywhere but the camera check is not played while it is open");
ok(/if \(studios > 0 && !fromStudio && playback\.studio\) continue;/.test(rec), "a stop from anywhere but the camera check must not cut its instruction short");
ok(/for \(const playback of \[\.\.\.active\]\) if \(!playback\.studio\) playback\.cancel\(\)/.test(rec), "opening the camera check stops whatever the guide was saying");
ok(/\{ studio: true \}/.test(read("src/components/rehabverse/formcheck/useSay.ts")), "the camera check's own lines are marked as its own");
ok(/enterStudio\(\); return leaveStudio;/.test(panel), "the camera check claims the voice while open and gives it back on close");
ok(/studio: options\.studio/.test(read("src/lib/speech/voices.ts")), "speakText passes the camera check's mark down to the player");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Live 3D mirror: ${checks} checks passed (axes, smoothing, every exercise cue maps to a body part, lazy and on-device).`);
