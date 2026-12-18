"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import type { Boss, BossData } from "@/lib/games/boss-logic";
import { rate } from "@/lib/games/boss-logic";
import { rng } from "@/lib/games/common";
import { DAYS, EVENTS, RENT, START_CASH, START_REP, UPGRADES, dayQueue, handFor, patientsForDay, slots, treat, tycoonScore, type Event, type Owned, type Treated, type UpgradeId } from "@/lib/games/tycoon-logic";

type Phase = "intro" | "event" | "consult" | "result" | "endday" | "over";
const money = (n: number) => `Rs ${Math.round(n).toLocaleString("en-US")}`;
const OUT: Record<Treated["outcome"], [string, string, string]> = {
  great: ["🎉", "Great plan! The patient is thrilled.", "Zabardast plan! Mareez bohat khush hai."],
  good: ["😊", "Good plan. The patient is happy.", "Acha plan. Mareez khush hai."],
  fair: ["🙂", "A fair plan. Some improvement.", "Theek plan. Thori behtari."],
  poor: ["😕", "Weak plan. The patient is not impressed.", "Kamzor plan. Mareez mutmain nahi."],
  harm: ["😡", "Harmful choice! A complaint and a refund.", "Nuksan deh faisla! Shikayat aur refund."],
  referred: ["🚑", "Correct: urgent referral. The patient is safe.", "Sahi: fori referral. Mareez mehfooz hai."],
  missed: ["🚨", "Serious incident: a red flag was missed.", "Sangeen waqia: red flag nazar andaaz hua."],
};

export default function ClinicTycoon() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [data, setData] = useState<BossData | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("intro");
  const [day, setDay] = useState(1);
  const [cash, setCash] = useState(START_CASH);
  const [rep, setRep] = useState(START_REP);
  const [helped, setHelped] = useState(0);
  const [treatedN, setTreatedN] = useState(0);
  const [owned, setOwned] = useState<Owned>({});
  const [queue, setQueue] = useState<Boss[]>([]);
  const [pi, setPi] = useState(0);
  const [hand, setHand] = useState<string[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [res, setRes] = useState<Treated | null>(null);
  const [event, setEvent] = useState<Event | null>(null);
  const [dayCash, setDayCash] = useState(0);
  const [best, setBest] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [flash, setFlash] = useState<{ n: number; text: string; ok: boolean } | null>(null);
  const r = useRef<() => number>(() => Math.random());
  const top = useRef<HTMLDivElement | null>(null);
  const resRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (phase === "result") { try { resRef.current?.scrollIntoView({ block: "center" }); } catch { /* ignore */ } } }, [phase]);
  useEffect(() => { setBest(loadStore().best["clinic-tycoon"] ?? 0); }, []);
  useEffect(() => {
    const get = (u: string) => fetch(u).then((x) => (x.ok ? x.json() : Promise.reject()));
    // the 15 Boss Battle patients plus the extra clinic-only patients; the extra file is optional so the game still works without it
    Promise.all([get("/games-data/bosses.json"), get("/games-data/clinic-extra.json").catch(() => ({ bosses: [] }))])
      .then(([a, b]) => setData({ ...a, bosses: [...a.bosses, ...(b.bosses ?? [])] })).catch(() => setFailed(true));
  }, []);
  const toTop = () => { try { top.current?.scrollIntoView({ block: "start" }); } catch { /* ignore */ } };
  const b = queue[pi];
  const cardOf = (id: string) => data!.cards.find((c) => c.id === id)!;
  const L = (x: { en: string; ur: string }) => (ur ? x.ur : x.en);

  const startDay = (d: number, repNow: number, ownedNow: Owned) => {
    if (!data) return;
    const ev = r.current() < 0.25 ? EVENTS[Math.floor(r.current() * EVENTS.length)] : null;
    let c = 0, rp = repNow;
    if (ev?.cash) c += ev.cash; if (ev?.rep) rp += ev.rep;
    setCash((x) => x + c); setRep(Math.min(100, rp)); setEvent(ev); setDayCash(c);
    const q = dayQueue(data, patientsForDay(rp, ownedNow, ev?.patients ?? 0), r.current);
    setQueue(q); setPi(0); setDay(d);
    setHand(handFor(q[0], data, r.current)); setSel([]); setRes(null);
    toTop(); setPhase(ev ? "event" : "consult");
  };
  const start = () => { r.current = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0); setCash(START_CASH); setRep(START_REP); setHelped(0); setTreatedN(0); setOwned({}); startDay(1, START_REP, {}); };
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= slots(owned) ? [...s.slice(1), id] : [...s, id]));
  const doTreat = () => {
    if (!b || !sel.length) return;
    const t = treat(b, sel, owned);
    setRes(t); setCash((c) => c + t.fee + t.cash); setRep((x) => Math.max(0, Math.min(100, x + t.rep))); setTreatedN((n) => n + 1);
    if (t.outcome === "great" || t.outcome === "good" || t.outcome === "referred") setHelped((h) => h + 1);
    const ok = t.outcome !== "harm" && t.outcome !== "missed" && t.outcome !== "poor";
    ok ? good() : bad();
    setFlash({ n: Date.now(), text: `${t.fee + t.cash >= 0 ? "+" : "−"}${money(Math.abs(t.fee + t.cash))}`, ok: t.fee + t.cash >= 0 });
    setPhase("result");
  };
  const nextPatient = () => {
    if (rep <= 0) { setPhase("over"); return; }
    if (pi + 1 < queue.length) { setPi(pi + 1); setHand(handFor(queue[pi + 1], data!, r.current)); setSel([]); setRes(null); toTop(); setPhase("consult"); return; }
    // end of day: rent, poster
    setCash((c) => c - RENT); if (owned.poster) setRep((x) => Math.min(100, x + 1));
    if (day >= DAYS) { setPhase("over"); setBest((x) => Math.max(x, tycoonScore({ cash: cash - RENT, rep, helped, treated: treatedN }))); return; }
    toTop(); setPhase("endday");
  };
  const buy = (id: UpgradeId) => { const u = UPGRADES.find((x) => x.id === id)!; if (owned[id] || cash < u.cost) return; setCash((c) => c - u.cost); setOwned((o) => ({ ...o, [id]: true })); beep(740, 120); };
  const nextDay = () => startDay(day + 1, rep, owned);

  const final = tycoonScore({ cash, rep, helped, treated: treatedN });
  const closed = rep <= 0;
  const share = () => shareScore(`🏥 Clinic Tycoon on PNA: ${final} points. ${DAYS} days, reputation ${Math.round(rep)}, ${helped} patients helped. Can you run a better clinic?`);
  const flags = !!owned.assess && !!b?.red;

  return (
    <div className="gm-wrap ct" ref={top}>
      <div className="ct-bar">
        <span className="ct-day">📅 {tx("Day", "Din")} <b>{day}</b>/{DAYS}</span>
        <span className="ct-cash">💰 <b>{money(cash)}</b></span>
        <span className="ct-rep" title={tx("Reputation", "Reputation")}>⭐ <i><u style={{ width: `${Math.round(rep)}%` }} /></i> {Math.round(rep)}</span>
        <Toggle />
        {flash && <span key={flash.n} className={`ms-pop ct-pop ${flash.ok ? "ok" : "no"}`}>{flash.text}</span>}
      </div>

      {phase === "intro" && (
        <div className="gm-card ct-intro">
          <div className="ct-scene" aria-hidden="true"><span>🏥</span><span>🧍</span><span>🧍‍♀️</span><span>🧑‍🦽</span></div>
          <h2>🏥 Clinic Tycoon</h2>
          <ol className="gm-list">
            <li>{tx(`Run your own physiotherapy clinic for ${DAYS} days. Every day patients arrive; choose up to 2 treatments for each.`, `${DAYS} din apna physiotherapy clinic chalayein. Roz mareez aate hain; har aik ke liye 2 tak treatments chunein.`)}</li>
            <li>{tx("Evidence-based plans earn more money and reputation. Harmful choices bring complaints and refunds.", "Saboot par mabni plans zyada paisa aur reputation dete hain. Nuksan deh faislon par shikayat aur refund.")}</li>
            <li>{tx("Watch for red flags: a dangerous patient must be referred, not treated. Spend profit on upgrades.", "Red flags par nazar rakhein: khatarnaak mareez ko refer karna hai, ilaaj nahi. Munafa upgrades par lagayein.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" onClick={start} disabled={!data}>{failed ? tx("Could not load", "Load nahi hua") : data ? tx("Open the clinic", "Clinic kholein") : tx("Loading…", "Load ho raha hai…")}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}

      {phase === "event" && event && (
        <div className="gm-card ct-event"><p className="ct-ev-em" aria-hidden="true">{event.emoji}</p><h2>{tx(`Morning of day ${day}`, `Din ${day} ki subah`)}</h2><p>{L(event)}</p>{dayCash !== 0 && <p className="gm-err">{money(dayCash)}</p>}<button type="button" className="gm-btn hot" onClick={() => setPhase("consult")}>{tx("Open the doors", "Darwaze kholein")}</button></div>
      )}

      {(phase === "consult" || phase === "result") && b && data && (
        <>
          <div className="ct-queue" aria-label={tx("Waiting room", "Intezar gah")}>{queue.map((x, k) => <span key={k} className={k < pi ? "gone" : k === pi ? "now" : ""}>{k < pi ? "✔" : k === pi ? x.emoji : "🧍"}</span>)}</div>
          <div className={`ct-patient${flags ? " flag" : ""}`}>
            <span className="ct-avatar" aria-hidden="true">{b.emoji}</span>
            <div>
              <h2>{L(b.name)} {flags && <span className="ct-flag">🚩 {tx("Red flag!", "Red flag!")}</span>}</h2>
              <p className="ct-story">“{L(b.story)}”</p>
            </div>
          </div>
          {phase === "consult" && (
            <>
              <p className="gm-fine">{tx(`Choose up to ${slots(owned)} treatments:`, `${slots(owned)} tak treatments chunein:`)}</p>
              <div className="ct-hand">
                {hand.map((id) => {
                  const c = cardOf(id); const warn = !!owned.cpd && !b.red && (rate(b, id) === "harmful");
                  return <button key={id} type="button" className={`ct-card${sel.includes(id) ? " on" : ""}${warn ? " warn" : ""}`} aria-pressed={sel.includes(id)} onClick={() => toggle(id)}><span aria-hidden="true">{c.emoji}</span><b>{L(c.name)}</b><small>{L(c.desc)}</small>{warn && <em>⚠️ {tx("Harmful here", "Yahan nuksan deh")}</em>}</button>;
                })}
              </div>
              <button type="button" className="gm-btn hot ct-go" onClick={doTreat} disabled={!sel.length}>{tx("Treat this patient", "Mareez ka ilaaj karein")}</button>
            </>
          )}
          {phase === "result" && res && (
            <div ref={resRef} className={`gm-card ct-res ${res.outcome}`}>
              <p className="ct-res-em" aria-hidden="true">{OUT[res.outcome][0]}</p>
              <h3>{tx(OUT[res.outcome][1], OUT[res.outcome][2])}</h3>
              <p><b>{res.fee + res.cash >= 0 ? "+" : "−"}{money(Math.abs(res.fee + res.cash))}</b> · {tx("Reputation", "Reputation")} {res.rep >= 0 ? "+" : ""}{res.rep}</p>
              <ul className="gm-finds">{sel.map((id, k) => <li key={id} className={res.ratings[k] === "strong" || res.ratings[k] === "ok" ? "ok" : "bad"}><b>{L(cardOf(id).name)}</b> {b.why[id] ? L(b.why[id]) : (res.ratings[k] === "weak" ? tx("Little evidence of benefit here.", "Yahan faide ka saboot kam hai.") : "")}</li>)}</ul>
              <p className="gm-fine">{L(b.teach)}</p>
              <button type="button" className="gm-btn hot" onClick={nextPatient}>{pi + 1 < queue.length ? tx("Next patient", "Agla mareez") : tx("Close the day", "Din khatam karein")}</button>
            </div>
          )}
        </>
      )}

      {phase === "endday" && (
        <div className="gm-card ct-shop">
          <h2>🌙 {tx(`End of day ${day}`, `Din ${day} khatam`)}</h2>
          <p>{tx(`Rent paid: ${money(RENT)}. Cash now ${money(cash)}.`, `Kiraya diya: ${money(RENT)}. Ab cash ${money(cash)}.`)}</p>
          <h3>{tx("Upgrade the clinic", "Clinic upgrade karein")}</h3>
          <div className="ct-shopgrid">
            {UPGRADES.map((u) => <button key={u.id} type="button" disabled={!!owned[u.id] || cash < u.cost} onClick={() => buy(u.id)} className={owned[u.id] ? "own" : ""}><span aria-hidden="true">{u.emoji}</span><b>{tx(u.en, u.ur)}</b><small>{tx(u.ten, u.tur)}</small><em>{owned[u.id] ? tx("Owned ✔", "Mil gaya ✔") : money(u.cost)}</em></button>)}
          </div>
          <button type="button" className="gm-btn hot" onClick={nextDay}>{tx(`Start day ${day + 1}`, `Din ${day + 1} shuru karein`)}</button>
        </div>
      )}

      {phase === "over" && (
        <>
          <div className="gm-card ms-over">
            <h2>{closed ? tx("The clinic closed 😢", "Clinic band ho gaya 😢") : tx("Your clinic's first two weeks!", "Aap ke clinic ke pehle do hafte!")}</h2>
            <p><b style={{ fontSize: "1.8rem" }}>{final}</b> {tx("points", "points")}</p>
            <ul className="gm-finds"><li className="ok"><b>{tx("Cash", "Cash")}</b> {money(cash)}</li><li className="ok"><b>{tx("Reputation", "Reputation")}</b> {Math.round(rep)}/100</li><li className="ok"><b>{tx("Patients helped", "Mareez jinhe faida hua")}</b> {helped}/{treatedN}</li></ul>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("New clinic", "Naya clinic")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="clinic-tycoon" score={final} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
        </>
      )}
      <GameBoard game="clinic-tycoon" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game. Ratings are evidence-informed teaching simplifications; real patients need a full assessment and clinical judgement.", "Seekhne ka game. Ratings teaching ke liye saboot par mabni saada hain; asal mareez ko mukammal assessment aur clinical judgement chahiye.")}</p>
    </div>
  );
}
