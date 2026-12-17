"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import PatientStage, { type Action } from "./three/PatientStage";
import { ARM_LEVELS, BUDGET, CASES_PER_RUN, LEG_LEVELS, LEVEL_SUMMARY, MYOTOMES, POINTS, REFLEXES, caseScore, isArm, makeCases, testPin, testPower, testReflex, type Case, type Level } from "@/lib/games/neuro-logic";

type Tab = "power" | "pin" | "reflex";
type Finding = { key: string; label: string; text: string; bad: boolean };
type Done = { level: Level; guess: Level; used: number; points: number };

export default function NeuroClinic() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [cases, setCases] = useState<Case[]>([]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"ready" | "exam" | "result" | "over">("ready");
  const [tab, setTab] = useState<Tab>("power");
  const [found, setFound] = useState<Finding[]>([]);
  const [action, setAction] = useState<Action>(null);
  const [guess, setGuess] = useState<Level | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [boardKey, setBoardKey] = useState(0);
  const [best, setBest] = useState(0);
  useEffect(() => { setBest(loadStore().best["neuro-clinic"] ?? 0); }, []);
  const c = cases[i];
  const arm = c ? isArm(c.level) : true;
  const region = arm ? ("arm" as const) : ("leg" as const);
  const levels = arm ? ARM_LEVELS : LEG_LEVELS;
  const L = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);
  const used = found.length;
  const left = BUDGET - used;
  const myos = useMemo(() => MYOTOMES.filter((m) => levels.includes(m.level)), [levels]);
  const pts = useMemo(() => POINTS.filter((p) => levels.includes(p.level)), [levels]);
  const refl = useMemo(() => REFLEXES.filter((r) => r.levels.some((l) => levels.includes(l))), [levels]);

  const start = () => { setCases(makeCases((Date.now() ^ (Math.random() * 1e9)) >>> 0)); setI(0); setScore(0); setDone([]); reset(); setPhase("exam"); };
  const reset = () => { setFound([]); setAction(null); setGuess(null); setTab("power"); };
  const addFinding = (f: Finding) => { setFound((x) => [...x, f]); beep(f.bad ? 220 : 520, 80); };
  const doPower = (id: string) => {
    const m = MYOTOMES.find((x) => x.id === id)!; if (!c || found.some((f) => f.key === "p-" + id) || left <= 0) return;
    const r = testPower(c, m); setAction({ n: Date.now(), kind: "power", id, value: r.grade });
    addFinding({ key: "p-" + id, label: L(m.name), text: `${r.grade}/5 ${r.weak ? tx("weak", "kamzor") : tx("normal", "normal")}`, bad: r.weak });
  };
  const doPin = (id: string) => {
    const p = POINTS.find((x) => x.id === id)!; if (!c || found.some((f) => f.key === "s-" + id) || left <= 0) return;
    const r = testPin(c, p); setAction({ n: Date.now(), kind: "pin", id, value: r.felt === "reduced" ? 1 : 0 });
    addFinding({ key: "s-" + id, label: L(p.name), text: r.felt === "reduced" ? tx(c.sensory === "absent" ? "numb: cannot feel the pin" : "reduced: feels dull", c.sensory === "absent" ? "sunn: pin mehsoos nahi" : "kam: dhundhla mehsoos") : tx("normal: sharp", "normal: tez mehsoos"), bad: r.felt === "reduced" });
  };
  const doReflex = (id: string) => {
    const r = REFLEXES.find((x) => x.id === id)!; if (!c || found.some((f) => f.key === "r-" + id) || left <= 0) return;
    const res = testReflex(c, r); setAction({ n: Date.now(), kind: "reflex", id, value: res.grade });
    addFinding({ key: "r-" + id, label: L(r.name), text: res.reduced ? tx("1+ diminished", "1+ kam") : tx("2+ normal", "2+ normal"), bad: res.reduced });
  };
  const submit = (g: Level) => {
    if (!c || guess) return;
    setGuess(g);
    const ok = g === c.level; const pts2 = caseScore(ok, used);
    ok ? good() : bad();
    setScore((s) => s + pts2); setDone((d) => [...d, { level: c.level, guess: g, used, points: pts2 }]); setPhase("result");
  };
  const next = () => { if (i + 1 >= CASES_PER_RUN) { setPhase("over"); setBest((b) => Math.max(b, score)); return; } setI(i + 1); reset(); setPhase("exam"); };
  const share = () => shareScore(`🧠 Neuro Clinic on PNA: ${score} points, found ${done.filter((d) => d.level === d.guess).length}/${CASES_PER_RUN} lesion levels. Can you do better?`);
  const tabs: [Tab, string][] = [["power", tx("Power", "Taqat")], ["pin", tx("Sensation", "Ehsaas")], ["reflex", tx("Reflexes", "Reflexes")]];

  return (
    <div className="gm-wrap">
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className="gm-chip">{tx("Patient", "Mareez")} {Math.min(i + 1, CASES_PER_RUN)}/{CASES_PER_RUN}</span>
        {phase === "exam" && <span className={`gm-chip${left <= 2 ? " hot" : ""}`}>{tx("Tests left", "Baqi tests")} <b>{left}</b></span>}
        <Toggle />
      </div>
      {phase === "ready" && (
        <div className="gm-card">
          <h2>{tx("Neuro Clinic", "Neuro Clinic")}</h2>
          <ol className="gm-list">
            <li>{tx("Each patient has one irritated nerve root in the neck or low back. You must find which level.", "Har mareez ki gardan ya kamar mein aik nerve root pareshan hai. Aap ko level dhoondna hai.")}</li>
            <li>{tx("You have 7 tests: muscle power (myotomes), pin-prick at the key sensory points (dermatomes) and tendon reflexes.", "Aap ke paas 7 tests hain: muscle ki taqat (myotomes), key sensory points par pin (dermatomes) aur tendon reflexes.")}</li>
            <li>{tx("Name the level. Fewer tests used means more points. A wrong level scores nothing but you learn the pattern.", "Level batayein. Kam tests par zyada points. Ghalat level par points nahi, magar pattern seekhne ko milta hai.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" onClick={start}>{tx("Start", "Shuru karein")}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}
      {c && (phase === "exam" || phase === "result") && (
        <>
          <PatientStage side={c.side} region={region} action={action} label={tx("3D patient: the tested limb moves for each test", "3D mareez: har test par tested limb hilta hai")} />
          <div className="gm-card"><p>{L(c.story)}</p><p className="gm-fine">{tx(`Examining the ${c.side} ${arm ? "arm" : "leg"}.`, `${c.side === "right" ? "Seedhe" : "Ulte"} ${arm ? "bazu" : "taang"} ka muaina.`)}</p></div>
          {phase === "exam" && (
            <div className="gm-card">
              <div className="gm-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
              <div className="gm-tests">
                {tab === "power" && myos.map((m) => { const d = found.some((f) => f.key === "p-" + m.id); return <button key={m.id} type="button" disabled={d || left <= 0} onClick={() => doPower(m.id)}><b>{L(m.name)}</b><small>{L(m.action)}</small></button>; })}
                {tab === "pin" && pts.map((p) => { const d = found.some((f) => f.key === "s-" + p.id); return <button key={p.id} type="button" disabled={d || left <= 0} onClick={() => doPin(p.id)}><b>{L(p.name)}</b><small>{tx("Pin-prick at this key point", "Is key point par pin")}</small></button>; })}
                {tab === "reflex" && refl.map((r) => { const d = found.some((f) => f.key === "r-" + r.id); return <button key={r.id} type="button" disabled={d || left <= 0} onClick={() => doReflex(r.id)}><b>{L(r.name)}</b><small>{tx("Tap the tendon with the hammer", "Hathode se tendon par maarein")}</small></button>; })}
              </div>
              <h3 style={{ marginTop: 12 }}>{tx("Findings", "Nataij")}</h3>
              {found.length === 0 ? <p className="gm-fine">{tx("Nothing yet. Pick a test.", "Abhi kuch nahi. Koi test chunein.")}</p> : <ul className="gm-finds">{found.map((f) => <li key={f.key} className={f.bad ? "bad" : "ok"}><b>{f.label}</b> {f.text}</li>)}</ul>}
              <h3 style={{ marginTop: 12 }}>{tx("Which root level?", "Kaun sa root level?")}</h3>
              <div className="gm-row">{levels.map((l) => <button key={l} type="button" className="gm-btn" onClick={() => submit(l)} disabled={used < 1}>{l}</button>)}</div>
              {used < 1 && <p className="gm-fine">{tx("Do at least one test first.", "Pehle kam az kam aik test karein.")}</p>}
            </div>
          )}
          {phase === "result" && guess && (
            <div className="gm-card">
              <p className={guess === c.level ? "gm-ok" : "gm-err"}><b>{guess === c.level ? "✔ " : "✘ "}{tx(`The lesion was at ${c.level}`, `Masla ${c.level} par tha`)}</b> · +{done[done.length - 1]?.points ?? 0} · {tx(`${used} tests used`, `${used} tests istemal`)}</p>
              <p>{L(LEVEL_SUMMARY[c.level])}</p>
              {guess !== c.level && <p className="gm-fine">{L(LEVEL_SUMMARY[guess])}</p>}
              {found.length > 0 && <ul className="gm-finds">{found.map((f) => <li key={f.key} className={f.bad ? "bad" : "ok"}><b>{f.label}</b> {f.text}</li>)}</ul>}
              <button type="button" className="gm-btn hot" onClick={next}>{i + 1 >= CASES_PER_RUN ? tx("See my result", "Mera result dekhein") : tx("Next patient", "Agla mareez")}</button>
            </div>
          )}
        </>
      )}
      {phase === "over" && (
        <>
          <div className="gm-card">
            <h2>{tx("Clinic finished!", "Clinic mukammal!")}</h2>
            <p><b style={{ fontSize: "1.6rem" }}>{score}</b> {tx("points", "points")}</p>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="neuro-clinic" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
          <div className="gm-card gm-learn">
            <h3>{tx("Your patients", "Aap ke mareez")}</h3>
            <table><tbody>{done.map((d, k) => <tr key={k} className={d.level === d.guess ? "" : "miss"}><td>{d.level}</td><td>{d.guess}</td><td>{d.used}</td><td>{d.points}</td></tr>)}</tbody></table>
            <p className="gm-fine">{tx("Columns: true level, your answer, tests used, points.", "Columns: asal level, aap ka jawab, istemal tests, points.")}</p>
          </div>
        </>
      )}
      <GameBoard game="neuro-clinic" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game, not a diagnostic tool. Key muscles and sensory points follow the ASIA standard. Real patients often show overlap between levels and need a full examination and imaging when indicated.", "Seekhne ka khel hai, tashkhees ka tool nahi. Key muscles aur sensory points ASIA standard ke mutabiq hain. Asal mareezon mein levels ka overlap aam hai aur zaroorat par poora muaina aur imaging chahiye.")}</p>
    </div>
  );
}
