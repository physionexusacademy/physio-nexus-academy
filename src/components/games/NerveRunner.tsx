"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createNerveScene, type NerveScene } from "./three/nerveScene";
import { Heart, RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { MAX_GATES, START_LIVES, makeDeck, multiplier, pointsFor, speedFor, type Gate, type NerveData } from "@/lib/games/nerve-logic";

type Phase = "ready" | "play" | "over";
type Miss = { id: string; text: string; nerve: string };

export default function NerveRunner() {
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [data, setData] = useState<NerveData | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, lives: START_LIVES, combo: 0, gate: 0 });
  const [prompt, setPrompt] = useState<Gate | null>(null);
  const [fb, setFb] = useState<{ ok: boolean; line: string } | null>(null);
  const [misses, setMisses] = useState<Miss[]>([]);
  const [finalScore, setFinalScore] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [best, setBest] = useState(0);
  const [laneUi, setLaneUi] = useState(1);
  const G = useRef({ lane: 1, laneX: 1, p: 0, gate: null as Gate | null, n: 0, lives: START_LIVES, combo: 0, score: 0, events: [] as { lane: number; ok: boolean }[], shake: 0, t: 0, over: true, deck: null as ReturnType<typeof makeDeck> | null, misses: [] as Miss[], flash: 0, flashC: "#2dd4bf", wait: 0 });
  const dataRef = useRef<NerveData | null>(null);
  const langRef = useRef(ur); langRef.current = ur;
  const phaseRef = useRef<Phase>("ready"); phaseRef.current = phase;

  useEffect(() => { fetch("/games-data/nerves.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d: NerveData) => { setData(d); dataRef.current = d; }).catch(() => setFailed(true)); setBest(loadStore().best["nerve-runner"] ?? 0); }, []);
  const nerveName = useCallback((id: string) => dataRef.current?.nerves.find((n) => n.id === id)?.name ?? id, []);
  const nerveNameRef = useRef(nerveName); nerveNameRef.current = nerveName;

  const spawn = useCallback(() => {
    const g = G.current;
    if (!g.deck) return;
    g.gate = g.deck.next(g.n); g.p = 0; g.wait = 0;
    setPrompt(g.gate);
  }, []);

  const start = useCallback(() => {
    if (!dataRef.current) return;
    const g = G.current;
    setLaneUi(1); Object.assign(g, { lane: 1, laneX: 1, p: 0, n: 0, lives: START_LIVES, combo: 0, score: 0, events: [], shake: 0, t: 0, over: false, deck: makeDeck(dataRef.current, (Date.now() ^ (Math.random() * 1e9)) >>> 0), misses: [], flash: 0, wait: 0 });
    setHud({ score: 0, lives: START_LIVES, combo: 0, gate: 0 }); setMisses([]); setFb(null); setPhase("play");
    spawn();
  }, [spawn]);

  const finish = useCallback((won: boolean) => {
    const g = G.current;
    g.over = true;
    const bonus = won ? 1000 * g.lives : 0;
    g.score += bonus;
    setFinalScore(g.score); setMisses(g.misses.slice()); setHud((h) => ({ ...h, score: g.score })); setPhase("over");
    const s = loadStore(); setBest(Math.max(s.best["nerve-runner"] ?? 0, g.score));
  }, []);

  const resolve = useCallback(() => {
    const g = G.current; const gate = g.gate!;
    const ok = g.lane === gate.correct;
    const nerve = dataRef.current!.nerves.find((n) => n.id === gate.item.nerve)!;
    const t = langRef.current ? gate.item.text.ur : gate.item.text.en;
    const line = `${t} → ${nerve.name} (${nerve.root})`;
    if (ok) { g.score += pointsFor(g.combo); g.combo++; good(); g.events.push({ lane: g.lane, ok: true }); g.flash = 1; g.flashC = "#2dd4bf"; }
    else { g.lives--; g.combo = 0; bad(); g.shake = 1; g.events.push({ lane: g.lane, ok: false }); g.flash = 1; g.flashC = "#f87171"; g.misses.push({ id: gate.item.id, text: gate.item.text.en, nerve: `${nerve.name} (${nerve.root})` }); }
    g.n++;
    setHud({ score: g.score, lives: g.lives, combo: g.combo, gate: g.n });
    setFb({ ok, line });
    g.gate = null; g.wait = 0.55; // short pause so the player can read the answer
    if (g.lives <= 0) { setTimeout(() => finish(false), 650); g.wait = 99; }
    else if (g.n >= MAX_GATES) { setTimeout(() => finish(true), 650); g.wait = 99; }
  }, [bad, finish, good]);

  const move = useCallback((lane: number) => { const g = G.current; if (g.over) return; if (lane !== g.lane) beep(300 + lane * 80, 50, "triangle", 0.03); g.lane = Math.max(0, Math.min(2, lane)); setLaneUi(g.lane); }, [beep]);

  // keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (phase !== "play") return;
      const g = G.current;
      if (e.key === "ArrowLeft" || e.key === "a") { move(g.lane - 1); e.preventDefault(); }
      else if (e.key === "ArrowRight" || e.key === "d") { move(g.lane + 1); e.preventDefault(); }
      else if (e.key === "1" || e.key === "2" || e.key === "3") move(Number(e.key) - 1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [move, phase]);

  // update + render loop (the 3D scene is created lazily)
  const host = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<NerveScene | null>(null);
  const [gl, setGl] = useState<"loading" | "ok" | "none">("loading");
  useEffect(() => {
    const el = host.current; if (!el) return;
    let live = true, raf = 0;
    createNerveScene(el).then((sc) => { if (!live) { sc?.dispose(); return; } sceneRef.current = sc; setGl(sc ? "ok" : "none"); });
    let last = performance.now(), gateId = 0, lastGate: Gate | null = null;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = G.current;
      if (!g.over && phaseRef.current === "play") {
        g.t += dt;
        if (g.gate) { g.p += speedFor(g.n) * dt; if (g.p >= 0.9) resolve(); }
        else if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && !g.over) spawn(); }
      }
      g.laneX += (g.lane - g.laneX) * Math.min(1, dt * 14);
      if (g.gate !== lastGate) { lastGate = g.gate; gateId++; }
      for (const e of g.events.splice(0)) sceneRef.current?.burst(e.lane, e.ok);
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3);
      if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3);
      sceneRef.current?.render({ laneX: g.laneX, p: g.p, gateNames: g.gate ? g.gate.options.map((id) => nerveNameRef.current(id)) : null, gateId, t: g.t, speed: g.over ? 0.12 : speedFor(g.n), flash: g.flash, flashC: g.flashC === "#2dd4bf" ? 0x2dd4bf : 0xf43f5e, shake: g.shake, zone: Math.floor(g.n / 20) }, dt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { live = false; cancelAnimationFrame(raf); sceneRef.current?.dispose(); sceneRef.current = null; };
  }, [resolve, spawn]);

  // pointer: tap a lane or swipe
  const startX = useRef<number | null>(null);
  const down = (e: React.PointerEvent) => { startX.current = e.clientX; };
  const up = (e: React.PointerEvent) => {
    const g = G.current; if (g.over || startX.current === null) return;
    const dx = e.clientX - startX.current; startX.current = null;
    if (Math.abs(dx) > 40) { move(g.lane + (dx > 0 ? 1 : -1)); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    move(f < 0.36 ? 0 : f > 0.64 ? 2 : 1);
  };

  const promptText = prompt ? (ur ? prompt.item.text.ur : prompt.item.text.en) : "";
  const share = () => shareScore(`🧠 Nerve Runner on PNA: ${finalScore} points! Which nerve supplies which muscle? Can you beat me?`);
  if (failed) return <p className="gm-err">{tx("The game could not load. Please check your connection and try again.", "Game load nahi hui. Connection check karke dobara koshish karein.")}</p>;

  return (
    <div className="gm-wrap">
      <div className="gm-hud">
        <span className="gm-chip"><b>{hud.score}</b> {tx("points", "points")}</span>
        <span className={`gm-chip${hud.combo >= 3 ? " hot" : ""}`}>×{multiplier(hud.combo)} {tx("combo", "combo")}</span>
        <span className="gm-chip" aria-label={`${hud.lives} lives`}>{Array.from({ length: START_LIVES }).map((_, i) => <Heart key={i} aria-hidden="true" style={{ width: 16, height: 16, color: i < hud.lives ? "#f87171" : "#475569", fill: i < hud.lives ? "#f87171" : "none" }} />)}</span>
        <span className="gm-chip">{tx("Gate", "Gate")} {Math.min(hud.gate + (phase === "play" ? 1 : 0), MAX_GATES)}/{MAX_GATES}</span>
        <Toggle />
      </div>
      {phase === "play" && <p className="gm-prompt" aria-live="polite"><span>{prompt?.item.kind === "sign" ? tx("Which nerve is injured?", "Kaun si nerve zakhmi hai?") : tx("Which nerve supplies…", "Kaun si nerve supply karti hai…")}</span> <b>{promptText}</b></p>}
      <div className="gm-canvas-box" onPointerDown={down} onPointerUp={up}>
        <div ref={host} className="gm-nerve-gl" role="img" aria-label={tx("Nerve tunnel: choose the lane with the correct nerve", "Nerve tunnel: sahi nerve wali lane chunein")} />
        {gl === "none" && <p className="gm-err" style={{ position: "absolute", inset: "auto 12px 12px" }}>{tx("3D is not supported on this device, but you can still play with the lane buttons below.", "Is device par 3D nahi chalta, magar neeche ke lane buttons se khel sakte hain.")}</p>}
        {phase === "ready" && (
          <div className="gm-over"><div>
            <h2>{tx("Nerve Runner", "Nerve Runner")}</h2>
            <p>{tx("Run down the nerve. Each gate names a muscle or a clinical sign. Steer into the lane with the correct nerve. 3 lives, 60 gates. Keep a streak for up to ×5 points.", "Nerve ke andar daudein. Har gate par aik muscle ya clinical sign aata hai. Sahi nerve wali lane mein jayein. 3 lives, 60 gates. Streak se 5 guna tak points.")}</p>
            <p className="gm-fine">{tx("Keys: ← → or A D. Phone: tap a lane or swipe.", "Keys: ← → ya A D. Phone: lane par tap ya swipe.")}</p>
            <button type="button" className="gm-btn hot" disabled={!data} onClick={start}>{data ? tx("Start", "Shuru karein") : tx("Loading…", "Load ho raha hai…")}</button>
            {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
          </div></div>
        )}
        {phase === "over" && (
          <div className="gm-over"><div>
            <h2>{hud.lives > 0 ? tx("Run complete!", "Run mukammal!") : tx("Signal lost", "Signal gum")}</h2>
            <p><b style={{ fontSize: "1.6rem" }}>{finalScore}</b> {tx("points", "points")}</p>
            <div className="gm-row" style={{ justifyContent: "center" }}>
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
          </div></div>
        )}
      </div>
      {phase === "play" && fb && <p className={fb.ok ? "gm-ok" : "gm-err"} aria-live="assertive">{fb.ok ? "✔ " : "✘ "}{fb.line}</p>}
      <div className="gm-pad" role="group" aria-label={tx("Choose the nerve (lane 1, 2 or 3)", "Nerve chunein (lane 1, 2 ya 3)")}>
        {[0, 1, 2].map((i) => <button key={i} type="button" onClick={() => move(i)} disabled={phase !== "play"} aria-pressed={laneUi === i}><small>{i + 1}</small>{prompt && phase === "play" ? nerveName(prompt.options[i]) : "—"}</button>)}
      </div>
      {phase === "over" && (
        <>
          <div className="gm-card"><ScoreSubmit game="nerve-runner" score={finalScore} onPosted={() => setBoardKey((k) => k + 1)} /></div>
          <div className="gm-card gm-learn">
            <h3>{misses.length ? tx("Review these (you missed them)", "Inhein dobara dekhein (ghalat hue)") : tx("No mistakes. Perfect run!", "Koi ghalti nahi. Perfect run!")}</h3>
            {misses.length > 0 && <table><tbody>{misses.map((m, i) => <tr key={i} className="miss"><td>{m.text}</td><td>{m.nerve}</td></tr>)}</tbody></table>}
          </div>
        </>
      )}
      <GameBoard game="nerve-runner" refreshKey={boardKey} />
      <p className="gm-disc">{tx("Learning game, not a diagnostic tool. Nerve supply and root values are standard textbook teaching values; real patients vary and some muscles have dual supply (those are left out on purpose).", "Seekhne ka khel hai, tashkhees ka tool nahi. Nerve supply aur root values standard kitaabi teaching values hain; asal mareezon mein farq hota hai aur kuch muscles ki dohri supply hoti hai (wo jaan boojh kar shamil nahi).")}</p>
    </div>
  );
}
