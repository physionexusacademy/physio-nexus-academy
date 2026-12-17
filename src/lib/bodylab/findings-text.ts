import type { AnalysisResult, Finding } from "./analysis.ts";
import { causesFor } from "./causes.ts";
import type { Bi, LabSection, LabToolId } from "./types.ts";

const b = (en: string, ur: string): Bi => ({ en, ur });

export const FINDING_TEXT: Record<string, { label: Bi; what: Bi }> = {
  cadence: { label: b("Cadence", "Qadam ki raftaar"), what: b("Steps per minute. Adults usually walk about 100-120.", "Ek minute mein qadam. Bade aam tor par 100-120 chalte hain.") },
  pelvicTilt: { label: b("Pelvic tilt range", "Pelvis ke jhukao ki range"), what: b("How far the hip line tips during walking. Large tipping can mean weak hip abductors.", "Chalte hue hip line kitni jhukti hai. Zyada jhukao kamzor hip abductors ka ishara ho sakta hai.") },
  shoulderTilt: { label: b("Shoulder tilt range", "Kandhon ke jhukao ki range"), what: b("How far the shoulder line tips during walking.", "Chalte hue kandhon ki line kitni jhukti hai.") },
  trunkSway: { label: b("Trunk side-sway", "Trunk ka side mein hilna"), what: b("How much the upper body sways sideways over the hips.", "Upper body hips ke oopar kitni side mein hilti hai.") },
  trunkLean: { label: b("Trunk lean", "Trunk ka jhukao"), what: b("Average lean of the trunk from upright (side lean from the front, forward lean from the side).", "Trunk ka seedhe se ausat jhukao (saamne se side ka, side se aage ka).") },
  stepAsymmetry: { label: b("Foot lift difference", "Paon uthne ka farq"), what: b("How much more one foot lifts or swings than the other (1.0 means equal).", "Aik paon dusre se kitna zyada uthta ya jhoolta hai (1.0 matlab barabar).") },
  kneePeakDiff: { label: b("Knee bend difference", "Knee ke mudne ka farq"), what: b("Difference between the left and right knee's greatest bend while walking.", "Chalte hue dayen aur bayen knee ke sab se zyada mudne ka farq.") },
};

export const UNIT: Record<Finding["unit"], string> = { deg: "°", pct: "%", spm: " steps/min", ratio: "×" };
export const fmt = (f: Finding) => `${f.value}${UNIT[f.unit]}`;
export const fmtMargin = (f: Finding) => `± ${f.margin}${f.unit === "spm" ? "" : UNIT[f.unit]}`;

export const FLAG_TEXT: Record<Finding["flag"], Bi> = { ok: b("Within the usual range", "Aam range mein"), watch: b("Worth watching", "Nazar rakhne wali"), flag: b("Clearly outside the usual range", "Aam range se wazeh bahar") };

export const PROBLEM_TEXT: Record<NonNullable<AnalysisResult["reason"]>, Bi> = {
  too_few_frames: b("The camera did not record enough frames. Try again.", "Camera ne kaafi frames record nahi kiye. Dobara koshish karein."),
  no_person: b("The whole body was not clearly visible. Stand back so head to feet fit in the picture, with good light.", "Poora jism saaf nazar nahi aaya. Peeche hatein taake sar se paon tak picture mein aaye, aur roshni achhi ho."),
  too_dark: b("The picture is too dark. Move to a brighter place.", "Picture bohat andhi hai. Roshan jagah par jayein."),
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
    summary: [...summary, ...extra],
    metrics: result.findings.map((f) => ({ label: FINDING_TEXT[f.id]?.label ?? b(f.id, f.id), value: fmt(f), margin: fmtMargin(f), note: FINDING_TEXT[f.id]?.what })),
    causes: causesFor(result.faults),
  };
}
