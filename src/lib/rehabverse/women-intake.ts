/**
 * The women's health start (opt-in: /rehabverse/start?pathway=women). A gentle, private, tap-only step BEFORE the normal assessment. It adds one plain line to the
 * "health conditions" field of the normal assessment, so the physiotherapist reads it with everything else. It does not change the frozen study AI (prompts,
 * guards and questions are untouched) and it never asks about leaks, pads or other embarrassing counts: the physiotherapist asks those in private, if needed.
 */
export type Bi = { en: string; ru: string };
export type WomenStage = "after_hysterectomy" | "planning" | "pregnant_1" | "pregnant_2" | "pregnant_3" | "after_delivery" | "later" | "none";
export const WOMEN_STAGES: { id: WomenStage; label: Bi }[] = [
  { id: "none", label: { en: "None of these", ru: "Inmein se koi nahi" } },
  { id: "planning", label: { en: "Planning a pregnancy", ru: "Pregnancy ki planning" } },
  { id: "pregnant_1", label: { en: "Pregnant: first 3 months", ru: "Pregnant: pehle 3 mahine" } },
  { id: "pregnant_2", label: { en: "Pregnant: months 4 to 6", ru: "Pregnant: 4 se 6 mahine" } },
  { id: "pregnant_3", label: { en: "Pregnant: months 7 to 9", ru: "Pregnant: 7 se 9 mahine" } },
  { id: "after_delivery", label: { en: "After delivery: under a year", ru: "Delivery ke baad: ek saal se kam" } },
  { id: "after_hysterectomy", label: { en: "After a hysterectomy (womb removed)", ru: "Hysterectomy ke baad (bachchedani nikali gayi)" } },
  { id: "later", label: { en: "After delivery: more than a year, or after menopause", ru: "Delivery ko ek saal se zyada, ya menopause ke baad" } },
];
export type WomenState = { stage?: WomenStage; delivery?: "normal" | "caesarean"; surgery?: "abdominal" | "keyhole" | "vaginal" | "unsure"; since?: "under6" | "6to12" | "over12"; doctor?: "yes" | "no" | "unsure"; signs: string[] };
export const SURGERY_TYPES: { id: NonNullable<WomenState["surgery"]>; label: Bi }[] = [
  { id: "abdominal", label: { en: "Open (cut on the tummy)", ru: "Pet par cut wala" } },
  { id: "keyhole", label: { en: "Keyhole (laparoscopic)", ru: "Keyhole (laparoscopic)" } },
  { id: "vaginal", label: { en: "Through the vagina", ru: "Vagina ke raaste se" } },
  { id: "unsure", label: { en: "Not sure", ru: "Pata nahi" } },
];
export const SURGERY_SINCE: { id: NonNullable<WomenState["since"]>; label: Bi }[] = [
  { id: "under6", label: { en: "Under 6 weeks ago", ru: "6 hafte se kam" } },
  { id: "6to12", label: { en: "6 to 12 weeks ago", ru: "6 se 12 hafte" } },
  { id: "over12", label: { en: "More than 12 weeks ago", ru: "12 hafte se zyada" } },
];

/** Warning signs she can tick (nothing is typed, nothing is counted). */
export const WOMEN_SIGNS: { id: string; label: Bi }[] = [
  { id: "bleeding", label: { en: "Bleeding that is heavy, or new after it had stopped", ru: "Zyada bleeding, ya band hone ke baad dobara shuru" } },
  { id: "bulge", label: { en: "A bulge or heaviness down below", ru: "Neeche ubhaar ya bhaari pan" } },
  { id: "urine", label: { en: "Burning or blood when passing urine", ru: "Peshab mein jalan ya khoon" } },
  { id: "wound", label: { en: "Fever, or a wound that is red, leaking or opening, or foul-smelling discharge", ru: "Bukhar, ya zakhm laal, ristata ya khulta hua, ya badboodar discharge" } },
  { id: "calf", label: { en: "A hot, swollen or painful calf", ru: "Pindli garam, soojhi hui ya dard wali" } },
  { id: "pregnancy", label: { en: "In pregnancy: severe headache, blurred vision or sudden swelling", ru: "Pregnancy mein: shadeed sar dard, dhundla nazar ya achanak sooj" } },
];

export const WOMEN_ADVICE: Bi = {
  en: "Please do not start exercises yet. See your doctor or a clinic today and tell your physiotherapist. You can still send this form so they know.",
  ru: "Abhi exercise shuru na karein. Aaj hi apni doctor ya clinic se milein aur physiotherapist ko batayein. Aap ye form phir bhi bhej sakti hain taake unhein pata chale.",
};

const label = <T extends { id: string; label: Bi }>(list: T[], id?: string) => list.find((x) => x.id === id)?.label.en ?? "";

/** The one plain line for the physiotherapist (empty when she chose nothing). */
export function womenLine(s: WomenState): string {
  const parts: string[] = [];
  if (s.stage && s.stage !== "none") parts.push(label(WOMEN_STAGES, s.stage));
  if (s.stage === "after_hysterectomy") { const t = label(SURGERY_TYPES, s.surgery); const w = label(SURGERY_SINCE, s.since); if (t) parts.push(t.toLowerCase()); if (w) parts.push(w.toLowerCase()); }
  if (s.stage === "after_delivery" && s.delivery) parts.push(s.delivery === "caesarean" ? "caesarean" : "normal delivery");
  if (s.doctor && s.stage && s.stage !== "none") parts.push(s.doctor === "yes" ? "doctor has allowed exercise" : s.doctor === "no" ? "doctor has NOT allowed exercise yet" : "not sure if the doctor allows exercise");
  if (s.signs.length) parts.push(`WARNING SIGNS TICKED: ${s.signs.map((id) => label(WOMEN_SIGNS, id)).join("; ")}`);
  return parts.length ? `Women's health: ${parts.join("; ")}.` : "";
}
/** Adds the line to the health-conditions text once (replacing an earlier women's line). */
export function mergeWomenLine(conditions: string, line: string): string {
  const base = (conditions ?? "").replace(/Women's health:[^\n]*\.?/g, "").trim();
  return [base, line].filter(Boolean).join(base && line ? " " : "").slice(0, 600);
}
