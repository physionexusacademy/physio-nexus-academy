"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Share2 } from "lucide-react";
import type { ExamRoom } from "@/lib/virtual-patient/engine";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { openRoom } from "./three/openRoom";
import { NORMAL, REGIONS, TEST_NAME, type Region, type TestKind } from "@/lib/games/chain-data";
import { BUDGET, CASES_PER_RUN, caseScore, finding, makeRun, regionName } from "@/lib/games/chain-logic";
import type { ChainQ } from "@/lib/games/chain-data";

const SHORT: Record<Region, string> = { foot: "Foot", ankle: "Ankle", knee: "Knee", hip: "Hip", pelvis: "Pelvis", thoracic: "Mid-back", shoulder: "Shoulder", neck: "Neck" };
type Found = { key: string; region: Region; test: TestKind; text: string; abnormal: boolean };
type Done = { id: string; rootOk: boolean; mechOk: boolean; used: number; points: number; root: Region };

export default function ChainReaction() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const host = useRef<HTMLDivElement | null>(null);
  const stageBox = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<ExamRoom | null>(null);
  const dots = useRef<Map<string, HTMLElement>>(new Map());
  const [pct, setPct] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<"ready" | "exam" | "decide" | "result" | "over">("ready");
  const [cases, setCases] = useState<ChainQ[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [found, setFound] = useState<Found[]>([]);
  const [sel, setSel] = useState<Region | null>(null);
  const [rootPick, setRootPick] = useState<Region | null>(null);
  const [mechPick, setMechPick] = useState<number | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [best, setBest] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const q = cases[i];
  const used = found.length;
  useEffect(() => { setBest(loadStore().best["chain-reaction"] ?? 0); }, []);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let stop = false, raf = 0;
    (async () => {
      const exam = await openRoom(el, { position: "standing", outfit: "sport", onProgress: setPct, isStopped: () => stop });
      if (!exam) { if (!stop) setFailed(true); return; }
      exam.controls.enabled = false;
      roomRef.current = exam;
      const loop = () => {
        for (const [key, node] of dots.current) {
          const [id, side] = key.split("|");
          try { const s = exam.project(exam.landmarkWorld(id, side as "left" | "right" | "mid")); node.style.display = s.visible ? "" : "none"; node.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`; } catch { node.style.display = "none"; }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      const base = exam.landmarkWorld("umbilicus", "mid");
      exam.frameCamera(false, base.clone().setY(base.y + 0.05), 3.4, exam.camera.position.clone().set(0, 0.12, 1));
      setReady(true);
    })();
    return () => { stop = true; cancelAnimationFrame(raf); roomRef.current?.dispose(); roomRef.current = null; };
  }, []);

  const posePatient = useCallback((c: ChainQ | undefined) => {
    const exam = roomRef.current; if (!exam || !c) return;
    const p = c.chain.pose; const o: Record<string, unknown> = {};
    for (const s of ["left", "right"] as const) {
      if (p.hip) o[`hip.${s}`] = p.hip; if (p.knee) o[`knee.${s}`] = p.knee; if (p.ankle) o[`ankle.${s}`] = p.ankle; if (p.shoulder) o[`shoulder.${s}`] = p.shoulder;
    }
    if (p.trunk) o.trunk = p.trunk; if (p.neck) o.neck = p.neck;
    void exam.setPose(o as never, { animate: true, replace: true, duration: 700 });
  }, []);
  useEffect(() => { if (ready && q) posePatient(q); }, [ready, q, posePatient]);

  const stageTop = () => { try { stageBox.current?.parentElement?.scrollIntoView({ block: "start" }); } catch { /* ignore */ } };
  const start = () => { stageTop(); setCases(makeRun((Date.now() ^ (Math.random() * 1e9)) >>> 0)); setI(0); setScore(0); setDone([]); setFound([]); setSel(null); setRootPick(null); setMechPick(null); setPhase("exam"); };
  const test = (region: Region, kind: TestKind) => {
    if (!q || phase !== "exam" || used >= BUDGET) return;
    const key = `${region}.${kind}`; if (found.some((f) => f.key === key)) return;
    const f = finding(q.chain, region, kind);
    setFound((x) => [...x, { key, region, test: kind, text: f ? f.text : NORMAL[key as `${Region}.${TestKind}`], abnormal: !!f && !/normal/i.test(f.text) }]);
    beep(f ? 330 : 560, 90);
  };
  const submit = () => {
    if (!q || !rootPick || mechPick === null) return;
    const rootOk = rootPick === q.chain.root, mechOk = mechPick === q.mechAnswer;
    const pts = caseScore(rootOk, mechOk, used);
    rootOk && mechOk ? good() : bad();
    setScore((s) => s + pts); setDone((d) => [...d, { id: q.chain.id, rootOk, mechOk, used, points: pts, root: q.chain.root }]);
    setPhase("result");
  };
  const next = () => {
    if (i + 1 >= cases.length) { setPhase("over"); setBest((b) => Math.max(b, score)); return; }
    stageTop(); setI(i + 1); setFound([]); setSel(null); setRootPick(null); setMechPick(null); setPhase("exam");
  };
  const share = () => shareScore(`🔗 Chain Reaction on PNA: ${score} points, ${done.filter((d) => d.rootOk).length}/${CASES_PER_RUN} root causes found. Can you beat me?`);
  const chainSteps = useMemo(() => (phase === "result" && q ? q.chain.steps : []), [phase, q]);
  const dotList = useMemo(() => REGIONS.map((r) => ({ r, key: `${r.lm}|${r.side ? "right" : "mid"}` })), []);
  const stepOf = (region: Region) => chainSteps.findIndex((s) => s.region === region);

  return (
    <div className="gm-wrap cr">
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className="gm-chip">{tx("Patient", "Mareez")} {Math.min(i + 1, CASES_PER_RUN)}/{CASES_PER_RUN}</span>
        {(phase === "exam" || phase === "decide") && <span className={`gm-chip${BUDGET - used <= 2 ? " hot" : ""}`}>{tx("Tests left", "Baqi tests")} <b>{BUDGET - used}</b></span>}
        <Toggle />
      </div>

      {phase === "ready" && (
        <div className="gm-card ms-intro">
          <h2>🔗 Chain Reaction</h2>
          <ol className="gm-list">
            <li>{tx("The pain is rarely where the problem starts. A stiff or weak joint can force its neighbours to move too much.", "Dard aksar wahan nahi hota jahan masla shuru hota hai. Aik sakht ya kamzor joint apne parosi joints ko zyada hilne par majboor karta hai.")}</li>
            <li>{tx(`Tap a body region on the patient and test it: move it, or load it. You have ${BUDGET} tests.`, `Mareez ke jism ke hisse par tap karke test karein: hilayein ya bojh dalein. Aap ke paas ${BUDGET} tests hain.`)}</li>
            <li>{tx("Name the ROOT joint and how the chain works. A stuck or weak joint is usually the cause; excess movement is usually the compensation.", "ROOT joint batayein aur ye ke chain kaise chalti hai. Sakht ya kamzor joint aksar wajah hota hai; zyada harkat aksar compensation hoti hai.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" onClick={start} disabled={!ready}>{ready ? tx("Start", "Shuru karein") : `${tx("Loading patient", "Mareez load ho raha hai")} ${pct}%`}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
          {failed && <p className="gm-err">{tx("This device cannot show 3D. Try Chrome or Edge.", "Ye device 3D nahi dikha sakta. Chrome ya Edge try karein.")}</p>}
        </div>
      )}

      {q && phase !== "ready" && phase !== "over" && (
        <div className="gm-card ms-prompt"><p className="ms-kind">{tx("The complaint", "Shikayat")}</p><p className="cr-complaint">{ur ? q.chain.complaint.ur : q.chain.complaint.en}</p></div>
      )}

      <div className="gm-stage ms-stage cr-stage" ref={stageBox}>
        <div ref={host} className="gm-stage-gl" />
        <div className="ms-dots">
          {phase !== "ready" && phase !== "over" && q && dotList.map(({ r, key }) => {
            const st = stepOf(r.id); const tested = found.filter((f) => f.region === r.id).length;
            return (
              <button key={key + r.id} type="button" ref={(el) => { if (el) dots.current.set(key, el); else dots.current.delete(key); }} className={`ms-dot cr-dot${sel === r.id ? " sel" : ""}${st >= 0 ? " chain" : ""}${tested ? " tested" : ""}`} style={st >= 0 ? ({ ["--d" as string]: `${st * 0.7}s` } as React.CSSProperties) : undefined} onClick={() => phase === "exam" && setSel(r.id)} aria-label={r.name} disabled={phase !== "exam"}>
                <i>{st >= 0 ? st + 1 : tested ? "✓" : ""}</i><span>{ur ? r.ur.split(" ")[0] : SHORT[r.id]}</span>
              </button>
            );
          })}
        </div>
        {(!ready || failed) && <div className="gm-stage-fb" aria-hidden="true">{failed ? "🔗" : `${pct}%`}</div>}
      </div>

      {phase === "exam" && q && (
        <div className="gm-card">
          {sel ? (
            <>
              <h3>{ur ? REGIONS.find((r) => r.id === sel)!.ur : regionName(sel)}</h3>
              <div className="gm-row">
                {(["rom", "load"] as TestKind[]).map((k) => { const d = found.some((f) => f.key === `${sel}.${k}`); return <button key={k} type="button" className="gm-btn alt" disabled={d || used >= BUDGET} onClick={() => test(sel, k)}>{d ? "✓ " : ""}{ur ? TEST_NAME[k].ur : TEST_NAME[k].en}</button>; })}
              </div>
            </>
          ) : <p className="gm-fine">{tx("Tap a region on the patient to test it.", "Test karne ke liye mareez ke kisi hisse par tap karein.")}</p>}
          <h3 style={{ marginTop: 12 }}>{tx("Findings", "Nataij")}</h3>
          {found.length === 0 ? <p className="gm-fine">{tx("Nothing yet.", "Abhi kuch nahi.")}</p> : <ul className="gm-finds">{found.map((f) => <li key={f.key} className={f.abnormal ? "bad" : "ok"}><b>{regionName(f.region)}</b> {f.text}</li>)}</ul>}
          <button type="button" className="gm-btn hot" style={{ marginTop: 12 }} disabled={used < 2} onClick={() => setPhase("decide")}>{used < 2 ? tx("Do at least 2 tests", "Kam az kam 2 tests karein") : tx("I know the root!", "Mujhe root pata hai!")}</button>
        </div>
      )}

      {phase === "decide" && q && (
        <div className="gm-card">
          <h3>{tx("1. Which region is the ROOT of the chain?", "1. Chain ka ROOT kaun sa hissa hai?")}</h3>
          <div className="cr-grid">{REGIONS.map((r) => <button key={r.id} type="button" className={rootPick === r.id ? "on" : ""} onClick={() => setRootPick(r.id)}>{ur ? r.ur : r.name}</button>)}</div>
          <h3 style={{ marginTop: 12 }}>{tx("2. How does the chain work?", "2. Chain kaise kaam karti hai?")}</h3>
          <div className="ms-opts">{q.mechOptions.map((m, n) => <button key={n} type="button" className={mechPick === n ? "on" : ""} onClick={() => setMechPick(n)}>{m}</button>)}</div>
          <div className="gm-row" style={{ marginTop: 12 }}>
            <button type="button" className="gm-btn hot" disabled={!rootPick || mechPick === null} onClick={submit}>{tx("Lock in", "Jawab dein")}</button>
            <button type="button" className="gm-btn alt" onClick={() => setPhase("exam")}>{tx("Test more", "Aur test karein")}</button>
          </div>
        </div>
      )}

      {phase === "result" && q && done.length > 0 && (() => { const d = done[done.length - 1]; return (
        <div className="gm-card cr-res">
          <p className={d.rootOk ? "gm-ok" : "gm-err"}><b>{d.rootOk ? "✔ " : "✘ "}{tx(`The root was: ${regionName(q.chain.root)}`, `Root ye tha: ${regionName(q.chain.root)}`)}</b> · +{d.points}</p>
          {!d.mechOk && <p className="gm-fine">{tx("Mechanism: ", "Tareeqa: ")}{q.chain.mech}</p>}
          <h3>{tx("The chain reaction", "Chain reaction")}</h3>
          <ol className="gm-list">{q.chain.steps.map((s, k) => <li key={k}><b>{regionName(s.region)}:</b> {s.text}</li>)}</ol>
          <p>{q.chain.learn}</p>
          <button type="button" className="gm-btn hot" onClick={next}>{i + 1 >= cases.length ? tx("See my result", "Mera result dekhein") : tx("Next patient", "Agla mareez")}</button>
        </div>); })()}

      {phase === "over" && (
        <div className="gm-card ms-over">
          <h2>{tx("Case closed!", "Case band!")}</h2>
          <p><b style={{ fontSize: "1.8rem" }}>{score}</b> {tx("points", "points")} · {done.filter((d) => d.rootOk).length}/{CASES_PER_RUN} {tx("root causes found", "root cause mile")}</p>
          <div className="gm-row">
            <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
            <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
          </div>
          <ScoreSubmit game="chain-reaction" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
        </div>
      )}
      <GameBoard game="chain-reaction" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game. Kinetic-chain links are common associations, not proof that one joint alone causes a problem; real patients need a full assessment.", "Seekhne ka game. Kinetic-chain ke rishte aam taalluq hain, ye saboot nahi ke sirf aik joint masla karta hai; asal mareez ko mukammal assessment chahiye.")}</p>
    </div>
  );
}
