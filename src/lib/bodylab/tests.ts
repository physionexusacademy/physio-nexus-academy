/**
 * The special-test and manual-therapy practice coach. A pose model sees one person, so the coach checks the POSITIONS and ANGLES a test or technique needs (the part a camera can
 * see) and says what to adjust. It never says a test is "positive" for a real patient and it cannot judge force, end-feel or pain: those stay with the clinician.
 */
import { LM, type Frame, type LandmarkName } from "../formcheck/types.ts";
import { angleAt, leanDeg, mean, percentile, pt, tiltDeg, type AnalysisResult, type Finding, type Flag, type Side } from "./analysis.ts";
import type { Bi } from "./types.ts";

const b = (en: string, ur: string): Bi => ({ en, ur });
type P = { x: number; y: number };
const dist = (a: P, c: P) => Math.hypot(a.x - c.x, a.y - c.y);
export type Check = { id: string; label: Bi; lo: number; hi: number; unit: "deg" | "ratio"; tooLow: Bi; tooHigh: Bi; measure: (f: Frame, side: Side) => number | null };
export type TestSpec = {
  id: string; kind: "test" | "manual"; name: Bi; view: "front" | "side"; sided: boolean;
  setup: Bi; checks: Check[]; teach: Bi; lesson: string; holdNeeded: number;
};

const n = (side: Side, part: string) => `${side}${part}` as LandmarkName;
const other = (s: Side): Side => (s === "left" ? "right" : "left");
const hipFlex = (f: Frame, s: Side) => { const sh = pt(f, n(s, "Shoulder")), hp = pt(f, n(s, "Hip")), kn = pt(f, n(s, "Knee")); return sh && hp && kn ? 180 - angleAt(sh, hp, kn) : null; };
const kneeAngle = (f: Frame, s: Side) => { const hp = pt(f, n(s, "Hip")), kn = pt(f, n(s, "Knee")), an = pt(f, n(s, "Ankle")); return hp && kn && an ? angleAt(hp, kn, an) : null; };
const kneeFlex = (f: Frame, s: Side) => { const a = kneeAngle(f, s); return a === null ? null : 180 - a; };
const shoulderAngle = (f: Frame, s: Side) => { const hp = pt(f, n(s, "Hip")), sh = pt(f, n(s, "Shoulder")), el = pt(f, n(s, "Elbow")); return hp && sh && el ? angleAt(hp, sh, el) : null; };
const elbowFlex = (f: Frame, s: Side) => { const sh = pt(f, n(s, "Shoulder")), el = pt(f, n(s, "Elbow")), wr = pt(f, n(s, "Wrist")); return sh && el && wr ? 180 - angleAt(sh, el, wr) : null; };

export const TESTS: TestSpec[] = [
  {
    id: "slr", kind: "test", name: b("Straight leg raise (SLR)", "Straight leg raise (SLR)"), view: "side", sided: true,
    setup: b("The person lies on their back with the tested leg nearest the camera. Slowly raise the straight leg, keeping the knee straight, and hold.", "Shakhs peeth ke bal let-ta hai, test wali taang camera ke qareeb. Seedhi taang dheere se oopar uthayein, knee seedha rakhein, aur roken."),
    checks: [
      { id: "hip", label: b("Hip raised between 30° and 70°", "Hip 30° se 70° ke beech uthi hui"), lo: 30, hi: 70, unit: "deg", tooLow: b("Raise the leg higher.", "Taang aur oopar uthayein."), tooHigh: b("Lower the leg a little: the usual neural-tension zone is 30-70°.", "Taang thori neeche karein: aam neural-tension zone 30-70° hai."), measure: (f, s) => hipFlex(f, s) },
      { id: "knee", label: b("Knee kept straight", "Knee seedha"), lo: 165, hi: 181, unit: "deg", tooLow: b("Straighten the knee.", "Knee seedha karein."), tooHigh: b("", ""), measure: (f, s) => kneeAngle(f, s) },
    ],
    teach: b("A positive SLR reproduces the patient's leg pain between about 30 and 70 degrees of hip flexion and suggests lumbar nerve root irritation. Pain from hamstring tightness is usually felt behind the thigh and eases with ankle plantarflexion.", "Positive SLR mein 30 se 70 degree hip flexion ke beech marez ka taang ka dard dobara aata hai aur lumbar nerve root ki jalan ka ishara hota hai. Hamstring ki tightness ka dard aam tor par thigh ke peeche hota hai aur ankle plantarflexion se kam ho jata hai."),
    lesson: "/learn/lumbar-radicular-pain-and-spinal-stenosis", holdNeeded: 2,
  },
  {
    id: "hawkins", kind: "test", name: b("Hawkins-Kennedy position", "Hawkins-Kennedy position"), view: "side", sided: true,
    setup: b("Standing or sitting side-on to the camera, arm nearest the camera. Raise the arm forward to 90° with the elbow bent to 90°, then hold (the examiner then turns the forearm down to internally rotate).", "Camera ki taraf side kar ke khade ya baithe, bazoo camera ke qareeb. Bazoo aage 90° tak uthayein aur kohni 90° mood kar roken (examiner phir forearm neeche kar ke internal rotation karta hai)."),
    checks: [
      { id: "shoulder", label: b("Shoulder raised to about 90°", "Kandha taqriban 90° tak uthaa hua"), lo: 80, hi: 100, unit: "deg", tooLow: b("Raise the arm a little higher.", "Bazoo thora aur oopar uthayein."), tooHigh: b("Lower the arm a little.", "Bazoo thora neeche karein."), measure: (f, s) => shoulderAngle(f, s) },
      { id: "elbow", label: b("Elbow bent to about 90°", "Kohni taqriban 90° mudi hui"), lo: 80, hi: 100, unit: "deg", tooLow: b("Bend the elbow more.", "Kohni zyada modein."), tooHigh: b("Straighten the elbow slightly.", "Kohni thori seedhi karein."), measure: (f, s) => elbowFlex(f, s) },
    ],
    teach: b("A positive Hawkins-Kennedy test reproduces shoulder pain when the arm is internally rotated at 90° of flexion. It suggests subacromial pain or rotator cuff-related pain but is not specific on its own.", "Positive Hawkins-Kennedy mein 90° flexion par internal rotation se kandhe ka dard dobara aata hai. Yeh subacromial dard ya rotator cuff se mutalliq dard ka ishara hai lekin akela specific nahi."),
    lesson: "/learn/subacromial-shoulder-pain-and-rotator-cuff-related-pain", holdNeeded: 2,
  },
  {
    id: "neer", kind: "test", name: b("Neer impingement position", "Neer impingement position"), view: "side", sided: true,
    setup: b("Standing side-on to the camera, arm nearest the camera. The examiner raises the straight arm forward as far as possible; for practice, raise it yourself as high as comfortable and hold.", "Camera ki taraf side kar ke khade, bazoo camera ke qareeb. Examiner seedhe bazoo ko jitna ho sake aage se oopar uthata hai; practice ke liye aap khud aaram se jitna oopar ho sake uthayein aur roken."),
    checks: [
      { id: "shoulder", label: b("Arm raised to 140° or more", "Bazoo 140° ya zyada uthaa hua"), lo: 140, hi: 181, unit: "deg", tooLow: b("Raise the arm higher, toward the ear.", "Bazoo aur oopar, kaan ki taraf uthayein."), tooHigh: b("", ""), measure: (f, s) => shoulderAngle(f, s) },
      { id: "elbow", label: b("Elbow kept straight", "Kohni seedhi"), lo: 0, hi: 20, unit: "deg", tooLow: b("", ""), tooHigh: b("Straighten the elbow.", "Kohni seedhi karein."), measure: (f, s) => elbowFlex(f, s) },
    ],
    teach: b("A positive Neer test reproduces pain when the arm is raised in the scapular plane, pressing the greater tuberosity toward the acromion. It suggests subacromial pain; a negative result does not rule it out.", "Positive Neer test mein scapular plane mein bazoo uthane par dard dobara aata hai. Yeh subacromial dard ka ishara hai; negative nateeja is ko rule out nahi karta."),
    lesson: "/learn/rotator-cuff-disorders-and-subacromial-pain-syndrome-tests-reasoning-and-treatment", holdNeeded: 2,
  },
  {
    id: "thomas", kind: "test", name: b("Thomas test position", "Thomas test position"), view: "side", sided: true,
    setup: b("Sit at the very end of a firm table, lie back while hugging the OTHER knee to the chest, and let the tested leg hang. The tested side should be nearest the camera.", "Sakht table ke bilkul kinare par baithein, peeche let jayein, DOOSRE knee ko seene se lagayein, aur test wali taang latakne dein. Test wali taraf camera ke qareeb ho."),
    checks: [
      { id: "held", label: b("Opposite knee hugged to the chest (hip bent 100° or more)", "Doosra knee seene se laga hua (hip 100° ya zyada mudi hui)"), lo: 100, hi: 181, unit: "deg", tooLow: b("Pull the other knee closer to the chest so the lower back stays flat.", "Doosre knee ko seene ke qareeb khenchein taake kamar flat rahe."), tooHigh: b("", ""), measure: (f, s) => hipFlex(f, other(s)) },
      { id: "tested", label: b("Tested leg hanging (hip near 0° or below)", "Test wali taang latakti hui (hip 0° ke qareeb ya neeche)"), lo: -40, hi: 15, unit: "deg", tooLow: b("", ""), tooHigh: b("The tested hip is staying bent: this can mean a tight hip flexor. Note how high the thigh stays.", "Test wala hip mudha reh raha hai: yeh tight hip flexor ka ishara ho sakta hai. Note karein thigh kitna oopar rehta hai."), measure: (f, s) => hipFlex(f, s) },
    ],
    teach: b("In a positive Thomas test the tested thigh stays above the table, suggesting a tight iliopsoas; if the knee extends when the thigh is held, rectus femoris is involved; if the hip falls into abduction, think of the iliotibial band.", "Positive Thomas test mein test wali thigh table se oopar rehti hai jo tight iliopsoas ka ishara hai; agar thigh pakadne par knee seedha ho to rectus femoris shamil hai; agar hip abduction mein gir jaye to iliotibial band par ghaur karein."),
    lesson: "/learn/hip-kinesiology", holdNeeded: 2,
  },
  {
    id: "lachman", kind: "test", name: b("Lachman test position", "Lachman test position"), view: "side", sided: true,
    setup: b("Lying on the back, tested leg nearest the camera, with the knee bent about 20-30° (a small pillow can help). Relax the thigh and hold still.", "Peeth ke bal let kar, test wali taang camera ke qareeb, knee taqriban 20-30° mudi hui (chhota takiya madad karta hai). Thigh dheeli rakhein aur saakin rahein."),
    checks: [
      { id: "knee", label: b("Knee bent 20°-30°", "Knee 20°-30° mudi hui"), lo: 20, hi: 30, unit: "deg", tooLow: b("Bend the knee a little more.", "Knee thori aur modein."), tooHigh: b("Straighten the knee a little.", "Knee thori seedhi karein."), measure: (f, s) => kneeFlex(f, s) },
    ],
    teach: b("In a positive Lachman test the tibia translates forward with a soft or absent end-point compared with the other knee, suggesting an ACL tear. The camera can check the knee angle only, not the translation or the end-feel.", "Positive Lachman test mein tibia doosre knee ke muqable naram ya ghair maujood end-point ke sath aage khisakti hai jo ACL tear ka ishara hai. Camera sirf knee ka angle check karta hai, khisakna ya end-feel nahi."),
    lesson: "/learn/knee-screw-home-and-acl-loading", holdNeeded: 2,
  },
  {
    id: "faber", kind: "test", name: b("FABER (Patrick) position", "FABER (Patrick) position"), view: "front", sided: true,
    setup: b("Lying on the back, place the tested foot on top of the other knee (a figure-4) and let the tested knee fall outward. The camera should look at the person from the foot end or from above.", "Peeth ke bal let kar, test wala paon doosre knee ke oopar rakhein (figure-4) aur test wala knee bahar girne dein. Camera paon ki taraf se ya oopar se dekhe."),
    checks: [
      { id: "knee", label: b("Tested knee bent about 90°", "Test wala knee taqriban 90° mudha hua"), lo: 70, hi: 110, unit: "deg", tooLow: b("Bring the heel closer to the other knee.", "Edi ko doosre knee ke qareeb layein."), tooHigh: b("Let the knee bend more.", "Knee ko zyada mudne dein."), measure: (f, s) => kneeFlex(f, s) },
      { id: "foot", label: b("Foot resting on the other knee", "Paon doosre knee par rakha hua"), lo: 0, hi: 0.5, unit: "ratio", tooLow: b("", ""), tooHigh: b("Place the ankle on top of the opposite knee.", "Ankle ko doosre knee ke oopar rakhein."), measure: (f, s) => { const an = pt(f, n(s, "Ankle")), ok = pt(f, n(other(s), "Knee")), kn = pt(f, n(s, "Knee")); return an && ok && kn ? dist(an, ok) / (dist(an, kn) || 1) : null; } },
    ],
    teach: b("Pain in the groin on FABER suggests an intra-articular hip source; pain at the back of the pelvis suggests the sacroiliac joint. Reduced range alone (knee staying high) can mean hip stiffness.", "FABER par groin ka dard hip joint ke andar ki wajah ka ishara hai; pelvis ke peeche dard sacroiliac joint ka ishara hai. Sirf range kam hona (knee ooncha rehna) hip ki akrahat ho sakti hai."),
    lesson: "/learn/pelvic-girdle-and-hip-joint", holdNeeded: 2,
  },
  {
    id: "therapist", kind: "manual", name: b("Therapist posture for manual therapy", "Manual therapy ke liye therapist ki posture"), view: "side", sided: false,
    setup: b("Stand as you would to apply a technique: feet apart, knees soft, leaning toward the work. The camera should see you from the side. Hold the position for a few seconds.", "Technique lagane ki tarah khade hon: paon phailaye, knees naram, kaam ki taraf jhukao. Camera aap ko side se dekhe. Position kuch second roken."),
    checks: [
      { id: "lean", label: b("Trunk leaning no more than 30° from upright", "Trunk seedhe se 30° se zyada na jhuka ho"), lo: 0, hi: 30, unit: "deg", tooLow: b("", ""), tooHigh: b("Lower your body by bending the knees instead of rounding forward: this protects your back.", "Aage jhukne ke bajaye knees modein: is se aap ki kamar mehfooz rehti hai."), measure: (f) => { const lh = pt(f, "leftHip"), rh = pt(f, "rightHip"), ls = pt(f, "leftShoulder"), rs = pt(f, "rightShoulder"); return lh && rh && ls && rs ? Math.abs(leanDeg({ x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 }, { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 })) : null; } },
      { id: "knee", label: b("Knees softly bent (10°-45°)", "Knees naram mudi hui (10°-45°)"), lo: 10, hi: 45, unit: "deg", tooLow: b("Soften the knees: locked knees cost you power and control.", "Knees naram karein: band knees se taqat aur control kam hota hai."), tooHigh: b("Stand a little taller: very deep knees tire you quickly.", "Thora oonche khade hon: bohat gehre knees jaldi thaka dete hain."), measure: (f) => { const a = kneeFlex(f, "left"), c = kneeFlex(f, "right"); return a !== null && c !== null ? (a + c) / 2 : a ?? c; } },
    ],
    teach: b("Good therapist posture keeps the spine long, the knees soft and the weight moving from the legs, which protects you over a long clinic day and gives smoother, more controlled technique. The camera checks posture only, not the force you apply.", "Achhi posture mein reedh lambi, knees naram aur wazan taangon se aata hai, jo lambe clinic din mein aap ko mehfooz rakhta hai aur technique ko ziyada nafees aur control mein rakhta hai. Camera sirf posture check karta hai, aap ka lagaya hua zor nahi."),
    lesson: "/learn/lumbopelvic-control-load-transfer-and-feedforward-activation", holdNeeded: 2,
  },
  {
    id: "rolling", kind: "manual", name: b("Lumbar rotation set-up (hook-lying, patient position)", "Lumbar rotation set-up (hook-lying, marez ki position)"), view: "side", sided: true,
    setup: b("The person lies on their back with hips and knees bent (hook-lying) so the lower back is relaxed before knees are rolled to one side. The camera should see them from the side.", "Shakhs peeth ke bal hips aur knees mod kar let-ta hai (hook-lying) taake knees ek taraf rolling se pehle kamar dheeli ho. Camera side se dekhe."),
    checks: [
      { id: "hip", label: b("Hips bent about 50°-70°", "Hips taqriban 50°-70° mudi hui"), lo: 50, hi: 70, unit: "deg", tooLow: b("Draw the feet closer to the buttocks.", "Paon ko kulhon ke qareeb layein."), tooHigh: b("Slide the feet a little further away.", "Paon ko thora door sarkayein."), measure: (f, s) => hipFlex(f, s) },
      { id: "knee", label: b("Knees bent about 80°-110°", "Knees taqriban 80°-110° mudi hui"), lo: 80, hi: 110, unit: "deg", tooLow: b("Bend the knees more.", "Knees aur modein."), tooHigh: b("Let the knees straighten slightly.", "Knees ko thora seedha hone dein."), measure: (f, s) => kneeFlex(f, s) },
    ],
    teach: b("A relaxed hook-lying position lets the lumbar spine rotate with the legs as a gentle mobilisation. Check the patient is comfortable and that no pain spreads down the leg before progressing.", "Dheeli hook-lying position mein lumbar spine taangon ke sath narmi se rotate hoti hai. Aage barhne se pehle dekhein ke marez aaramdeh hai aur taang mein dard nahi phail raha."),
    lesson: "/learn/lumbar-vertebrae-and-discs", holdNeeded: 2,
  },
];

export const testById = (id: string) => TESTS.find((t) => t.id === id);

export type CheckState = { id: string; value: number | null; status: "ok" | "low" | "high" | "unseen" };
export function readChecks(spec: TestSpec, f: Frame, side: Side): CheckState[] {
  return spec.checks.map((c) => {
    const v = c.measure(f, side);
    if (v === null || Number.isNaN(v)) return { id: c.id, value: null, status: "unseen" as const };
    return { id: c.id, value: Math.round(v * 10) / 10, status: v < c.lo ? ("low" as const) : v > c.hi ? ("high" as const) : ("ok" as const) };
  });
}

/** After the recording: how much of the time each check was met, the best uninterrupted hold, and what to adjust. */
export function analyseCoach(frames: Frame[], spec: TestSpec, side: Side): AnalysisResult & { coach: { feedback: Bi[]; best: number } } {
  const seen = frames.filter((f) => f.lm.filter((l) => l.v >= 0.5).length >= 12);
  const seconds = frames.length > 1 ? (frames[frames.length - 1].t - frames[0].t) / 1000 : 0;
  const empty = { coach: { feedback: [] as Bi[], best: 0 }, findings: [] as Finding[], faults: [] as string[], frames: frames.length, seconds: Math.round(seconds * 10) / 10 };
  const dark = frames.length > 0 && mean(frames.map((f) => f.luma ?? 130)) < 45;
  if (dark) return { ok: false, reason: "too_dark", ...empty };
  if (frames.length < 20) return { ok: false, reason: "too_few_frames", ...empty };
  if (seen.length < frames.length * 0.4) return { ok: false, reason: "no_person", ...empty };
  const states = seen.map((f) => readChecks(spec, f, side));
  const allOk = states.map((s) => s.every((c) => c.status === "ok"));
  let best = 0, run: number[] = [];
  seen.forEach((f, i) => { if (allOk[i]) run.push(f.t); else { if (run.length > 1) best = Math.max(best, (run[run.length - 1] - run[0]) / 1000); run = []; } });
  if (run.length > 1) best = Math.max(best, (run[run.length - 1] - run[0]) / 1000);
  const findings: Finding[] = [];
  const feedback: Bi[] = [];
  spec.checks.forEach((c, ci) => {
    const vals = states.map((s) => s[ci]).filter((s) => s.value !== null);
    if (vals.length < 10) { findings.push({ id: `chk_${spec.id}_${c.id}`, value: 0, unit: c.unit, margin: 0, flag: "flag", note: "unseen" }); feedback.push(b(`${c.label.en}: the camera could not see this part clearly. Check the framing and the light.`, `${c.label.ur}: camera is hisse ko saaf nahi dekh saka. Framing aur roshni check karein.`)); return; }
    const inRange = vals.filter((s) => s.status === "ok").length / vals.length;
    const median = percentile(vals.map((s) => s.value as number), 0.5);
    const flag: Flag = inRange >= 0.7 ? "ok" : inRange >= 0.4 ? "watch" : "flag";
    findings.push({ id: `chk_${spec.id}_${c.id}`, value: Math.round(median * 10) / 10, unit: c.unit, margin: c.unit === "deg" ? 6 : 0.1, flag, note: `${Math.round(inRange * 100)}` });
    if (flag !== "ok") { const lowMore = vals.filter((s) => s.status === "low").length >= vals.filter((s) => s.status === "high").length; const fix = lowMore ? c.tooLow : c.tooHigh; if (fix.en) feedback.push(b(`${c.label.en}: ${fix.en}`, `${c.label.ur}: ${fix.ur}`)); }
  });
  findings.push({ id: "holdBest", value: Math.round(best * 10) / 10, unit: "ratio", margin: 0.5, flag: best >= spec.holdNeeded ? "ok" : best >= spec.holdNeeded / 2 ? "watch" : "flag" });
  if (best < spec.holdNeeded) feedback.push(b(`Hold the full position steadily for at least ${spec.holdNeeded} seconds (best this time: ${Math.round(best * 10) / 10} s).`, `Poori position kam az kam ${spec.holdNeeded} second sthir rakhein (is baar behtareen: ${Math.round(best * 10) / 10} s).`));
  if (!feedback.length) feedback.push(b("The position matched the checklist. Good set-up.", "Position checklist se mil gayi. Achha set-up."));
  void tiltDeg; void LM;
  return { ok: true, ...empty, findings, faults: [], coach: { feedback, best: Math.round(best * 10) / 10 } };
}

/** Rhythm of a repeated oscillation (for example a mobilisation): how many cycles per second and how even they are. Rhythm only: a camera cannot measure force or grade. */
export function analyseOscillation(frames: Frame[], side: Side): AnalysisResult & { coach: { feedback: Bi[]; best: number } } {
  const seen = frames.filter((f) => f.lm.filter((l) => l.v >= 0.5).length >= 8);
  const seconds = frames.length > 1 ? (frames[frames.length - 1].t - frames[0].t) / 1000 : 0;
  const empty = { coach: { feedback: [] as Bi[], best: 0 }, findings: [] as Finding[], faults: [] as string[], frames: frames.length, seconds: Math.round(seconds * 10) / 10 };
  if (frames.length < 20) return { ok: false, reason: "too_few_frames", ...empty };
  if (seen.length < frames.length * 0.4) return { ok: false, reason: "no_person", ...empty };
  if (seconds < 5) return { ok: false, reason: "too_short", ...empty };
  const ys: { t: number; y: number }[] = [];
  for (const f of seen) { const w = pt(f, n(side, "Wrist")), sh = pt(f, n(side, "Shoulder")), ot = pt(f, n(other(side), "Shoulder")); if (w && sh && ot) ys.push({ t: f.t / 1000, y: w.y / (dist(sh, ot) || 1) }); }
  if (ys.length < 20) return { ok: false, reason: "no_person", ...empty };
  const smooth = ys.map((p, i) => ({ t: p.t, y: mean(ys.slice(Math.max(0, i - 2), i + 3).map((q) => q.y)) }));
  const trend = (i: number) => mean(smooth.slice(Math.max(0, i - 12), i + 13).map((q) => q.y));
  const d = smooth.map((p, i) => p.y - trend(i));
  const amp = percentile(d, 0.95) - percentile(d, 0.05);
  if (amp < 0.04) return { ok: false, reason: "no_movement", ...empty };
  const peaks: { t: number; v: number }[] = [];
  for (let i = 2; i < d.length - 2; i++) if (d[i] > d[i - 1] && d[i] >= d[i + 1] && d[i] > d[i - 2] && d[i] >= d[i + 2] && d[i] > amp * 0.15) { if (!peaks.length || smooth[i].t - peaks[peaks.length - 1].t > 0.25) peaks.push({ t: smooth[i].t, v: d[i] }); }
  if (peaks.length < 4) return { ok: false, reason: "no_movement", ...empty };
  const periods = peaks.slice(1).map((p, i) => p.t - peaks[i].t);
  const hz = 1 / mean(periods);
  const cv = (s: number[]) => { const m = mean(s); return m ? (Math.sqrt(mean(s.map((x) => (x - m) ** 2))) / m) * 100 : 0; };
  const rhythmCv = cv(periods), ampCv = cv(peaks.map((p) => p.v));
  const findings: Finding[] = [
    { id: "oscHz", value: Math.round(hz * 100) / 100, unit: "ratio", margin: 0.2, flag: hz >= 0.8 && hz <= 2.2 ? "ok" : "watch" },
    { id: "oscRhythm", value: Math.round(rhythmCv), unit: "pct", margin: 5, flag: rhythmCv <= 20 ? "ok" : rhythmCv <= 35 ? "watch" : "flag" },
    { id: "oscAmplitude", value: Math.round(ampCv), unit: "pct", margin: 5, flag: ampCv <= 25 ? "ok" : ampCv <= 40 ? "watch" : "flag" },
  ];
  const feedback: Bi[] = [];
  if (hz < 0.8) feedback.push(b("The oscillations are slow. Aim for about 1-2 per second for a Grade III-IV style rhythm.", "Oscillations sust hain. Grade III-IV jaisi rhythm ke liye taqriban 1-2 per second rakhein."));
  if (hz > 2.2) feedback.push(b("The oscillations are fast. Slow down so each one is controlled.", "Oscillations tez hain. Dheere karein taake har ek controlled ho."));
  if (rhythmCv > 20) feedback.push(b("The timing is uneven. Count a steady beat (for example \"one-and, two-and\").", "Timing barabar nahi. Aik hamwar beat ginein (maslan \"ek-aur, do-aur\")."));
  if (ampCv > 25) feedback.push(b("The size of each push varies. Keep the movement the same size each time.", "Har dhakke ka size badalta hai. Har baar harkat ka size aik jaisa rakhein."));
  if (!feedback.length) feedback.push(b("Steady, even rhythm. The camera cannot judge force or grade: that stays with your clinical feel.", "Hamwar rhythm. Camera zor ya grade nahi parakh sakta: woh aap ke clinical ehsas par hai."));
  return { ok: true, ...empty, findings, faults: [], coach: { feedback, best: 0 } };
}
