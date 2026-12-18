"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createGateScene, type GateTheme, type NerveScene } from "./three/gateScene";
import { Heart, RotateCcw, Share2 } from "lucide-react";
import { GameBoard, ScoreSubmit, loadStore, shareScore, useBeep, useTx } from "./GameKit";
import { GATES_PER_RUN, GATE_LIVES, gateMultiplier, gatePoints, gateSpeed, makeGateDeck, type Bi, type GateData, type GateQ } from "@/lib/games/gate-logic";
import type { GameId } from "@/lib/games/common";

type Cfg = {
  id: GameId; emoji: string; title: Bi; intro: Bi; fine: Bi; dataUrl: string; theme: GateTheme;
  stem: Bi; share: Bi; footer: Bi; pause: number; over: { win: Bi; lose: Bi }; padLabel: Bi;
};
type Phase = "ready" | "play" | "over";
type Miss = { id: string; text: string; right: string };

const CONFIGS: Record<"dermatome" | "fracture" | "redflag", Cfg> = {
  dermatome: {
    id: "dermatome-dash", emoji: "🧭", title: { en: "Dermatome Dash", ur: "Dermatome Dash" },
    intro: { en: "Race down the spine. Each gate gives a skin, muscle, reflex or clinical clue. Steer into the lane with the right spinal level. 3 lives, 40 gates, up to ×5 combo.", ur: "Reedh ke andar daudein. Har gate par jild, muscle, reflex ya clinical clue aata hai. Sahi spinal level wali lane mein jayein. 3 lives, 40 gates, ×5 tak combo." },
    fine: { en: "Keys: ← → or A D (or 1 2 3). Phone: tap a lane or swipe.", ur: "Keys: ← → ya A D (ya 1 2 3). Phone: lane par tap ya swipe." },
    dataUrl: "/games-data/dermatome.json",
    theme: { bg: 0x07061a, zones: [0xa78bfa, 0x60a5fa, 0xf472b6, 0x34d399], seg: 8, wall: 0x120d33, floor: 0x1a1446, accent: 0xc4b5fd, spark: 0xe9d5ff, orb: 0xfef08a, halo: 0xf59e0b, p1: "rgba(124,58,237,.38)", p2: "rgba(30,27,75,.55)", num: "#fde68a", hue: 0.72, fibres: 8 },
    stem: { en: "Which spinal level?", ur: "Kaun sa spinal level?" },
    share: { en: "🧭 Dermatome Dash on PNA", ur: "🧭 Dermatome Dash" },
    footer: { en: "Learning game. Levels follow the ASIA key points and usual textbook roots; real dermatome maps overlap and vary between people.", ur: "Seekhne ki game. Levels ASIA key points aur aam textbook roots ke mutabiq hain; asli dermatome maps overlap karte hain aur logon mein farq hota hai." },
    pause: 1.0, over: { win: { en: "Spine cleared!", ur: "Reedh mukammal!" }, lose: { en: "Signal lost", ur: "Signal gum" } }, padLabel: { en: "Choose the level (lane 1, 2 or 3)", ur: "Level chunein (lane 1, 2 ya 3)" },
  },
  fracture: {
    id: "fracture-lane", emoji: "🦴", title: { en: "Fracture Fast-Lane", ur: "Fracture Fast-Lane" },
    intro: { en: "Speed through the bone corridor. Each gate describes an injury, a mechanism or an X-ray clue. Steer into the lane with the right fracture. 3 lives, 40 gates, up to ×5 combo.", ur: "Haddi ke corridor mein tez daudein. Har gate par chot, mechanism ya X-ray ka clue aata hai. Sahi fracture wali lane mein jayein. 3 lives, 40 gates, ×5 tak combo." },
    fine: { en: "Keys: ← → or A D (or 1 2 3). Phone: tap a lane or swipe.", ur: "Keys: ← → ya A D (ya 1 2 3). Phone: lane par tap ya swipe." },
    dataUrl: "/games-data/fractures.json",
    theme: { bg: 0x120a05, zones: [0xfbbf24, 0xfb923c, 0xf87171, 0xfde68a], seg: 6, wall: 0x2a1608, floor: 0x3a2210, accent: 0xfcd34d, spark: 0xfff7ed, orb: 0xffffff, halo: 0xfb923c, p1: "rgba(234,88,12,.38)", p2: "rgba(67,20,7,.6)", num: "#fed7aa", hue: 0.1, fibres: 6 },
    stem: { en: "Which fracture or injury?", ur: "Kaun sa fracture ya chot?" },
    share: { en: "🦴 Fracture Fast-Lane on PNA", ur: "🦴 Fracture Fast-Lane" },
    footer: { en: "Learning game. Names and typical mechanisms follow standard orthopaedic teaching; real injuries vary and always need imaging.", ur: "Seekhne ki game. Naam aur aam mechanisms orthopaedic teaching ke mutabiq hain; asli chotein mukhtalif hoti hain aur imaging zaroori hai." },
    pause: 1.0, over: { win: { en: "Corridor cleared!", ur: "Corridor mukammal!" }, lose: { en: "Run ended", ur: "Run khatam" } }, padLabel: { en: "Choose the fracture (lane 1, 2 or 3)", ur: "Fracture chunein (lane 1, 2 ya 3)" },
  },
  redflag: {
    id: "red-flag-rush", emoji: "🚨", title: { en: "Red Flag Rush", ur: "Red Flag Rush" },
    intro: { en: "Triage at speed. Each gate is a patient story. Steer into the lane: emergency today, doctor this week, or safe to treat here. Wrong calls cost a life. 3 lives, 40 gates.", ur: "Tez triage. Har gate par mareez ki kahani aati hai. Lane chunein: aaj emergency, is hafte doctor, ya yahan ilaaj mehfooz. Ghalat faisla ek life leta hai. 3 lives, 40 gates." },
    fine: { en: "Keys: ← → or A D (or 1 2 3). Phone: tap a lane or swipe.", ur: "Keys: ← → ya A D (ya 1 2 3). Phone: lane par tap ya swipe." },
    dataUrl: "/games-data/redflags.json",
    theme: { bg: 0x14050a, zones: [0xf43f5e, 0xfb7185, 0x2dd4bf, 0xfbbf24], seg: 48, wall: 0x2a0b14, floor: 0x3a1020, accent: 0xfda4af, spark: 0xffe4e6, orb: 0xffffff, halo: 0xf43f5e, p1: "rgba(225,29,72,.38)", p2: "rgba(76,5,25,.6)", num: "#fecdd3", hue: 0.97, fibres: 12 },
    stem: { en: "What should you do?", ur: "Aap kya karein?" },
    share: { en: "🚨 Red Flag Rush on PNA", ur: "🚨 Red Flag Rush" },
    footer: { en: "Learning game. Triage advice is simplified for learning and does not replace your local protocols or clinical judgement.", ur: "Seekhne ki game. Triage ki rehnumai seekhne ke liye aasaan ki gayi hai aur aap ke local protocols ya clinical judgement ka badal nahi." },
    pause: 2.2, over: { win: { en: "Shift complete!", ur: "Shift mukammal!" }, lose: { en: "Shift over", ur: "Shift khatam" } }, padLabel: { en: "Choose what to do (lane 1, 2 or 3)", ur: "Faisla chunein (lane 1, 2 ya 3)" },
  },
};

function GateRunner({ variant }: { variant: keyof typeof CONFIGS }) {
  const cfg = CONFIGS[variant];
  const { tx, ur } = useTx();
  const L = (b: Bi) => (ur ? b.ur : b.en);
  const { good, bad, beep, Toggle } = useBeep();
  const [data, setData] = useState<GateData | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, lives: GATE_LIVES, combo: 0, gate: 0 });
  const [prompt, setPrompt] = useState<GateQ | null>(null);
  const [fb, setFb] = useState<{ ok: boolean; text: Bi; right: Bi; why?: Bi } | null>(null);
  const [misses, setMisses] = useState<Miss[]>([]);
  const [finalScore, setFinalScore] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [best, setBest] = useState(0);
  const [laneUi, setLaneUi] = useState(1);
  const G = useRef({ lane: 1, laneX: 1, p: 0, gate: null as GateQ | null, n: 0, lives: GATE_LIVES, combo: 0, score: 0, events: [] as { lane: number; ok: boolean }[], shake: 0, t: 0, over: true, deck: null as ReturnType<typeof makeGateDeck> | null, wait: 0, flash: 0, flashC: "#2dd4bf", misses: [] as Miss[] });
  const dataRef = useRef<GateData | null>(null);
  const phaseRef = useRef<Phase>("ready"); phaseRef.current = phase;
  const nameOf = useCallback((id: string) => { const o = dataRef.current?.options.find((x) => x.id === id); return o ? (ur ? o.name.ur : o.name.en) : id; }, [ur]);
  const nameRef = useRef(nameOf); nameRef.current = nameOf;

  useEffect(() => { fetch(cfg.dataUrl).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: GateData) => { setData(d); dataRef.current = d; }).catch(() => setFailed(true)); setBest(loadStore().best[cfg.id] ?? 0); }, [cfg.dataUrl, cfg.id]);

  const spawn = useCallback(() => { const g = G.current; if (!g.deck) return; g.gate = g.deck.next(g.n); g.p = 0; g.wait = 0; setPrompt(g.gate); }, []);
  const start = useCallback(() => {
    if (!dataRef.current) return;
    Object.assign(G.current, { lane: 1, laneX: 1, p: 0, n: 0, lives: GATE_LIVES, combo: 0, score: 0, events: [], shake: 0, t: 0, over: false, deck: makeGateDeck(dataRef.current, (Date.now() ^ (Math.random() * 1e9)) >>> 0), misses: [], flash: 0, wait: 0, gate: null });
    setLaneUi(1); setHud({ score: 0, lives: GATE_LIVES, combo: 0, gate: 0 }); setMisses([]); setFb(null); setPhase("play"); spawn();
  }, [spawn]);
  const finish = useCallback((won: boolean) => {
    const g = G.current; g.over = true; g.score += won ? 1000 * g.lives : 0;
    setFinalScore(g.score); setMisses(g.misses.slice()); setHud((h) => ({ ...h, score: g.score })); setPhase("over");
    setBest(Math.max(loadStore().best[cfg.id] ?? 0, g.score));
  }, [cfg.id]);
  const resolve = useCallback(() => {
    const g = G.current; const q = g.gate!; const ok = g.lane === q.correct;
    const right = dataRef.current!.options.find((o) => o.id === q.item.answer)!;
    if (ok) { g.score += gatePoints(g.combo); g.combo++; good(); g.events.push({ lane: g.lane, ok: true }); g.flash = 1; g.flashC = "#2dd4bf"; }
    else { g.lives--; g.combo = 0; bad(); g.shake = 1; g.events.push({ lane: g.lane, ok: false }); g.flash = 1; g.flashC = "#f87171"; g.misses.push({ id: q.item.id, text: q.item.text.en, right: right.name.en }); }
    g.n++;
    setHud({ score: g.score, lives: g.lives, combo: g.combo, gate: g.n });
    setFb({ ok, text: q.item.text, right: right.name, why: q.item.why });
    g.gate = null; g.wait = cfg.pause; // pause so the answer can be read
    if (g.lives <= 0) { setTimeout(() => finish(false), 900); g.wait = 99; }
    else if (g.n >= GATES_PER_RUN) { setTimeout(() => finish(true), 900); g.wait = 99; }
  }, [bad, cfg.pause, finish, good]);
  const move = useCallback((lane: number) => { const g = G.current; if (g.over) return; if (lane !== g.lane) beep(300 + lane * 80, 50, "triangle", 0.03); g.lane = Math.max(0, Math.min(2, lane)); setLaneUi(g.lane); }, [beep]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (phase !== "play") return; const g = G.current;
      if (e.key === "ArrowLeft" || e.key === "a") { move(g.lane - 1); e.preventDefault(); }
      else if (e.key === "ArrowRight" || e.key === "d") { move(g.lane + 1); e.preventDefault(); }
      else if (e.key === "1" || e.key === "2" || e.key === "3") move(Number(e.key) - 1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [move, phase]);

  const host = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<NerveScene | null>(null);
  const [gl, setGl] = useState<"loading" | "ok" | "none">("loading");
  useEffect(() => {
    const el = host.current; if (!el) return;
    let live = true, raf = 0;
    createGateScene(el, cfg.theme).then((sc) => { if (!live) { sc?.dispose(); return; } sceneRef.current = sc; setGl(sc ? "ok" : "none"); });
    let last = performance.now(), gateId = 0, lastGate: GateQ | null = null;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; const g = G.current;
      if (!g.over && phaseRef.current === "play") {
        g.t += dt;
        if (g.gate) { g.p += gateSpeed(g.n) * dt; if (g.p >= 0.9) resolve(); }
        else if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && !g.over) spawn(); }
      }
      g.laneX += (g.lane - g.laneX) * Math.min(1, dt * 14);
      if (g.gate !== lastGate) { lastGate = g.gate; gateId++; }
      for (const e of g.events.splice(0)) sceneRef.current?.burst(e.lane, e.ok);
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3);
      if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3);
      sceneRef.current?.render({ laneX: g.laneX, p: g.p, gateNames: g.gate ? g.gate.options.map((id) => nameRef.current(id)) : null, gateId, t: g.t, speed: g.over ? 0.12 : gateSpeed(g.n) * 1.5, flash: g.flash, flashC: g.flashC === "#2dd4bf" ? 0x2dd4bf : 0xf87171, shake: g.shake, zone: Math.floor(g.n / 10) }, dt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { live = false; cancelAnimationFrame(raf); sceneRef.current?.dispose(); sceneRef.current = null; };
  }, [cfg.theme, resolve, spawn]);

  const startX = useRef<number | null>(null);
  const down = (e: React.PointerEvent) => { startX.current = e.clientX; };
  const up = (e: React.PointerEvent) => {
    const g = G.current; if (g.over || startX.current === null) return;
    const dx = e.clientX - startX.current; startX.current = null;
    if (Math.abs(dx) > 40) { move(g.lane + (dx > 0 ? 1 : -1)); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); const f = (e.clientX - r.left) / r.width;
    move(f < 0.36 ? 0 : f > 0.64 ? 2 : 1);
  };
  const share = () => shareScore(`${L(cfg.share)}: ${finalScore} points! Can you beat me?`);
  if (failed) return <p className="gm-err">{tx("The game could not load. Please check your connection and try again.", "Game load nahi hui. Connection check karke dobara koshish karein.")}</p>;

  return (
    <div className="gm-wrap">
      <div className="gm-hud">
        <span className="gm-chip"><b>{hud.score}</b> {tx("points", "points")}</span>
        <span className={`gm-chip${hud.combo >= 3 ? " hot" : ""}`}>×{gateMultiplier(hud.combo)} {tx("combo", "combo")}</span>
        <span className="gm-chip" aria-label={`${hud.lives} lives`}>{Array.from({ length: GATE_LIVES }).map((_, i) => <Heart key={i} aria-hidden="true" style={{ width: 16, height: 16, color: i < hud.lives ? "#f87171" : "#475569", fill: i < hud.lives ? "#f87171" : "none" }} />)}</span>
        <span className="gm-chip">{tx("Gate", "Gate")} {Math.min(hud.gate + (phase === "play" ? 1 : 0), GATES_PER_RUN)}/{GATES_PER_RUN}</span>
        <Toggle />
      </div>
      {phase === "play" && <p className="gm-prompt" aria-live="polite"><span>{L(cfg.stem)}</span><b>{prompt ? L(prompt.item.text) : ""}</b></p>}
      <div className="gm-canvas-box gm-gate-box" onPointerDown={down} onPointerUp={up}>
        <div ref={host} className="gm-nerve-gl" role="img" aria-label={L(cfg.title)} />
        {gl === "none" && <p className="gm-err" style={{ position: "absolute", inset: "auto 12px 12px" }}>{tx("3D is not supported on this device, but you can still play with the lane buttons below.", "Is device par 3D nahi chalta, magar neeche ke lane buttons se khel sakte hain.")}</p>}
        {phase === "ready" && (
          <div className="gm-over"><div>
            <h2>{cfg.emoji} {L(cfg.title)}</h2>
            <p>{L(cfg.intro)}</p>
            <p className="gm-fine">{L(cfg.fine)}</p>
            <button type="button" className="gm-btn hot" disabled={!data} onClick={start}>{data ? tx("Start", "Shuru karein") : tx("Loading…", "Load ho raha hai…")}</button>
            {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
          </div></div>
        )}
        {phase === "over" && (
          <div className="gm-over"><div>
            <h2>{hud.lives > 0 ? L(cfg.over.win) : L(cfg.over.lose)}</h2>
            <p><b style={{ fontSize: "1.6rem" }}>{finalScore}</b> {tx("points", "points")}</p>
            <div className="gm-row" style={{ justifyContent: "center" }}>
              <button type="button" className="gm-btn hot" onClick={start}><RotateCcw aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Play again", "Dobara khelein")}</button>
              <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
            </div>
          </div></div>
        )}
      </div>
      {phase === "play" && fb && <p className={fb.ok ? "gm-ok" : "gm-err"} aria-live="assertive">{fb.ok ? "✔ " : "✘ "}{L(fb.text)} → <b>{L(fb.right)}</b>{fb.why ? ` — ${L(fb.why)}` : ""}</p>}
      <div className="gm-pad" role="group" aria-label={L(cfg.padLabel)}>
        {[0, 1, 2].map((i) => <button key={i} type="button" onClick={() => move(i)} disabled={phase !== "play"} aria-pressed={laneUi === i}><small>{i + 1}</small>{prompt && phase === "play" ? nameOf(prompt.options[i]) : "—"}</button>)}
      </div>
      {phase === "over" && (
        <>
          <div className="gm-card"><ScoreSubmit game={cfg.id} score={finalScore} onPosted={() => setBoardKey((k) => k + 1)} /></div>
          <div className="gm-card gm-learn">
            <h3>{misses.length ? tx("Review these (you missed them)", "Inhein dobara dekhein (ghalat hue)") : tx("No mistakes. Perfect run!", "Koi ghalti nahi. Perfect run!")}</h3>
            {misses.length > 0 && <table><tbody>{misses.map((m, i) => <tr key={i} className="miss"><td>{m.text}</td><td>{m.right}</td></tr>)}</tbody></table>}
          </div>
        </>
      )}
      <GameBoard game={cfg.id} refreshKey={boardKey} />
      <p className="gm-disc">{L(cfg.footer)}</p>
    </div>
  );
}
export function DermatomeDash() { return <GateRunner variant="dermatome" />; }
export function FractureLane() { return <GateRunner variant="fracture" />; }
export function RedFlagRush() { return <GateRunner variant="redflag" />; }
