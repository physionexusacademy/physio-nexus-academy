"use client";
import { useRef, useState } from "react";
import { Bot, ShieldAlert, Sparkles } from "lucide-react";
import { T, useRvLang } from "@/components/rehabverse/useLang";
import { screenWarning } from "@/lib/healthacon/screen";
import type { Bi } from "@/lib/healthacon/data";
import type { ExerciseDef } from "@/lib/rehabverse/types";

type Msg = { who: "me" | "bot" | "stop"; text: string };
const list = (xs: Bi[], lang: "en" | "ru") => xs.map((x, i) => `${i + 1}. ${x[lang]}`).join("\n");

/** The exercise coach. It explains today's exercise from the exercise's own approved text and screens every message for warning signs FIRST (the same site-wide rules as RehabVerse). */
export function answer(def: ExerciseDef, text: string, lang: "en" | "ru", note: Bi): Msg {
  const t = text.toLowerCase();
  const safe = screenWarning(text);
  if (safe) return { who: "stop", text: safe.message[lang] };
  const has = (re: RegExp) => re.test(t);
  if (has(/\b(pain|dard|hurt|ache|takleef|painful)\b/)) return { who: "bot", text: `${def.safety.slice(0, 3).map((s) => "• " + s[lang]).join("\n")}\n\n${lang === "ru" ? "Physiotherapist ka note" : "Your physiotherapist’s note"}: ${note[lang]}` };
  if (has(/\b(mistake|wrong|galat|ghalti|sahi)\b/)) return { who: "bot", text: list(def.mistakes.slice(0, 4), lang) };
  if (has(/\b(breath|saans|breathe)\b/)) return { who: "bot", text: def.breathing[lang] };
  if (has(/\b(easy|easier|aasan|asan|can.?t|cannot|nahi ho|mushkil|hard|difficult)\b/)) return { who: "bot", text: lang === "ru" ? `Aahista karein, kam reps se shuru karein. Asaan version: ${def.regressions[0] ?? "kam range mein karein"}. Agar phir bhi mushkil ho to apne physiotherapist ko feedback mein batayein: woh dose badalte hain, main nahi.` : `Go slowly and start with fewer reps. An easier version: ${def.regressions[0] ?? "use a smaller range"}. If it is still hard, tell your physiotherapist in your feedback: they change the dose, I do not.` };
  if (has(/\b(feel|where|kahan|mehsoos|muscle)\b/)) return { who: "bot", text: lang === "ru" ? `Ye exercise in par kaam karti hai: ${def.targets}.` : `This exercise works: ${def.targets}.` };
  if (has(/\b(how many|kitni|kitne|dose|reps|sets)\b/)) return { who: "bot", text: lang === "ru" ? "Aap ki dose aap ke physiotherapist ne tay ki hai (upar likhi hai). Main use badal nahi sakta." : "Your dose was set by your physiotherapist (shown above). I cannot change it." };
  if (has(/\b(how|kaise|steps|start|shuru|do it|karun|karein)\b/)) return { who: "bot", text: `${def.setup[lang]}\n\n${list(def.steps.slice(0, 5), lang)}` };
  return { who: "bot", text: lang === "ru" ? "Main sirf aaj ki exercises samjha sakta hoon. Is sawal ke liye apne physiotherapist se poochein." : "I can only explain today’s exercises. Please ask your physiotherapist about that." };
}

export function CoachDemo({ def, note }: { def: ExerciseDef; note: Bi }) {
  const [lang] = useRvLang();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ask = (q: string) => { if (!q.trim()) return; setMsgs((m) => [...m, { who: "me", text: q }, answer(def, q, lang, note)]); setText(""); setTimeout(() => end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50); };
  const CHIPS: [string, string][] = [["How do I do it?", "Kaise karun?"], ["Where should I feel it?", "Kahan mehsoos hona chahiye?"], ["Is some pain normal?", "Kya thora dard normal hai?"], ["Common mistakes?", "Aam ghaltiyan?"], ["I cannot manage it", "Mujh se nahi ho raha"]];
  return (
    <section className="hc-coach" aria-label="AI coach">
      <h3><Sparkles aria-hidden="true" /> <T en="AI coach" ru="AI coach" /> <small><T en="explains · never changes your plan" ru="samjhata hai · aap ka plan kabhi nahi badalta" /></small></h3>
      <div className="hc-chips">{CHIPS.map(([en, ru]) => <button key={en} type="button" onClick={() => ask(lang === "ru" ? ru : en)}>{lang === "ru" ? ru : en}</button>)}</div>
      <div className="hc-coach-log" role="log" aria-live="polite">
        {msgs.length === 0 ? <p className="hc-fine"><T en="Ask about this exercise, or type a symptom such as “I have bleeding” to see the safety stop." ru="Is exercise ke bare mein poochein, ya koi alamat likhein jaise “mujhe bleeding hai” to safety stop dekhein." /></p> : null}
        {msgs.map((m, i) => <div key={i} className={`hc-bubble ${m.who === "me" ? "me" : "bot"}${m.who === "stop" ? " stop" : ""}`}>{m.who === "stop" ? <ShieldAlert aria-hidden="true" /> : m.who === "bot" ? <Bot aria-hidden="true" /> : null}<span style={{ whiteSpace: "pre-line" }}>{m.text}</span></div>)}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="hc-coach-in"><input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={lang === "ru" ? "Apna sawal likhein…" : "Type your question…"} aria-label="Question" /><button type="submit"><T en="Ask" ru="Poochein" /></button></form>
      <p className="hc-fine"><T en="This demo answers from the exercise’s own approved text. In RehabVerse the live coach is an AI model held to the same rules, and the safety check always runs first." ru="Ye demo exercise ke apne manzoor shuda text se jawab deta hai. RehabVerse mein asli coach AI model hai jo inhi usoolon ka paband hai, aur safety check hamesha pehle chalta hai." /></p>
    </section>
  );
}
