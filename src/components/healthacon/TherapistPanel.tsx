"use client";
import { AlertTriangle, Bot, CheckCircle2, Minus, Plus, Stethoscope, X } from "lucide-react";
import { T, useRvLang } from "@/components/rehabverse/useLang";
import { BOARD, PERSONAS, type Exercise, type Light, type Persona, type PersonaId } from "@/lib/healthacon/data";
import { useDefs } from "./useDefs";
import { PELVIC_GAMES } from "@/lib/healthacon/pelvic-games";

const LIGHT: Record<Light, { en: string; ru: string }> = { red: { en: "Needs you now", ru: "Abhi aap ki zaroorat" }, amber: { en: "Waiting for you", ru: "Aap ke intezar mein" }, green: { en: "On track", ru: "Theek hai" } };

/** The therapist panel: the board (colours come from fixed rules, never from a model), the AI-organised history, the therapist's own assessment, and the programme the therapist writes and releases. */
export function TherapistPanel({ p, plan, setPlan, approved, setApproved, warning, onSelect, games, setGames }: { games: string[]; setGames: (g: string[]) => void; p: Persona; plan: Exercise[]; setPlan: (e: Exercise[]) => void; approved: boolean; setApproved: (v: boolean) => void; warning: boolean; onSelect: (id: PersonaId) => void }) {
  const [lang] = useRvLang();
  const defs = useDefs(plan.map((e) => e.id));
  const rows = BOARD.map((r) => (r.persona === p.id && warning ? { ...r, light: "red" as Light, reasons: [{ en: "Warning sign reported: programme paused", ru: "Khatray ki alamat batayi gayi: programme pause" }, ...r.reasons.slice(0, 1)] } : r));
  const attention = rows.filter((r) => r.light !== "green").length;
  const bump = (i: number, k: "sets" | "reps", d: number) => { setApproved(false); setPlan(plan.map((e, j) => (j === i ? { ...e, [k]: Math.max(1, Math.min(k === "sets" ? 5 : 30, (e[k] ?? 1) + d)) } : e))); };
  return (
    <div className="hc-panel">
      <div className="hc-stats">
        <div><b>{rows.length}</b><small><T en="patients, one therapist" ru="patients, ek therapist" /></small></div>
        <div className={attention ? "warn" : ""}><b>{attention}</b><small><T en="need you today" ru="aaj aap ki zaroorat" /></small></div>
        <div><b>{rows.filter((r) => r.light === "green").length}</b><small><T en="on track, no action" ru="theek, koi kaam nahi" /></small></div>
      </div>
      <div className="hc-demo-tag"><T en="Demo patients. Not real people. The colours come from fixed, listed rules." ru="Demo patients. Asli log nahi. Colours tay shuda, likhe hue usoolon se aate hain." /></div>
      <div className="hc-board" role="list">
        {rows.map((r) => {
          const pid = r.persona; const on = pid === p.id;
          return (
            <button key={r.id} role="listitem" type="button" className={`hc-card ${r.light}${on ? " on" : ""}`} disabled={!pid} onClick={() => pid && onSelect(pid)} aria-current={on}>
              <span className="dot" aria-hidden="true" />
              <span className="body"><b>{r.name}, {r.age}</b><small>{r.area[lang]} · {r.day}</small><span className="why">{r.reasons.map((x) => x[lang]).join(" · ")}</span></span>
              <span className="meta"><em>{LIGHT[r.light][lang]}</em><small>{r.done}% · {r.last[lang]}</small></span>
            </button>
          );
        })}
      </div>

      <div className="hc-record">
        <h3><Stethoscope aria-hidden="true" /> {p.name}, {p.age} <small>{p.tag[lang]}</small></h3>
        <section className="hc-box ai">
          <h4><Bot aria-hidden="true" /> <T en="History brief" ru="History brief" /> <em><T en="organised by the AI assistant · not a diagnosis" ru="AI assistant ne tarteeb di · diagnosis nahi" /></em></h4>
          <p className="hc-alert"><AlertTriangle aria-hidden="true" /> {p.brief.safety[lang]}</p>
          <ul>{p.brief.story.map((s, i) => <li key={i}>{s[lang]}</li>)}</ul>
          <p className="hc-sub"><T en="Worth asking at the first visit" ru="Pehli visit par poochne layak" /></p>
          <ul>{p.brief.ask.map((s, i) => <li key={i}>{s[lang]}</li>)}</ul>
          <p className="hc-fine"><T en="Her own words are shown exactly as typed, next to the summary, so you can catch any AI mistake." ru="Unke apne lafz bilkul waise hi saath dikhaye jate hain jaise likhe gaye, taake aap AI ki koi ghalti pakar saken." /></p>
        </section>
        <section className="hc-box you">
          <h4><Stethoscope aria-hidden="true" /> <T en="Your assessment" ru="Aap ka assessment" /> <em><T en="typed by the physiotherapist" ru="physiotherapist ne likha" /></em></h4>
          <p><b><T en="Working impression: " ru="Working impression: " /></b>{p.therapist.impression[lang]}</p>
          <ul>{p.therapist.goals.map((g, i) => <li key={i}>{g[lang]}</li>)}</ul>
          <p><b><T en="Precautions: " ru="Ehtiyat: " /></b>{p.therapist.precautions[lang]}</p>
        </section>
        <section className="hc-box prog">
          <h4><T en="Programme: Day" ru="Programme: Din" /> {p.day.n} <em><T en="you write it · you release it" ru="aap likhte hain · aap kholte hain" /></em></h4>
          <ul className="hc-plan">
            {plan.map((e, i) => (
              <li key={e.id}><span className="nm">{defs?.get(e.id)?.name[lang] ?? e.id}</span>
                <span className="st"><button type="button" aria-label="fewer sets" onClick={() => bump(i, "sets", -1)}><Minus aria-hidden="true" /></button>{e.sets} sets<button type="button" aria-label="more sets" onClick={() => bump(i, "sets", 1)}><Plus aria-hidden="true" /></button></span>
                {e.reps ? <span className="st"><button type="button" aria-label="fewer reps" onClick={() => bump(i, "reps", -1)}><Minus aria-hidden="true" /></button>{e.reps} reps<button type="button" aria-label="more reps" onClick={() => bump(i, "reps", 1)}><Plus aria-hidden="true" /></button></span> : null}
                <button type="button" className="rm" aria-label="remove" onClick={() => { setApproved(false); setPlan(plan.filter((_, j) => j !== i)); }}><X aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <div className="hc-games-rx">
            <p className="hc-sub"><T en="Prescribe a game (pelvic floor)" ru="Game prescribe karein (pelvic floor)" /></p>
            {PELVIC_GAMES.map((g) => { const on = games.includes(g.slug); return (
              <button key={g.slug} type="button" aria-pressed={on} className={`hc-link${on ? " on" : ""}`} onClick={() => { setApproved(false); setGames(on ? games.filter((x) => x !== g.slug) : [...games, g.slug]); }}>{g.emoji} {g.name} {on ? "✓" : "+"}<small> {g.what[lang]}</small></button>
            ); })}
            <p className="hc-fine"><T en="Games guide timing and breathing only: the camera cannot see the squeeze." ru="Games sirf waqt aur saans ki rehnumai karte hain: camera squeeze ko nahi dekh sakta." /></p>
          </div>
          {plan.length < PERSONAS[p.id].day.exercises.length ? <button type="button" className="hc-link" onClick={() => { setApproved(false); setPlan(PERSONAS[p.id].day.exercises); }}><T en="Reset to the suggested set" ru="Dobara pehla set karein" /></button> : null}
          <button type="button" className={`hc-approve${approved ? " ok" : ""}`} disabled={warning || plan.length === 0} onClick={() => setApproved(!approved)}>
            {warning ? <T en="Paused: review the warning first" ru="Pause: pehle khatray ki alamat dekhein" /> : approved ? <><CheckCircle2 aria-hidden="true" /> <T en="Released to the patient ✓" ru="Patient ko bhej diya ✓" /></> : <T en="Approve and release this day" ru="Is din ko manzoor karke bhejein" />}
          </button>
          <p className="hc-fine"><T en="Nothing reaches the patient until you press this. The AI cannot press it." ru="Jab tak aap yeh nahi dabate, patient tak kuch nahi pahunchta. AI ise nahi daba sakta." /></p>
        </section>
      </div>
    </div>
  );
}
