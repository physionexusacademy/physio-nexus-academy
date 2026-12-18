"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Heart, RotateCcw, Share2, Flame } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { LIVES, RANKS, ROUNDS, SECONDS, TQ_PROMPTS, makeRound, rankFor, testScore, type SpecialTest, type TQ } from "@/lib/games/stest-logic";

const LETTERS = ["A", "B", "C", "D"];
const KIND_LABEL: Record<TQ["kind"], [string, string]> = { goal: ["Clinical question", "Clinical sawal"], sign: ["Positive sign", "Positive nishani"], meaning: ["Interpretation", "Matlab"], steps: ["Technique", "Tareeqa"] };
type Done = { test: string; ok: boolean; points: number };

export default function SpecialTestMaster() {
  const { tx } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [tests, setTests] = useState<SpecialTest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<"ready" | "play" | "result" | "over">("ready");
  const [qs, setQs] = useState<TQ[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [streak, setStreak] = useState(0);
  const [secs, setSecs] = useState(SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [gain, setGain] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [best, setBest] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [rankUp, setRankUp] = useState<string | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const fbRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (phase === "result") { try { fbRef.current?.scrollIntoView({ block: "center" }); } catch { /* ignore */ } } }, [phase]);
  const q = qs[i];
  useEffect(() => { setBest(loadStore().best["special-test"] ?? 0); }, []);
  useEffect(() => { fetch("/msk-tests-data/tests.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => setTests(j)).catch(() => setFailed(true)); }, []);

  const t0 = useRef(0);
  useEffect(() => {
    if (phase !== "play") return;
    t0.current = performance.now(); setSecs(SECONDS);
    const id = setInterval(() => { const left = SECONDS - (performance.now() - t0.current) / 1000; if (left <= 0) { clearInterval(id); setSecs(0); answer(-1, 0); } else setSecs(left); }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, i]);

  const answer = (n: number, left: number) => {
    if (!q) return;
    const ok = n === q.answer; const pts = ok ? testScore(left, streak) : 0;
    setPicked(n); setGain(pts);
    if (ok) { good(); const prev = rankFor(score).en; const next = rankFor(score + pts); setScore((s) => s + pts); setStreak((s) => s + 1); if (next.en !== prev) { setRankUp(`${next.emoji} ${next.en}`); beep(990, 220); } }
    else { bad(); setStreak(0); setLives((l) => l - 1); }
    setDone((d) => [...d, { test: q.test, ok, points: pts }]);
    setPhase("result");
  };
  const scrollTop = () => { try { top.current?.scrollIntoView({ block: "start" }); } catch { /* ignore */ } };
  const start = () => { if (!tests) return; scrollTop(); setQs(makeRound(tests, (Date.now() ^ (Math.random() * 1e9)) >>> 0)); setI(0); setScore(0); setLives(LIVES); setStreak(0); setDone([]); setPicked(null); setRankUp(null); setPhase("play"); };
  const next = () => { setRankUp(null); if (lives <= 0 || i + 1 >= qs.length) { setPhase("over"); setBest((b) => Math.max(b, score)); return; } scrollTop(); setI(i + 1); setPicked(null); setPhase("play"); };
  const rank = rankFor(score);
  const nextRank = RANKS.find((r) => r.at > score);
  const progress = nextRank ? (score - rank.at) / (nextRank.at - rank.at) : 1;
  const correct = done.filter((d) => d.ok).length;
  const mult = 1 + Math.min(4, streak) * 0.25;
  const share = () => shareScore(`🏆 Special Test Master on PNA: ${score} points, rank ${rank.en}. Can you beat me?`);
  const timerPct = useMemo(() => (phase === "play" ? (secs / SECONDS) * 100 : 0), [phase, secs]);

  return (
    <div className="gm-wrap st" ref={top}>
      <div className="gm-hud">
        <span className="gm-chip"><b>{score}</b> {tx("points", "points")}</span>
        <span className="gm-chip ms-lives">{Array.from({ length: LIVES }, (_, k) => <Heart key={k} className={k < lives ? "on" : ""} aria-hidden="true" />)}</span>
        {streak > 1 && <span className="gm-chip hot ms-combo"><Flame aria-hidden="true" style={{ width: 16, height: 16 }} /> x{mult.toFixed(2).replace(/0$/, "")}</span>}
        <span className="gm-chip">{Math.min(i + 1, ROUNDS)}/{ROUNDS}</span>
        <Toggle />
      </div>

      {phase !== "ready" && (
        <div className="st-rank" aria-label={`Rank ${rank.en}`}>
          <span className="st-badge">{rank.emoji}</span>
          <div><b>{tx(rank.en, rank.ur)}</b>{nextRank && <small> → {nextRank.emoji} {nextRank.en} ({nextRank.at})</small>}<div className="st-bar"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div></div>
        </div>
      )}
      {rankUp && <div className="st-rankup" role="status">🎉 {tx("Rank up!", "Rank barh gaya!")} {rankUp}</div>}

      {phase === "ready" && (
        <div className="gm-card ms-intro">
          <h2>🏆 Special Test Master</h2>
          <ol className="gm-list">
            <li>{tx("You are in the examination room. Each round gives you a clinical clue: a question, a positive sign, an interpretation or a technique.", "Aap examination room me hain. Har round me aik clinical clue milta hai: sawal, positive nishani, matlab ya tareeqa.")}</li>
            <li>{tx(`Name the special test in ${SECONDS} seconds. Fast answers and streaks score more. Three lives.`, `${SECONDS} second me special test ka naam batayein. Tez jawab aur streak par zyada points. Teen lives.`)}</li>
            <li>{tx("Climb from Student to Master. After every answer you learn the test, its positive sign and its limits.", "Student se Master tak pohanchein. Har jawab ke baad test, uski positive nishani aur hadood seekhein.")}</li>
          </ol>
          <button type="button" className="gm-btn hot" onClick={start} disabled={!tests}>{failed ? tx("Could not load", "Load nahi hua") : tests ? tx("Enter the exam room", "Exam room me jayein") : tx("Loading tests…", "Tests load ho rahe hain…")}</button>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}

      {(phase === "play" || phase === "result") && q && (
        <div className="st-case">
          <div className="ms-timer" role="progressbar" aria-valuemin={0} aria-valuemax={SECONDS} aria-valuenow={Math.ceil(secs)}><i style={{ width: `${timerPct}%` }} className={secs < 6 && phase === "play" ? "low" : ""} /></div>
          <p className="st-tag"><span>{q.region}</span> · {tx(KIND_LABEL[q.kind][0], KIND_LABEL[q.kind][1])}</p>
          <h2 className="st-prompt">{tx(TQ_PROMPTS[q.kind], TQ_PROMPTS[q.kind])}</h2>
          <blockquote className="st-clue">{q.prompt}</blockquote>
          <div className="st-opts">
            {q.options.map((o, n) => (
              <button key={n} type="button" disabled={phase !== "play"} className={phase === "result" ? (n === q.answer ? "right" : picked === n ? "wrong" : "dim") : ""} onClick={() => answer(n, secs)}><b>{LETTERS[n]}</b>{o}</button>
            ))}
          </div>
          {phase === "result" && (
            <div ref={fbRef} className={`ms-fb st-fb ${picked === q.answer ? "ok" : "no"}`}>
              <p><b>{picked === q.answer ? `✔ +${gain}` : picked === -1 || picked === null ? tx("✘ Too slow!", "✘ Der ho gayi!") : tx("✘ Not quite", "✘ Theek nahi")}</b> {q.learn}</p>
              <button type="button" className="gm-btn hot" onClick={next}>{lives <= 0 || i + 1 >= qs.length ? tx("See my result", "Mera result dekhein") : tx("Next patient", "Agla mareez")}</button>
            </div>
          )}
        </div>
      )}

      {phase === "over" && (
        <>
          <div className="gm-card ms-over">
            <h2>{rank.emoji} {tx(rank.en, rank.ur)}</h2>
            <p><b style={{ fontSize: "1.8rem" }}>{score}</b> {tx("points", "points")} · {correct}/{done.length} {tx("right", "sahi")}</p>
            <div className="gm-row">
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
            <ScoreSubmit game="special-test" score={score} onPosted={() => setBoardKey((k) => k + 1)} />
          </div>
          <div className="gm-card gm-learn">
            <h3>{tx("Tests you met", "Jo tests aap ne dekhe")}</h3>
            <ul className="gm-finds">{done.map((d, k) => <li key={k} className={d.ok ? "ok" : "bad"}><b>{d.test}</b> {d.ok ? `+${d.points}` : "✘"}</li>)}</ul>
          </div>
        </>
      )}
      <GameBoard game="special-test" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game from PNA's special-test library. A single test never makes a diagnosis; combine it with history, movement and other findings.", "PNA ki special-test library se seekhne ka game. Akeli aik test se diagnosis nahi hoti; history, harkat aur dusre nataij ke saath milayein.")}</p>
    </div>
  );
}
