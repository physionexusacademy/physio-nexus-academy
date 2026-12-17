"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { TRIALS, amplitude, hasClonus, makeTrials, timingQuality, trialScore, type ReflexData, type Timing, type Trial } from "@/lib/games/reflex-logic";

type Step = "ready" | "site" | "strike" | "watch" | "grade" | "result" | "over";
type Log = { reflex: string; truth: number; answer: number; siteOk: boolean; reinforced: boolean; points: number };

export default function ReflexHammer() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [data, setData] = useState<ReflexData | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>("ready");
  const [trials, setTrials] = useState<Trial[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [log, setLog] = useState<Log[]>([]);
  const [siteMsg, setSiteMsg] = useState<string | null>(null);
  const [siteOk, setSiteOk] = useState(true);
  const [timing, setTiming] = useState<Timing | null>(null);
  const [firstTiming, setFirstTiming] = useState<Timing | null>(null);
  const [reinforced, setReinforced] = useState(false);
  const [answer, setAnswer] = useState<number | null>(null);
  const [lastPts, setLastPts] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [best, setBest] = useState(0);
  const [markerPos, setMarkerPos] = useState(0);
  const t0 = useRef(0);
  const limb = useRef<SVGGElement | null>(null);
  const markerRef = useRef(0);
  const anim = useRef(0);

  useEffect(() => { fetch("/games-data/reflex.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setFailed(true)); setBest(loadStore().best["reflex-hammer"] ?? 0); }, []);
  const trial = trials[i];
  const def = data?.reflexes.find((r) => r.id === trial?.reflex);
  const part = def?.move.part;

  const start = () => { if (!data) return; setTrials(makeTrials((Date.now() ^ (Math.random() * 1e9)) >>> 0)); setI(0); setScore(0); setStreak(0); setLog([]); resetTrial(); setStep("site"); };
  const resetTrial = () => { setSiteMsg(null); setSiteOk(true); setTiming(null); setFirstTiming(null); setReinforced(false); setAnswer(null); t0.current = Date.now(); };

  // sweeping timing marker (a sine so it slows at the edges and is easy to read)
  useEffect(() => {
    if (step !== "strike") return;
    let raf = 0; const s = performance.now();
    const loop = (n: number) => { const p = 0.5 + 0.5 * Math.sin(((n - s) / 1000) * 2.6 - Math.PI / 2 + 0.6); markerRef.current = p; setMarkerPos(p); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const swing = useCallback((grade: number, rein: boolean) => {
    if (!def) return;
    cancelAnimationFrame(anim.current);
    const amp = amplitude(grade, rein), clonus = hasClonus(grade), sign = def.move.sign;
    const s = performance.now();
    const loop = (n: number) => {
      const t = (n - s) / 1000;
      let a = 0;
      if (clonus) a = t < 1.6 ? amp * 0.5 * (1 - Math.cos(2 * Math.PI * 5.5 * t)) * (t < 0.2 ? 1 : 0.8) : 0;
      else a = t < 0.9 ? amp * Math.sin((Math.PI * t) / 0.9) * Math.exp(-t * 0.6) : 0;
      limb.current?.setAttribute("transform", `rotate(${sign * a} ${def.move.part === "foot" ? "331 398" : def.move.part === "leg" ? "331 244" : "190 186"})`);
      if (t < 1.7) anim.current = requestAnimationFrame(loop); else limb.current?.setAttribute("transform", "rotate(0)");
    };
    anim.current = requestAnimationFrame(loop);
  }, [def]);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const pickSite = (id: string) => {
    if (step !== "site" || !trial) return;
    if (id === trial.reflex) { good(); setSiteOk(true); setSiteMsg(null); setStep("strike"); }
    else { bad(); setSiteOk(false); const wrong = data!.reflexes.find((r) => r.id === id)!; setSiteMsg(tx(`That is the ${wrong.name.en.toLowerCase()} site. The one you want is the glowing dot.`, `Wo ${wrong.name.ur} ki jagah hai. Aap ko chamakta hua dot chahiye.`)); setStep("strike"); }
  };
  const strike = () => {
    if (step !== "strike") return;
    const q = timingQuality(markerRef.current);
    if (q === "weak") { setFirstTiming("weak"); setTiming("weak"); bad(); return; } // weak strike: try once more, no penalty, but the timing points are lost
    beep(220, 70, "square", 0.07);
    const t = firstTiming ? "weak" : q; // after a weak first strike the timing points are lost
    setTiming(t); setStep("watch");
    swing(trial.grade, false);
    setTimeout(() => setStep("grade"), 1500);
  };
  const reinforce = () => { if (step !== "grade") return; setReinforced(true); setStep("watch"); beep(330, 60); swing(trial.grade, true); setTimeout(() => setStep("grade"), 1500); };
  const grade = (g: number) => {
    if (step !== "grade") return;
    const secs = (Date.now() - t0.current) / 1000;
    const r = trialScore({ siteOk, timing, truth: trial.grade, answer: g, reinforced, streak, secs });
    setAnswer(g); setLastPts(r.points); setScore((s) => s + r.points);
    setStreak(r.fullyCorrect ? streak + 1 : 0);
    r.fullyCorrect ? good() : bad();
    setLog((l) => [...l, { reflex: trial.reflex, truth: trial.grade, answer: g, siteOk, reinforced, points: r.points }]);
    setStep("result");
  };
  const next = () => { if (i + 1 >= TRIALS) { setStep("over"); setBest((b) => Math.max(b, score)); return; } setI(i + 1); resetTrial(); limb.current?.setAttribute("transform", "rotate(0)"); setStep("site"); };

  if (failed) return <p className="gm-err">{tx("The game could not load. Please check your connection and try again.", "Game load nahi hui. Connection check karke dobara koshish karein.")}</p>;
  const gname = (g: number) => data!.grades[g];
  const share = () => shareScore(`🔨 Reflex Hammer on PNA: ${score} points! Can you grade the reflexes better than me?`);
  const L = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);

  return (
    <div className="gm-wrap">
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className={`gm-chip${streak >= 2 ? " hot" : ""}`}>{tx("Streak", "Streak")} {streak}</span>
        <span className="gm-chip">{tx("Patient", "Mareez")} {Math.min(i + 1, TRIALS)}/{TRIALS}</span>
        <Toggle />
      </div>
      {step === "ready" && (
        <div className="gm-card">
          <h2>{tx("Reflex Hammer", "Reflex Hammer")}</h2>
          <ol className="gm-list">
            <li>{tx("You are told which reflex to test. Tap the correct tendon on the patient.", "Aap ko bataya jata hai kaun sa reflex test karna hai. Mareez par sahi tendon par tap karein.")}</li>
            <li>{tx("Time your strike: stop the marker in the green zone.", "Strike ka waqt chunein: marker ko green zone mein rokein.")}</li>
            <li>{tx("Watch the limb, then grade the reflex from 0 to 4+. If you see little or no response, reinforce first (Jendrassik) before you call it absent.", "Limb ko dekhein, phir reflex ko 0 se 4+ grade dein. Response kam ya na ho to absent kehne se pehle reinforce (Jendrassik) karein.")}</li>
          </ol>
          <p className="gm-fine">{tx("10 patients. Streak bonus up to ×1.5.", "10 mareez. Streak bonus ×1.5 tak.")}</p>
          <button type="button" className="gm-btn hot" disabled={!data} onClick={start}>{data ? tx("Start", "Shuru karein") : tx("Loading…", "Load ho raha hai…")}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}
      {data && trial && step !== "ready" && step !== "over" && (
        <>
          <p className="gm-prompt" aria-live="polite"><span>{tx("Test this reflex", "Ye reflex test karein")}</span> <b>{L(def!.name)} <small style={{ color: "#94a3b8", fontWeight: 600 }}>({def!.root})</small></b></p>
          <div className="gm-canvas-box" style={{ touchAction: "manipulation" }}>
            <svg viewBox="0 0 480 440" role="img" aria-label={tx("Seated patient. Tap the tendon to test.", "Baithe huay mareez. Test ke liye tendon par tap karein.")} style={{ display: "block", width: "100%", height: "auto", background: "#0a1426" }}>
              <g fill="#1b2a46" stroke="#5b7aa8" strokeWidth="3" strokeLinejoin="round">
                <circle cx="150" cy="50" r="28" />
                <rect x="118" y="82" width="74" height="160" rx="26" />
                <rect x="150" y="214" width="190" height="42" rx="20" />
                <rect x="146" y="92" width="34" height="100" rx="16" fill="#22365a" />
                {part !== "forearm" && <rect x="176" y="168" width="124" height="36" rx="16" fill="#22365a" />}
                {part === "forearm" && <g ref={limb}><rect x="176" y="168" width="124" height="36" rx="16" fill="#27406b" /></g>}
                {part !== "leg" && <rect x="312" y="240" width="38" height="160" rx="18" />}
                {part === "leg" && <g ref={limb}><rect x="312" y="240" width="38" height="160" rx="18" fill="#27406b" /><rect x="296" y="392" width="76" height="22" rx="10" fill="#27406b" /></g>}
                {part === "foot" && <g ref={limb}><rect x="296" y="392" width="76" height="22" rx="10" fill="#27406b" /></g>}
                {part === "forearm" && <rect x="296" y="392" width="76" height="22" rx="10" />}
              </g>
              {data.reflexes.map((r) => (
                <g key={r.id} onClick={() => pickSite(r.id)} style={{ cursor: step === "site" ? "pointer" : "default" }} role="button" aria-label={L(r.site)} tabIndex={step === "site" ? 0 : -1} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickSite(r.id); } }}>
                  <circle cx={r.x} cy={r.y} r="30" fill="transparent" />
                  <circle cx={r.x} cy={r.y} r={step !== "site" && r.id === trial.reflex ? 12 : 9} fill={step === "site" ? "#fbbf24" : r.id === trial.reflex && step === "strike" ? "#f87171" : "rgba(251,191,36,.25)"} stroke="#fff" strokeWidth="2" className={step === "site" ? "gm-pulse" : undefined} />
                  {!siteOk && r.id === trial.reflex && <circle cx={r.x} cy={r.y} r="20" fill="none" stroke="#5eead4" strokeWidth="3" className="gm-pulse" />}
                </g>
              ))}
              {step === "strike" && <text x={def!.x - 38} y={def!.y + 8} fontSize="30">🔨</text>}
            </svg>
          </div>
          {step === "site" && <p className="gm-fine">{tx("Tap the glowing dot that matches. Each dot is a different tendon.", "Wo chamakta dot chunein jo match karta hai. Har dot alag tendon hai.")}</p>}
          {step === "strike" && (
            <div className="gm-card gm-strike">
              {siteMsg && <p className="gm-err" role="status">{siteMsg}</p>}
              <p className="gm-fine">{tx(`Strike ${L(def!.site)}. Press Strike when the marker is in the green zone.`, `${L(def!.site)} par strike karein. Marker green zone mein ho to Strike dabayein.`)}</p>
              <div className="gm-meter" aria-hidden="true"><i className="z-g" /><i className="z-p" /><b style={{ left: `${markerPos * 100}%` }} /></div>
              {timing === "weak" && <p className="gm-err" role="status">{tx("Too weak or off target. Try once more (no penalty, but you lose the timing points).", "Strike kamzor ya ghalat jagah. Aik baar aur koshish karein (saza nahi, magar timing points nahi milenge).")}</p>}
              <button type="button" className="gm-btn hot" onClick={strike}>🔨 {tx("Strike!", "Strike!")}</button>
            </div>
          )}
          {step === "watch" && <p className="gm-fine" aria-live="polite">{tx("Watch the response…", "Response dekhein…")}</p>}
          {(step === "grade" || step === "result") && (
            <div className="gm-card">
              {step === "grade" && (
                <>
                  <p><b>{tx("How would you grade the response?", "Response ko aap kya grade denge?")}</b></p>
                  <div className="gm-grades">{data.grades.map((g) => <button key={g.g} type="button" onClick={() => grade(g.g)}><b>{g.label}</b><small>{L(g.name)}</small></button>)}</div>
                  <button type="button" className="gm-btn alt" onClick={reinforce} disabled={reinforced} style={{ marginTop: 10 }}>{reinforced ? tx("Reinforced (Jendrassik)", "Reinforce ho gaya (Jendrassik)") : tx("Reinforce (Jendrassik): hook fingers and pull, then strike again", "Reinforce (Jendrassik): ungliyan phansa kar kheenchein, phir strike")}</button>
                  <p className="gm-fine">{tx("Little or no response? Always reinforce before calling a reflex absent.", "Response kam ya nahi? Reflex ko absent kehne se pehle hamesha reinforce karein.")}</p>
                </>
              )}
              {step === "result" && answer !== null && (
                <>
                  <p className={answer === trial.grade ? "gm-ok" : "gm-err"}>{answer === trial.grade ? "✔ " : "✘ "}{tx("True grade", "Asal grade")}: <b>{gname(trial.grade).label} {L(gname(trial.grade).name)}</b> · {tx("you said", "aap ne kaha")} {gname(answer).label} · +{lastPts}</p>
                  {answer === 0 && !reinforced && <p className="gm-err">{tx("Always reinforce before calling a reflex absent.", "Reflex ko absent kehne se pehle hamesha reinforce karein.")}</p>}
                  {!siteOk && <p className="gm-fine">{tx(`Site: ${L(def!.site)}.`, `Jagah: ${L(def!.site)}.`)}</p>}
                  <p>{L(gname(trial.grade).teach)}</p>
                  <p className="gm-fine">{tx(`${L(def!.name)}: root ${def!.root}; normal response: ${L(def!.response)}.`, `${L(def!.name)}: root ${def!.root}; normal response: ${L(def!.response)}.`)}</p>
                  <button type="button" className="gm-btn hot" onClick={next}>{i + 1 >= TRIALS ? tx("See my result", "Mera result dekhein") : tx("Next patient", "Agla mareez")}</button>
                </>
              )}
            </div>
          )}
        </>
      )}
      {step === "over" && data && (
        <>
          <div className="gm-card">
            <h2>{tx("Clinic finished!", "Clinic mukammal!")}</h2>
            <p><b style={{ fontSize: "1.6rem" }}>{score}</b> {tx("points", "points")}</p>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="reflex-hammer" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
          <div className="gm-card gm-learn">
            <h3>{tx("Your patients", "Aap ke mareez")}</h3>
            <table><tbody>
              {log.map((l, k) => { const d = data.reflexes.find((r) => r.id === l.reflex)!; const bad = l.answer !== l.truth || !l.siteOk; return <tr key={k} className={bad ? "miss" : ""}><td>{L(d.name)}</td><td>{d.root}</td><td>{gname(l.truth).label}</td><td>{gname(l.answer).label}</td></tr>; })}
            </tbody></table>
            <p className="gm-fine">{tx("Columns: reflex, root, true grade, your grade. Red rows need another look.", "Columns: reflex, root, asal grade, aap ka grade. Red rows dobara dekhein.")}</p>
          </div>
        </>
      )}
      <GameBoard game="reflex-hammer" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game, not a diagnostic tool. Reflex roots are standard textbook values and grading follows the common 0 to 4+ scale. Real reflex assessment also compares both sides and looks at the whole patient.", "Seekhne ka khel hai, tashkhees ka tool nahi. Reflex roots standard kitaabi values hain aur grading aam 0 se 4+ scale par hai. Asal reflex assessment mein dono taraf ka muqabla aur poora mareez dekha jata hai.")}</p>
    </div>
  );
}
