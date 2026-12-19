"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { SURGERY_SINCE, SURGERY_TYPES, WOMEN_ADVICE, WOMEN_SIGNS, WOMEN_STAGES, womenLine, type WomenState } from "@/lib/rehabverse/women-intake";
import { IntakeChat } from "./IntakeChat";
import { IntakeWizard } from "./IntakeWizard";
import { T, useRvLang } from "./useLang";

/** Women's health start: a private, tap-only step, then the normal assessment (the AI conversation if the admin switched it on for this patient, otherwise the form). */
export default function WomenIntake({ assistant, ageYears }: { assistant: boolean; ageYears?: number }) {
  const [lang] = useRvLang();
  const [s, setS] = useState<WomenState>({ signs: [] });
  const [go, setGo] = useState(false);
  const line = womenLine(s);
  if (go) return assistant ? <IntakeChat ageYears={ageYears} womenLine={line} /> : <IntakeWizard ageYears={ageYears} initial={{ medical_conditions: line }} />;
  const showMore = s.stage && s.stage !== "none";
  const pick = (cls: boolean, on: () => void, text: React.ReactNode, key: string) => (
    <button key={key} type="button" aria-pressed={cls} onClick={on} className={"rv-pill " + (cls ? "rv-pill-on" : "")}>{text}</button>
  );
  return (
    <div className="mx-auto max-w-2xl rv-glass space-y-5 p-5 sm:p-7 rv-fade-up">
      <h1 className="font-heading text-2xl font-bold text-navy-800"><T en="Women's health: a few private taps" ru="Women's health: chand private taps" /></h1>
      <p className="flex items-start gap-2 text-[14px] leading-6 text-slate-600"><ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" /><span><T en="Only your physiotherapist reads this. You only tap; nothing embarrassing is counted or typed. You can skip any question." ru="Sirf aap ki physiotherapist ye padhti hain. Aap sirf tap karti hain; koi sharminda karne wali cheez ginti ya likhi nahi jati. Koi bhi sawal chhor sakti hain." /></span></p>
      <div><p className="rv-label"><T en="Which is true for you?" ru="Aap ke liye kaun si baat theek hai?" /></p>
        <div className="flex flex-wrap gap-2">{WOMEN_STAGES.map((o) => pick(s.stage === o.id, () => setS({ ...s, stage: o.id }), o.label[lang], o.id))}</div></div>
      {s.stage === "after_delivery" ? <div><p className="rv-label"><T en="Type of delivery" ru="Delivery ki qisam" /></p><div className="flex flex-wrap gap-2">
        {pick(s.delivery === "normal", () => setS({ ...s, delivery: "normal" }), lang === "ru" ? "Normal" : "Normal", "n")}{pick(s.delivery === "caesarean", () => setS({ ...s, delivery: "caesarean" }), "Caesarean", "c")}</div></div> : null}
      {s.stage === "after_hysterectomy" ? <><div><p className="rv-label"><T en="Type of operation" ru="Operation ki qisam" /></p><div className="flex flex-wrap gap-2">
        {SURGERY_TYPES.map((o) => pick(s.surgery === o.id, () => setS({ ...s, surgery: o.id }), o.label[lang], o.id))}</div></div>
        <div><p className="rv-label"><T en="When was the operation?" ru="Operation kab hua?" /></p><div className="flex flex-wrap gap-2">
        {SURGERY_SINCE.map((o) => pick(s.since === o.id, () => setS({ ...s, since: o.id }), o.label[lang], o.id))}</div></div>
        <p className="text-[13.5px] leading-6 text-slate-600"><T en="After this operation your surgeon decides when exercise, lifting and anything pelvic may start. Your physiotherapist will plan around what your surgeon allows." ru="Is operation ke baad exercise, wazan uthaane aur pelvic cheezein kab shuru hon, ye aap ki surgeon tay karti hain. Aap ki physiotherapist surgeon ki ijazat ke mutabiq plan banayengi." /></p></> : null}
      {showMore ? <div><p className="rv-label"><T en="Has your doctor or surgeon said exercise is fine?" ru="Kya doctor ya surgeon ne kaha hai ke exercise theek hai?" /></p><div className="flex flex-wrap gap-2">
        {([["yes", "Yes", "Haan"], ["no", "Not yet", "Abhi nahi"], ["unsure", "Not sure", "Pata nahi"]] as const).map(([id, en, ru]) => pick(s.doctor === id, () => setS({ ...s, doctor: id }), lang === "ru" ? ru : en, id))}</div></div> : null}
      <div><p className="rv-label"><T en="Do you have any of these right now? (tap if yes)" ru="Kya abhi inmein se koi hai? (haan ho to tap karein)" /></p>
        <div className="flex flex-wrap gap-2">{WOMEN_SIGNS.map((o) => pick(s.signs.includes(o.id), () => setS({ ...s, signs: s.signs.includes(o.id) ? s.signs.filter((x) => x !== o.id) : [...s.signs, o.id] }), o.label[lang], o.id))}</div></div>
      {s.signs.length ? <p className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-[14.5px] font-semibold leading-6 text-[#a1121f]" role="alert">{WOMEN_ADVICE[lang]}</p> : null}
      <button type="button" className="rv-btn rv-btn-primary ck-big" onClick={() => setGo(true)}><T en="Continue to the assessment" ru="Assessment par aage barhein" /> <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
    </div>
  );
}
