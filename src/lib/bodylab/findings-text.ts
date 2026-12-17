import type { AnalysisResult, Finding } from "./analysis.ts";
import { causesFor } from "./causes.ts";
import { TESTS } from "./tests.ts";
import type { Bi, LabSection, LabToolId } from "./types.ts";

const b = (en: string, ur: string): Bi => ({ en, ur });

export const FINDING_TEXT: Record<string, { label: Bi; what: Bi }> = {
  cadence: { label: b("Cadence", "Qadam ki raftaar"), what: b("Steps per minute. Adults usually walk about 100-120.", "Ek minute mein qadam. Bade aam tor par 100-120 chalte hain.") },
  pelvicTilt: { label: b("Pelvic tilt range", "Pelvis ke jhukao ki range"), what: b("How far the hip line tips during walking. Large tipping can mean weak hip abductors.", "Chalte hue hip line kitni jhukti hai. Zyada jhukao kamzor hip abductors ka ishara ho sakta hai.") },
  shoulderTilt: { label: b("Shoulder tilt range", "Kandhon ke jhukao ki range"), what: b("How far the shoulder line tips during walking.", "Chalte hue kandhon ki line kitni jhukti hai.") },
  trunkSway: { label: b("Trunk side-sway", "Trunk ka side mein hilna"), what: b("How much the upper body sways sideways over the hips.", "Upper body hips ke oopar kitni side mein hilti hai.") },
  trunkLean: { label: b("Trunk lean", "Trunk ka jhukao"), what: b("Average lean of the trunk from upright (side lean from the front, forward lean from the side).", "Trunk ka seedhe se ausat jhukao (saamne se side ka, side se aage ka).") },
  stepAsymmetry: { label: b("Foot lift difference", "Paon uthne ka farq"), what: b("How much more one foot lifts or swings than the other (1.0 means equal).", "Aik paon dusre se kitna zyada uthta ya jhoolta hai (1.0 matlab barabar).") },
  squatDepth: { label: b("Squat depth", "Squat ki gehrai"), what: b("How far the hips lowered, as a percentage of standing hip height. About 50% is a parallel squat.", "Hips kitne neeche gaye, khade hone ki unchai ke fisad mein. Taqriban 50% parallel squat hai.") },
  kneeValgus: { label: b("Knees drifting inward", "Knees ka andar jana"), what: b("How far the knee falls inward from a straight hip-to-ankle line at the bottom, as a percentage of thigh length.", "Neeche par knee seedhi hip-se-ankle line se kitna andar gira, thigh ki lambai ke fisad mein.") },
  hipShift: { label: b("Hip shift to one side", "Hips ka aik taraf shift hona"), what: b("How far the hips moved sideways away from the middle of the feet at the bottom.", "Neeche par hips paon ke beech se kitne side mein hate.") },
  squatShoulderTilt: { label: b("Shoulder tilt in the squat", "Squat mein kandhon ka jhukao"), what: b("Average tilt of the shoulder line at the bottom.", "Neeche par kandhon ki line ka ausat jhukao.") },
  squatLean: { label: b("Forward lean in the squat", "Squat mein aage jhukao"), what: b("Trunk angle from upright at the bottom of a side-view squat.", "Side view squat mein neeche par trunk ka seedhe se angle.") },
  holdSeconds: { label: b("Hold time (one leg)", "Hold ka waqt (ek taang)"), what: b("How many seconds one foot stayed off the floor. Ten seconds or more is a reasonable goal for adults.", "Aik paon kitne second zameen se utha raha. Bado ke liye das second ya zyada munasib hadaf hai.") },
  pelvicDrop: { label: b("Pelvic tilt on one leg", "Ek taang par pelvis ka jhukao"), what: b("Average tilt of the hip line while standing on one leg.", "Ek taang par khade hue hip line ka ausat jhukao.") },
  stanceSway: { label: b("Trunk sway on one leg", "Ek taang par trunk ka hilna"), what: b("How much the trunk swayed side to side while standing on one leg.", "Ek taang par khade hue trunk side mein kitna hila.") },
  rom_knee: { label: b("Knee bend (flexion)", "Knee ka mudna (flexion)"), what: b("The greatest knee bend the camera saw. Typical full range is about 135°.", "Camera ne knee ka sab se zyada mudna dekha. Aam poori range taqriban 135° hai.") },
  rom_elbow: { label: b("Elbow bend (flexion)", "Kohni ka mudna (flexion)"), what: b("The greatest elbow bend the camera saw. Typical full range is about 145°.", "Camera ne kohni ka sab se zyada mudna dekha. Aam poori range taqriban 145° hai.") },
  rom_shoulderAbd: { label: b("Shoulder raised to the side (abduction)", "Kandha side se oopar (abduction)"), what: b("The highest the arm went to the side. Typical full range is about 180°.", "Bazoo side se sab se oopar kahan gaya. Aam poori range taqriban 180° hai.") },
  rom_shoulderFlex: { label: b("Shoulder raised forward (flexion)", "Kandha aage se oopar (flexion)"), what: b("The highest the arm went forward. Typical full range is about 180°.", "Bazoo aage se sab se oopar kahan gaya. Aam poori range taqriban 180° hai.") },
  rom_hip: { label: b("Hip bend (flexion)", "Hip ka mudna (flexion)"), what: b("The greatest hip bend the camera saw. Typical full range is about 120°.", "Camera ne hip ka sab se zyada mudna dekha. Aam poori range taqriban 120° hai.") },
  rom_trunk: { label: b("Trunk side-bend", "Trunk ka side mein jhukna"), what: b("The greatest side-bend of the trunk toward the chosen side. Typical range is about 35°.", "Chuni hui taraf trunk ka sab se zyada jhukna. Aam range taqriban 35° hai.") },
  romPct: { label: b("Share of the usual range", "Aam range ka hissa"), what: b("The measured peak as a percentage of the usual full range for this movement. 90% or more is within the usual range.", "Napa gaya peak is harkat ki aam poori range ke fisad mein. 90% ya zyada aam range hai.") },
  kneePeakDiff: { label: b("Knee bend difference", "Knee ke mudne ka farq"), what: b("Difference between the left and right knee's greatest bend while walking.", "Chalte hue dayen aur bayen knee ke sab se zyada mudne ka farq.") },
};

// one label per coach check, built from the test list so a new test needs no second table
for (const t of TESTS) for (const c of t.checks) FINDING_TEXT[`chk_${t.id}_${c.id}`] = { label: c.label, what: b(`Typical reading while the position was held. The target range is ${c.lo}-${c.hi}${c.unit === "deg" ? "°" : ""}.`, `Position ke dauran aam reading. Hadaf ki range ${c.lo}-${c.hi}${c.unit === "deg" ? "°" : ""} hai.`) };
FINDING_TEXT.holdBest = { label: b("Best steady hold", "Behtareen sthir hold"), what: b("The longest time every check was met at once.", "Sab se lambi muddat jis mein sab checks aik sath poore hue.") };
FINDING_TEXT.oscHz = { label: b("Oscillations per second", "Oscillations per second"), what: b("How many push-and-release cycles per second. About 1-2 is a common teaching rhythm.", "Har second mein kitne push-release cycles. Taqriban 1-2 aam teaching rhythm hai.") };
FINDING_TEXT.oscRhythm = { label: b("Timing unevenness", "Timing ka na-hamwar hona"), what: b("How much the time between cycles varies (lower is steadier).", "Cycles ke beech waqt kitna badalta hai (kam ka matlab hamwar).") };
FINDING_TEXT.oscAmplitude = { label: b("Size unevenness", "Size ka na-hamwar hona"), what: b("How much the size of each cycle varies (lower is more even).", "Har cycle ka size kitna badalta hai (kam ka matlab hamwar).") };

export const UNIT: Record<Finding["unit"], string> = { deg: "°", pct: "%", spm: " steps/min", ratio: "×" };
const SECONDS = new Set(["holdSeconds", "holdBest"]);
export const fmt = (f: Finding) => (f.id === "oscHz" ? `${f.value} Hz` : f.id.startsWith("chk_") && f.unit === "ratio" ? `${f.value}` : SECONDS.has(f.id) ? `${f.value} s` : `${f.value}${UNIT[f.unit]}`);
export const fmtMargin = (f: Finding) => (f.id === "oscHz" ? `± ${f.margin} Hz` : f.id.startsWith("chk_") && f.unit === "ratio" ? `± ${f.margin}` : SECONDS.has(f.id) ? `± ${f.margin} s` : `± ${f.margin}${f.unit === "spm" ? "" : UNIT[f.unit]}`);

export const WARNING_TEXT: Record<string, Bi> = {
  framing: b("Part of the body was at the edge of the picture or the feet were not always visible. Step back so head to feet stay inside the picture; numbers may be less reliable.", "Jism ka koi hissa picture ke kinare par tha ya paon hamesha nazar nahi aaye. Peeche hatein taake sar se paon tak andar rahe; numbers kam bharose ke ho sakte hain."),
  wrong_view: b("The body looks turned the other way from the view you chose (front or side). Check the view setting and film again for a reliable reading.", "Jism us view se ulta nazar aata hai jo aap ne chuna (front ya side). View check karke dobara record karein."),
  noisy: b("The skeleton was shaky in this clip (poor light or a moving camera), so the margins are wider. Use good light and rest the phone on something steady.", "Is clip mein skeleton hil raha tha (roshni kam ya camera hil raha tha), is liye margins zyada hain. Achhi roshni lein aur phone kisi saakin cheez par rakhein."),
  low_fps: b("The phone recorded too few pictures per second, so quick movements may be missed. Close other apps and try again.", "Phone ne har second mein kam pictures li, tez harkat chhoot sakti hai. Doosri apps band karke dobara koshish karein."),
};

export const FLAG_TEXT: Record<Finding["flag"], Bi> = { ok: b("Within the usual range", "Aam range mein"), watch: b("Worth watching", "Nazar rakhne wali"), flag: b("Clearly outside the usual range", "Aam range se wazeh bahar") };

export const PROBLEM_TEXT: Record<NonNullable<AnalysisResult["reason"]>, Bi> = {
  too_few_frames: b("The camera did not record enough frames. Try again.", "Camera ne kaafi frames record nahi kiye. Dobara koshish karein."),
  no_person: b("The whole body was not clearly visible. Stand back so head to feet fit in the picture, with good light.", "Poora jism saaf nazar nahi aaya. Peeche hatein taake sar se paon tak picture mein aaye, aur roshni achhi ho."),
  too_dark: b("The picture is too dark. Move to a brighter place.", "Picture bohat andhi hai. Roshan jagah par jayein."),
  no_movement: b("No squat or single-leg lift was seen. Make sure the whole body is in view and do the movement clearly.", "Koi squat ya ek taang uthana nazar nahi aaya. Poora jism nazar aaye aur harkat wazeh karein."),
  too_short: b("The clip was too short. Record at least 5 seconds of walking.", "Clip bohat chhoti thi. Kam az kam 5 second chalne ki recording karein."),
};

/** A result turned into one small saved section (text and numbers only). */
export function toSection(tool: LabToolId, result: AnalysisResult, title: Bi, at: string, extra: Bi[] = []): LabSection {
  const flagged = result.findings.filter((f) => f.flag !== "ok");
  const summary: Bi[] = flagged.length
    ? flagged.map((f) => b(`${FINDING_TEXT[f.id]?.label.en ?? f.id}: ${fmt(f)} (${FLAG_TEXT[f.flag].en.toLowerCase()}).`, `${FINDING_TEXT[f.id]?.label.ur ?? f.id}: ${fmt(f)} (${FLAG_TEXT[f.flag].ur.toLowerCase()}).`))
    : [b("No clear differences were found by the camera in this clip. That does not rule out a problem.", "Camera ko is clip mein koi wazeh farq nahi mila. Is ka matlab yeh nahi ke koi masla nahi.")];
  return {
    id: `${tool}-${at}`, tool, at, title,
    summary: [...summary, ...(result.quality?.warnings ?? []).map((w) => WARNING_TEXT[w]).filter(Boolean), ...extra],
    metrics: result.findings.map((f) => ({ label: FINDING_TEXT[f.id]?.label ?? b(f.id, f.id), value: fmt(f), margin: fmtMargin(f), note: FINDING_TEXT[f.id]?.what })),
    causes: causesFor(result.faults),
  };
}

/** A coach result (special test or manual-therapy practice) as one small saved section: the feedback lines first, then what the test is for. */
export function coachSection(tool: LabToolId, result: AnalysisResult, title: Bi, at: string, feedback: Bi[], teach?: Bi): LabSection {
  return {
    id: `${tool}-${at}`, tool, at, title,
    summary: [...feedback, ...(teach ? [b(`What this is for: ${teach.en}`, `Yeh kis liye hai: ${teach.ur}`)] : [])],
    metrics: result.findings.map((f) => ({ label: FINDING_TEXT[f.id]?.label ?? b(f.id, f.id), value: fmt(f), margin: fmtMargin(f), note: FINDING_TEXT[f.id]?.what })),
  };
}
