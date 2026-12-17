"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { MAX_GATES, START_LIVES, makeDeck, multiplier, pointsFor, speedFor, type Gate, type NerveData } from "@/lib/games/nerve-logic";

const W = 800, H = 520, VX = W / 2, VY = H * 0.36;
type Spark = { x: number; y: number; vx: number; vy: number; life: number; c: string };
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
  const cv = useRef<HTMLCanvasElement | null>(null);
  const G = useRef({ lane: 1, laneX: 1, p: 0, gate: null as Gate | null, n: 0, lives: START_LIVES, combo: 0, score: 0, sparks: [] as Spark[], shake: 0, t: 0, over: true, deck: null as ReturnType<typeof makeDeck> | null, misses: [] as Miss[], flash: 0, flashC: "#2dd4bf", wait: 0 });
  const dataRef = useRef<NerveData | null>(null);
  const langRef = useRef(ur); langRef.current = ur;

  useEffect(() => { fetch("/games-data/nerves.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d: NerveData) => { setData(d); dataRef.current = d; }).catch(() => setFailed(true)); setBest(loadStore().best["nerve-runner"] ?? 0); }, []);
  const nerveName = useCallback((id: string) => dataRef.current?.nerves.find((n) => n.id === id)?.name ?? id, []);

  const spawn = useCallback(() => {
    const g = G.current;
    if (!g.deck) return;
    g.gate = g.deck.next(g.n); g.p = 0; g.wait = 0;
    setPrompt(g.gate);
  }, []);

  const start = useCallback(() => {
    if (!dataRef.current) return;
    const g = G.current;
    setLaneUi(1); Object.assign(g, { lane: 1, laneX: 1, p: 0, n: 0, lives: START_LIVES, combo: 0, score: 0, sparks: [], shake: 0, t: 0, over: false, deck: makeDeck(dataRef.current, (Date.now() ^ (Math.random() * 1e9)) >>> 0), misses: [], flash: 0, wait: 0 });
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

  const burst = (x: number, y: number, c: string, n = 22) => { const g = G.current; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 5; g.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1, c }); } };

  const resolve = useCallback(() => {
    const g = G.current; const gate = g.gate!;
    const ok = g.lane === gate.correct;
    const nerve = dataRef.current!.nerves.find((n) => n.id === gate.item.nerve)!;
    const t = langRef.current ? gate.item.text.ur : gate.item.text.en;
    const line = `${t} → ${nerve.name} (${nerve.root})`;
    const lx = VX + (g.lane - 1) * W * 0.28;
    if (ok) { g.score += pointsFor(g.combo); g.combo++; good(); burst(lx, H * 0.78, "#2dd4bf"); g.flash = 1; g.flashC = "#2dd4bf"; }
    else { g.lives--; g.combo = 0; bad(); g.shake = 1; burst(lx, H * 0.78, "#f87171", 30); g.flash = 1; g.flashC = "#f87171"; g.misses.push({ id: gate.item.id, text: gate.item.text.en, nerve: `${nerve.name} (${nerve.root})` }); }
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

  // render + update loop
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    let raf = 0, last = performance.now();
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const sc = (p: number) => 0.3 + 0.7 * p * p; // perspective scale
    const gy = (s: number) => VY + (H * 0.96 - VY) * s;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = G.current;
      if (!g.over && phase === "play") {
        g.t += dt;
        if (g.gate) {
          g.p += speedFor(g.n) * dt;
          if (g.p >= 0.9) resolve();
        } else if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && !g.over) spawn(); }
      }
      g.laneX += (g.lane - g.laneX) * Math.min(1, dt * 14);
      // draw
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      const sh = reduce ? 0 : g.shake * 8;
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3);
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#050914"); bg.addColorStop(1, "#0d1b33");
      ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);
      // tunnel rings (a nerve sheath)
      for (let k = 0; k < 9; k++) {
        const p = ((k / 9) + (reduce ? 0 : g.t * 0.35)) % 1;
        const s = sc(p);
        const hw = W * 0.5 * s, top = VY + (H * 0.06 - VY) * s * 0.0 + (1 - s) * 0, bottom = gy(s);
        const topY = VY - (VY - H * 0.04) * s;
        ctx.strokeStyle = `rgba(45,212,191,${0.08 + 0.35 * s})`; ctx.lineWidth = 1 + 2 * s;
        ctx.strokeRect(VX - hw, topY, hw * 2, bottom - topY); void top;
      }
      // lane dividers
      ctx.strokeStyle = "rgba(148,163,184,.25)"; ctx.lineWidth = 2;
      for (const off of [-0.14, 0.14]) { ctx.beginPath(); ctx.moveTo(VX + off * W * 0.2, VY); ctx.lineTo(VX + off * W * 1.9, H); ctx.stroke(); }
      // gate
      if (g.gate) {
        const s = sc(g.p), y = gy(s);
        const pw = W * 0.255 * s, ph = H * 0.42 * s;
        g.gate.options.forEach((id, i) => {
          const x = VX + (i - 1) * W * 0.28 * s;
          ctx.fillStyle = `rgba(27,42,70,${0.55 + 0.4 * s})`; ctx.strokeStyle = "#5eead4"; ctx.lineWidth = 2 + 2 * s;
          ctx.beginPath(); ctx.roundRect(x - pw / 2, y - ph, pw, ph, 10 * s + 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#f1f5f9"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = `900 ${Math.round(30 + 60 * s)}px system-ui,sans-serif`;
          ctx.fillText(String(i + 1), x, y - ph / 2);
        });
      }
      // player signal
      const px = VX + (g.laneX - 1) * W * 0.28 * 0.92, py = H * 0.9;
      const glow = ctx.createRadialGradient(px, py, 2, px, py, 34); glow.addColorStop(0, "rgba(251,191,36,1)"); glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, 34, 0, 6.3); ctx.fill();
      ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(px, py, 11, 0, 6.3); ctx.fill();
      // sparks
      for (const sp of g.sparks) { sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.15; sp.life -= dt * 1.6; }
      g.sparks = g.sparks.filter((s) => s.life > 0);
      for (const sp of g.sparks) { ctx.globalAlpha = Math.max(0, sp.life); ctx.fillStyle = sp.c; ctx.fillRect(sp.x, sp.y, 4, 4); }
      ctx.globalAlpha = 1;
      if (g.flash > 0) { ctx.fillStyle = g.flashC; ctx.globalAlpha = g.flash * 0.18; ctx.fillRect(-20, -20, W + 40, H + 40); ctx.globalAlpha = 1; g.flash = Math.max(0, g.flash - dt * 3); }
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, resolve, spawn, nerveName]);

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
        <canvas ref={cv} width={W} height={H} role="img" aria-label={tx("Nerve tunnel: choose the lane with the correct nerve", "Nerve tunnel: sahi nerve wali lane chunein")} />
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
