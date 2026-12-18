"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, RotateCcw, Share2, Lightbulb } from "lucide-react";
import type { ExamRoom } from "@/lib/virtual-patient/engine";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { openRoom } from "./three/openRoom";
import { LANDMARKS, MUSCLES, lmName, type Angle, type Demo, type Q } from "@/lib/games/muscle-data";
import { HINT_COST, LIVES, QUESTIONS_PER_RUN, SECONDS_PER_QUESTION, makeRun, snapScore } from "@/lib/games/muscle-logic";

type Side = "left" | "right";
type Done = { name: string; ok: boolean; note: string; points: number };
const FROM: Record<Angle, [number, number, number]> = { f: [0, 0.12, 1], b: [0, 0.12, -1], r: [-1, 0.12, 0.05], l: [1, 0.12, 0.05] };
const ANGLE_NAME: Record<Angle, [string, string]> = { f: ["Front", "Samne"], b: ["Back", "Peeche"], r: ["Right side", "Seedha taraf"], l: ["Left side", "Ulta taraf"] };
const DEMO_JOINTS = ["hip", "knee", "ankle", "shoulder", "elbow", "wrist"] as const;

export default function MuscleSnap() {
  const { tx } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const host = useRef<HTMLDivElement | null>(null);
  const stageBox = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<ExamRoom | null>(null);
  const dots = useRef<Map<string, HTMLElement>>(new Map());
  const [pct, setPct] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<"ready" | "play" | "result" | "over">("ready");
  const [qs, setQs] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [secs, setSecs] = useState(SECONDS_PER_QUESTION);
  const [angle, setAngle] = useState<Angle>("f");
  const [whole, setWhole] = useState(false);
  const [hint, setHint] = useState(false);
  const [picked, setPicked] = useState<string | number | null>(null);
  const [last, setLast] = useState<{ ok: boolean; note: string; points: number } | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [boardKey, setBoardKey] = useState(0);
  const [pop, setPop] = useState<{ n: number; text: string; ok: boolean } | null>(null);
  const q = qs[i];
  useEffect(() => { setBest(loadStore().best["muscle-snap"] ?? 0); }, []);

  // 3D room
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
          try {
            const p = exam.landmarkWorld(id, side as Side | "mid");
            const s = exam.project(p);
            node.style.display = s.visible ? "" : "none";
            node.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
          } catch { node.style.display = "none"; }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      setReady(true);
    })();
    return () => { stop = true; cancelAnimationFrame(raf); roomRef.current?.dispose(); roomRef.current = null; };
  }, []);

  const frame = useCallback((a: Angle, region: "upper" | "lower" | "all") => {
    const exam = roomRef.current; if (!exam) return;
    const base = exam.landmarkWorld("umbilicus", "mid");
    const focus = region === "upper" ? exam.landmarkWorld("sternal-angle", "mid") : region === "lower" ? exam.landmarkWorld("patella", "left").lerp(exam.landmarkWorld("patella", "right"), 0.5).setY(0.55) : base.clone().setY(base.y + 0.1);
    exam.frameCamera(true, focus, region === "all" ? 3.3 : 1.9, exam.camera.position.clone().set(FROM[a][0], FROM[a][1], FROM[a][2]));
  }, []);
  const region = q?.type === "tap" ? LANDMARKS.find((l) => l.id === q.lm)!.region : "all";
  useEffect(() => { if (ready && phase !== "ready") frame(angle, q?.type === "tap" && !whole ? region : "all"); }, [ready, angle, whole, q, region, phase, frame]);

  // timer
  const t0 = useRef(0);
  useEffect(() => {
    if (phase !== "play" || !q) return;
    t0.current = performance.now(); setSecs(SECONDS_PER_QUESTION);
    const id = setInterval(() => {
      const left = SECONDS_PER_QUESTION - (performance.now() - t0.current) / 1000;
      if (left <= 0) { clearInterval(id); setSecs(0); finish(false, null, 0); } else setSecs(left);
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, i]);

  const demo = useCallback(async (d: Demo | undefined, side: Side) => {
    const exam = roomRef.current; if (!exam || !d) return;
    const mk = (src: NonNullable<Demo["joints"]>) => { const o: Record<string, unknown> = {}; for (const j of DEMO_JOINTS) if (src[j]) o[`${j}.${side}`] = src[j]; return o; };
    const extra = (p: Record<string, unknown>) => { if (d.trunk) p.trunk = d.trunk; if (d.neck) p.neck = d.neck; return p; };
    if (d.from) { await exam.setPose(extra(mk(d.from)) as never, { animate: false }); }
    await exam.setPose(extra(mk(d.joints ?? {})) as never, { animate: true, duration: 900 });
  }, []);
  const resetPose = () => { roomRef.current?.setPose({} as never, { animate: false, replace: true }); };

  const finish = (ok: boolean, answer: string | number | null, secondsLeft: number) => {
    if (!q) return;
    setPicked(answer);
    const pts = ok ? snapScore(secondsLeft, combo) : 0;
    const note = q.type === "tap" || q.type === "quiz" ? q.note : (MUSCLES.find((m) => m.id === q.muscle)?.action ?? "");
    setLast({ ok, note, points: pts });
    setDone((d) => [...d, { name: q.name, ok, note, points: pts }]);
    if (ok) { good(); setScore((s) => s + pts); setCombo((c) => c + 1); setPop({ n: Date.now(), text: `+${pts}`, ok: true }); }
    else { bad(); setCombo(0); setLives((l) => l - 1); setPop({ n: Date.now(), text: "✘", ok: false }); }
    if (q.type === "action") void demo(q.demo, q.side);
    setPhase("result");
  };
  const tapDot = (id: string, side: string) => {
    if (phase !== "play" || q?.type !== "tap") return;
    const ok = id === q.lm && side === q.side;
    finish(ok, `${id}|${side}`, secs);
  };
  const pickOption = (n: number) => { if (phase !== "play" || (q?.type !== "action" && q?.type !== "quiz")) return; finish(n === q.answer, n, secs); };
  const toTop = () => { try { stageBox.current?.parentElement?.scrollIntoView({ block: "start" }); } catch { /* ignore */ } };
  const start = () => { toTop(); setQs(makeRun((Date.now() ^ (Math.random() * 1e9)) >>> 0)); setI(0); setScore(0); setLives(LIVES); setCombo(0); setDone([]); setLast(null); setPicked(null); setHint(false); setAngle("f"); setWhole(false); resetPose(); setPhase("play"); };
  const next = () => {
    resetPose();
    if (lives <= 0 || i + 1 >= qs.length) { setPhase("over"); setBest((b) => Math.max(b, score)); return; }
    toTop(); setI(i + 1); setLast(null); setPicked(null); setHint(false); setPhase("play");
    const n = qs[i + 1]; setAngle(n.type === "tap" ? (LANDMARKS.find((l) => l.id === n.lm)!.views[0]) : "f");
  };
  const useHint = () => { if (hint || phase !== "play") return; setHint(true); setScore((s) => Math.max(0, s - HINT_COST)); beep(440, 80); };
  useEffect(() => { if (phase === "play" && q?.type === "tap") setAngle(LANDMARKS.find((l) => l.id === q.lm)!.views[0]); }, [i, phase === "play"]); // eslint-disable-line react-hooks/exhaustive-deps
  // after a wrong tap, turn to an angle that shows the right landmark
  useEffect(() => { if (phase === "result" && q?.type === "tap") { const v = LANDMARKS.find((l) => l.id === q.lm)!.views; if (!v.includes(angle)) setAngle(v[0]); } }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => LANDMARKS.filter((l) => l.views.includes(angle) && (q?.type !== "tap" || whole || phase === "result" || l.region === region)), [angle, q, whole, phase, region]);
  const dotList = useMemo(() => (q?.type === "tap" && phase !== "ready" && phase !== "over" ? visible.flatMap((l) => (l.pair ? (["left", "right"] as const).map((s) => ({ l, s: s as Side | "mid" })) : [{ l, s: "mid" as const }])) : []), [visible, q, phase]);
  const hit = (id: string, side: string) => (q?.type === "tap" && phase === "result" ? (id === q.lm && side === q.side ? "right" : picked === `${id}|${side}` ? "wrong" : "") : "");
  const correct = done.filter((d) => d.ok).length;
  const mult = 1 + Math.min(4, combo) * 0.25;
  const share = () => shareScore(`💪 Muscle Snap on PNA: ${score} points, ${correct}/${QUESTIONS_PER_RUN} right. Can you beat me?`);

  return (
    <div className="gm-wrap ms">
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className="gm-chip ms-lives" aria-label={`${lives} lives`}>{Array.from({ length: LIVES }, (_, k) => <Heart key={k} className={k < lives ? "on" : ""} aria-hidden="true" />)}</span>
        {combo > 1 && <span className="gm-chip hot ms-combo">🔥 {tx("Combo", "Combo")} x{mult.toFixed(2).replace(/0$/, "")}</span>}
        <span className="gm-chip">{Math.min(i + 1, QUESTIONS_PER_RUN)}/{QUESTIONS_PER_RUN}</span>
        <Toggle />
      </div>

      {phase === "ready" && (
        <div className="gm-card ms-intro">
          <h2>💪 Muscle Snap</h2>
          <ol className="gm-list">
            <li>{tx("A muscle flashes up. Tap where it starts (origin) or ends (insertion) on the 3D patient, or pick its main action.", "Aik muscle samne aata hai. 3D mareez par tap karein ke wo kahan se shuru (origin) ya kahan khatam (insertion) hota hai, ya uska main action chunein.")}</li>
            <li>{tx("Some rounds ask which nerve supplies a muscle, and in Injury detective you read a patient's signs and name the injured nerve.", "Kuch rounds mein poochha jata hai ke muscle ko kaun si nerve deti hai, aur Injury detective mein mareez ki alamat parh kar zakhmi nerve batani hoti hai.")}</li>
            <li>{tx(`You have ${SECONDS_PER_QUESTION} seconds. Faster answers and combos score more. Three lives.`, `Aap ke paas ${SECONDS_PER_QUESTION} second hain. Tez jawab aur combo se zyada points. Teen lives.`)}</li>
            <li>{tx("Left and right matter. Turn the patient with the angle buttons. A hint shows the landmark names but costs points.", "Left aur right ka farq zaroori hai. Angle buttons se mareez ko ghumayein. Hint landmark ke naam dikhata hai magar points kaatta hai.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" onClick={start} disabled={!ready}>{ready ? tx("Snap! Start", "Shuru karein") : `${tx("Loading patient", "Mareez load ho raha hai")} ${pct}%`}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
          {failed && <p className="gm-err">{tx("This device cannot show 3D. Try Chrome or Edge.", "Ye device 3D nahi dikha sakta. Chrome ya Edge try karein.")}</p>}
        </div>
      )}

      {phase !== "ready" && phase !== "over" && q && (
        <div className="gm-card ms-prompt">
          <div className="ms-timer" role="progressbar" aria-valuemin={0} aria-valuemax={SECONDS_PER_QUESTION} aria-valuenow={Math.ceil(secs)}><i style={{ width: `${(phase === "play" ? secs / SECONDS_PER_QUESTION : 0) * 100}%` }} className={secs < 4 && phase === "play" ? "low" : ""} /></div>
          <p className="ms-kind">{q.type === "tap" ? tx(`Tap the ${q.kind.toUpperCase()}`, `${q.kind === "origin" ? "ORIGIN" : "INSERTION"} par tap karein`) : q.type === "quiz" ? (q.kind === "nerve" ? tx("Which nerve supplies this muscle?", "Is muscle ko kaun si nerve deti hai?") : tx("Which nerve is injured?", "Kaun si nerve zakhmi hai?")) : tx("What is the main ACTION?", "Main ACTION kya hai?")}</p>
          <h2 className="ms-name">{q.name}{q.type === "tap" && q.side !== "mid" ? ` — ${q.side === "left" ? tx("LEFT side", "ULTI (left) taraf") : tx("RIGHT side", "SEEDHI (right) taraf")}` : q.type === "action" ? ` — ${q.side === "left" ? tx("left", "left") : tx("right", "right")}` : ""}</h2>
        </div>
      )}

      {q?.type === "quiz" && q.prompt && <div className="gm-card ms-case"><p>{q.prompt}</p></div>}
      {phase === "play" && (q?.type === "action" || q?.type === "quiz") && (
        <div className="ms-opts">
          {q.options.map((o, n) => <button key={n} type="button" onClick={() => pickOption(n)}>{o}</button>)}
        </div>
      )}

      <div className="gm-stage ms-stage tall" ref={stageBox}>
        <div ref={host} className="gm-stage-gl" />
        <div className="ms-dots">
          {dotList.map(({ l, s }) => {
            const key = `${l.id}|${s}`; const h = hit(l.id, s);
            return (
              <button key={key} type="button" className={`ms-dot${h ? " " + h : ""}`} ref={(el) => { if (el) dots.current.set(key, el); else dots.current.delete(key); }} onClick={() => tapDot(l.id, s)} aria-label={`${s === "mid" ? "" : s + " "}${l.name}`} disabled={phase !== "play"}>
                <i />{(hint || h) && <span>{s === "mid" ? "" : s === "left" ? "L " : "R "}{l.name.split(" (")[0]}</span>}
              </button>
            );
          })}
        </div>
        {(!ready || failed) && <div className="gm-stage-fb" aria-hidden="true">{failed ? "💪" : `${pct}%`}</div>}
        {pop && <span key={pop.n} className={`ms-pop ${pop.ok ? "ok" : "no"}`}>{pop.text}</span>}
        {(phase === "play" || phase === "result") && q && (
          <div className="ms-angles" role="group" aria-label={tx("Turn the patient", "Mareez ko ghumayein")}>
            {(["f", "b", "r", "l"] as Angle[]).map((a) => <button key={a} type="button" className={angle === a ? "on" : ""} onClick={() => setAngle(a)}>{tx(ANGLE_NAME[a][0], ANGLE_NAME[a][1])}</button>)}
            {q.type === "tap" && <button type="button" className={whole ? "on" : ""} onClick={() => setWhole((w) => !w)}>{tx("Whole body", "Poora jism")}</button>}
            {q.type === "tap" && phase === "play" && <button type="button" className="hint" onClick={useHint} disabled={hint}><Lightbulb aria-hidden="true" /> {tx(`Hint −${HINT_COST}`, `Hint −${HINT_COST}`)}</button>}
          </div>
        )}
        {phase === "result" && last && q && (
          <div className={`ms-fb ${last.ok ? "ok" : "no"}`}>
            <p><b>{last.ok ? tx(`Snap! +${last.points}`, `Snap! +${last.points}`) : (secs <= 0 ? tx("Too slow!", "Der ho gayi!") : tx("Not quite.", "Theek nahi."))}</b> {q.type === "tap" ? `${lmName(q.lm)}. ${last.note}` : last.note}</p>
            <button type="button" className="gm-btn hot" onClick={next}>{lives <= 0 || i + 1 >= qs.length ? tx("See my result", "Mera result dekhein") : tx("Next muscle", "Agla muscle")}</button>
          </div>
        )}
      </div>

      {phase === "over" && (
        <>
          <div className="gm-card ms-over">
            <h2>{lives <= 0 ? tx("Out of lives!", "Lives khatam!") : tx("Round complete!", "Round mukammal!")}</h2>
            <p><b style={{ fontSize: "1.8rem" }}>{score}</b> {tx("points", "points")} · {correct}/{done.length} {tx("right", "sahi")}</p>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="muscle-snap" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
          <div className="gm-card gm-learn">
            <h3>{tx("What you met", "Aap ne kya dekha")}</h3>
            <ul className="gm-finds">{done.map((d, k) => <li key={k} className={d.ok ? "ok" : "bad"}><b>{d.name}</b> {d.note}</li>)}</ul>
          </div>
        </>
      )}
      <GameBoard game="muscle-snap" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game. Origins and insertions are simplified to the bony landmark you can feel; many muscles attach over a wider area. Check an anatomy text for full detail.", "Seekhne ka game. Origin aur insertion us haddi ke landmark tak mehdood hain jo mehsoos hota hai; kai muscles zyada bade hissay par lagte hain. Poori tafseel ke liye anatomy ki kitab dekhein.")}</p>
    </div>
  );
}
