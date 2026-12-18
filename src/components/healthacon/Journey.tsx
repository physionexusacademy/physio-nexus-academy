"use client";
import { useState } from "react";
import { Bot, ClipboardCheck, Home, MessageCircle, Stethoscope } from "lucide-react";
import { LangToggle, T, useRvLang } from "@/components/rehabverse/useLang";
import { PERSONAS, PERSONA_ORDER, type Exercise, type PersonaId } from "@/lib/healthacon/data";
import { IntakeChat } from "./IntakeChat";
import { TherapistPanel } from "./TherapistPanel";
import { PatientDay } from "./PatientDay";
import { FeedbackStep } from "./FeedbackStep";

const STEPS = [
  { icon: MessageCircle, en: "1 · She talks to the AI", ru: "1 · Woh AI se baat karti hain" },
  { icon: Stethoscope, en: "2 · The therapist decides", ru: "2 · Therapist faisla karta hai" },
  { icon: Home, en: "3 · Exercise at home", ru: "3 · Ghar par exercise" },
  { icon: ClipboardCheck, en: "4 · Feedback and next day", ru: "4 · Feedback aur agla din" },
];

export default function Journey() {
  const [lang] = useRvLang();
  const [pid, setPid] = useState<PersonaId>("aisha");
  const [step, setStep] = useState(0);
  const [plans, setPlans] = useState<Record<PersonaId, Exercise[]>>({ aisha: PERSONAS.aisha.day.exercises, nazia: PERSONAS.nazia.day.exercises, samina: PERSONAS.samina.day.exercises });
  const [approved, setApproved] = useState<Record<PersonaId, boolean>>({ aisha: false, nazia: false, samina: false });
  const [next, setNext] = useState<Record<PersonaId, boolean>>({ aisha: false, nazia: false, samina: false });
  const [warn, setWarn] = useState<Record<PersonaId, boolean>>({ aisha: false, nazia: false, samina: false });
  const [games, setGames] = useState<Record<PersonaId, string[]>>({ aisha: [], nazia: [], samina: ["kegel-elevator"] });
  const p = PERSONAS[pid];
  const pick = (id: PersonaId) => { setPid(id); };
  return (
    <div className="hc-journey" id="demo">
      <div className="hc-bar">
        <div className="hc-personas" role="tablist" aria-label="Demo patient">
          {PERSONA_ORDER.map((id) => { const q = PERSONAS[id]; return (
            <button key={id} type="button" role="tab" aria-selected={id === pid} onClick={() => pick(id)} style={{ ["--c" as string]: q.accent }}><span className="e">{q.emoji}</span><span><b>{q.name}</b><small>{q.tag[lang]}</small></span></button>
          ); })}
        </div>
        <LangToggle />
      </div>
      <p className="hc-why"><b>{p.story[lang]}</b> {p.barrier[lang]} <span className="hc-demo-tag inline"><T en="Demo patient: not a real person." ru="Demo patient: asli insaan nahi." /></span></p>
      <div className="hc-steps" role="tablist" aria-label="Steps">
        {STEPS.map((s, i) => <button key={i} type="button" role="tab" aria-selected={i === step} className={i === step ? "on" : i < step ? "past" : ""} onClick={() => setStep(i)}><s.icon aria-hidden="true" /><span>{lang === "ru" ? s.ru : s.en}</span></button>)}
      </div>
      <div className="hc-step">
        {step === 0 ? <div className="hc-split"><IntakeChat p={p} onDone={() => setStep(1)} /><aside className="hc-aside"><h3><Bot aria-hidden="true" /> <T en="What the AI does here" ru="AI yahan kya karta hai" /></h3><ul><li><T en="Asks the questions a physiotherapist would, in her language." ru="Wohi sawal poochta hai jo physiotherapist poochta, unki zubaan mein." /></li><li><T en="Checks for warning signs at every answer." ru="Har jawab par khatray ki alamat dekhta hai." /></li><li><T en="Organises the answers for the therapist and keeps her exact words." ru="Jawab therapist ke liye tarteeb deta hai aur unke asli lafz mehfooz rakhta hai." /></li></ul><h3 className="no"><T en="What it never does" ru="Jo kabhi nahi karta" /></h3><ul className="no"><li><T en="Diagnose" ru="Diagnosis" /></li><li><T en="Prescribe or change exercises" ru="Exercise likhna ya badalna" /></li><li><T en="Release the next day" ru="Agla din kholna" /></li></ul></aside></div> : null}
        {step === 1 ? <TherapistPanel p={p} plan={plans[pid]} setPlan={(e) => setPlans({ ...plans, [pid]: e })} approved={approved[pid]} setApproved={(v) => setApproved({ ...approved, [pid]: v })} warning={warn[pid]} onSelect={pick} games={games[pid]} setGames={(g) => setGames({ ...games, [pid]: g })} /> : null}
        {step === 2 ? <PatientDay p={p} plan={plans[pid]} approved={approved[pid]} games={games[pid]} /> : null}
        {step === 3 ? <FeedbackStep p={p} warning={warn[pid]} setWarning={(v) => setWarn({ ...warn, [pid]: v })} nextApproved={next[pid]} setNextApproved={(v) => setNext({ ...next, [pid]: v })} /> : null}
      </div>
      <div className="hc-nav"><button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>←</button><button type="button" className="go" disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}><T en="Next step" ru="Agla qadam" /> →</button></div>
    </div>
  );
}
