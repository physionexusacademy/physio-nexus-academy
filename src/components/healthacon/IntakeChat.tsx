"use client";
import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, Send, ShieldCheck } from "lucide-react";
import { T, useRvLang } from "@/components/rehabverse/useLang";
import type { Persona } from "@/lib/healthacon/data";

/** The AI intake assistant, as a short scripted conversation: the assistant asks, the patient answers in her own words (tap to send), and the history goes to the physiotherapist. */
export function IntakeChat({ p, onDone }: { p: Persona; onDone: () => void }) {
  const [lang] = useRvLang();
  const [n, setN] = useState(0);              // answered questions
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { setN(0); }, [p.id]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [n, typing]);
  const send = () => { setN((x) => x + 1); setTyping(true); setTimeout(() => setTyping(false), 700); };
  const finished = n >= p.chat.length;
  return (
    <div className="hc-phone" aria-label="Patient app">
      <div className="hc-phone-top"><span className="hc-avatar" style={{ background: p.accent }}>{p.emoji}</span><div><b>{p.name}</b><small><T en="Patient app · demo patient" ru="Patient app · demo patient" /></small></div></div>
      <div className="hc-chat" role="log" aria-live="polite">
        {p.chat.slice(0, Math.min(n + 1, p.chat.length)).map((m, i) => (
          <div key={i}>
            <div className="hc-bubble bot"><Bot aria-hidden="true" /><span>{m.q[lang]}</span></div>
            {i < n ? <div className="hc-bubble me">{m.a}</div> : null}
          </div>
        ))}
        {typing && !finished ? <div className="hc-bubble bot hc-typing" aria-hidden="true"><span /><span /><span /></div> : null}
        {finished && !typing ? (
          <div className="hc-done"><CheckCircle2 aria-hidden="true" /> <span><b><T en="History sent to your physiotherapist." ru="History aap ke physiotherapist ko bhej di gayi." /></b> <T en="The assistant organised it; your own words are sent too, so nothing is lost or changed." ru="Assistant ne isay tarteeb di; aap ke apne lafz bhi saath bheje gaye, taake kuch ghalat ya gum na ho." /></span></div>
        ) : null}
        <div ref={end} />
      </div>
      <div className="hc-phone-foot">
        {!finished ? <button type="button" className="hc-send" onClick={send} disabled={typing}><Send aria-hidden="true" /> <span><small><T en="Tap to send " ru="Bhejne ke liye dabayein: " /></small>{p.name}{lang === "ru" ? " ka jawab" : "’s answer"}</span></button>
          : <button type="button" className="hc-send go" onClick={onDone}><T en="See what the physiotherapist sees →" ru="Dekhein physiotherapist kya dekhta hai →" /></button>}
        <p className="hc-fine"><ShieldCheck aria-hidden="true" /> <T en="The assistant only asks and organises. It never diagnoses." ru="Assistant sirf poochta aur tarteeb deta hai. Diagnosis kabhi nahi karta." /></p>
      </div>
    </div>
  );
}
