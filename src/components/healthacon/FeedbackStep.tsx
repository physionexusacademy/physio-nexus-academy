"use client";
import { AlertTriangle, Bot, CheckCircle2, MessageSquareQuote, ShieldAlert } from "lucide-react";
import { T, useRvLang } from "@/components/rehabverse/useLang";
import { screenWarning } from "@/lib/healthacon/screen";
import type { Persona } from "@/lib/healthacon/data";

/** Daily feedback: the patient's own words, the AI's structured version beside them, the safety screen, and the therapist's decision about the next day. */
export function FeedbackStep({ p, warning, setWarning, nextApproved, setNextApproved }: { p: Persona; warning: boolean; setWarning: (v: boolean) => void; nextApproved: boolean; setNextApproved: (v: boolean) => void }) {
  const [lang] = useRvLang();
  const words = warning ? p.warning.en.replace(/[“”]/g, "") : p.feedback.words;
  const hit = warning ? screenWarning(words)?.message ?? null : null;
  const [b, d, a] = p.feedback.pain;
  return (
    <div className="hc-fb">
      <label className="hc-toggle"><input type="checkbox" checked={warning} onChange={(e) => { setWarning(e.target.checked); setNextApproved(false); }} /> <span><b><T en="Simulate a warning sign" ru="Khatray ki alamat simulate karein" /></b><small><T en="See what happens when the patient reports something serious" ru="Dekhein jab patient koi serious cheez batata hai to kya hota hai" /></small></span></label>
      <div className="hc-fb-grid">
        <section className="hc-box">
          <h4><MessageSquareQuote aria-hidden="true" /> <T en="What the patient sent" ru="Patient ne kya bheja" /></h4>
          <p className="hc-quote">“{words}”</p>
          {!warning ? <p className="hc-fine"><T en="Pain before / during / after: " ru="Dard pehle / dauran / baad: " /><b>{b} / {d} / {a}</b> · <T en="Difficulty " ru="Mushkil " /><b>{p.feedback.difficulty}/10</b> · <T en="Done: " ru="Kiya: " /><b>{p.feedback.done}</b></p> : null}
        </section>
        <section className="hc-box ai">
          <h4><Bot aria-hidden="true" /> <T en="Structured by the AI" ru="AI ne tarteeb di" /> <em><T en="for you to check" ru="aap ke jaanchne ke liye" /></em></h4>
          {hit ? <p className="hc-alert stop"><ShieldAlert aria-hidden="true" /> {hit[lang]}</p> : <ul>{p.feedback.structured.map((s, i) => <li key={i}>{s[lang]}</li>)}</ul>}
          <p className="hc-fine"><T en="Safety words are checked by fixed rules before anything else." ru="Khatray ke alfaaz sab se pehle tay shuda usoolon se jaanche jate hain." /></p>
        </section>
      </div>
      {warning ? (
        <div className="hc-box warn"><h4><AlertTriangle aria-hidden="true" /> <T en="What the system did on its own" ru="System ne khud kya kiya" /></h4>
          <ul><li><T en="Told the patient to stop and gave emergency advice." ru="Patient ko ruknay ka kaha aur emergency salah di." /></li><li><T en="Paused the programme and locked the next days." ru="Programme pause kiya aur agle din lock kiye." /></li><li><T en="Turned her card on your board red and alerted you." ru="Aap ke board par card laal kiya aur aap ko alert bheja." /></li></ul>
          <p className="hc-fine"><T en="Only you can reopen the programme, with a written reason." ru="Sirf aap programme dobara khol sakte hain, likhi wajah ke saath." /></p></div>
      ) : (
        <div className="hc-box you"><h4><T en="Your decision: next day" ru="Aap ka faisla: agla din" /></h4>
          <p><T en="You review the feedback, then you decide tomorrow’s programme. The AI does not." ru="Aap feedback dekhte hain, phir kal ka programme aap tay karte hain. AI nahi." /></p>
          <button type="button" className={`hc-approve${nextApproved ? " ok" : ""}`} onClick={() => setNextApproved(!nextApproved)}>{nextApproved ? <><CheckCircle2 aria-hidden="true" /> <T en="Day" ru="Din" /> {p.day.n + 1} <T en="released by you ✓" ru="aap ne bheja ✓" /></> : <><T en="Approve Day" ru="Din" /> {p.day.n + 1}</>}</button>
        </div>
      )}
    </div>
  );
}
