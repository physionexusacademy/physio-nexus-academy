"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Hand, Share2, ShieldAlert, SkipForward, Square } from "lucide-react";
import { OneEuroFilter } from "@/lib/formcheck/filter";
import { closeCamera, openCamera, type CameraProblem } from "@/lib/formcheck/browser/camera";
import type { PoseRuntime } from "@/lib/formcheck/browser/runtime";
import { CUES, GAMES, LEVELS, SWAY_MAX, SWAY_OK, atRest, evaluate, evaluateFace, evaluateHand, faceBase, handBase, maxScore, onTarget, repPlan, repScore, standBase, steadiness, syntheticFace, syntheticHand, syntheticPose, type Base, type FacePose, type HandPose, type LevelId, type MoveId, type Pose } from "@/lib/games/move-logic";
import type { HandRuntime, HeadRuntime } from "@/lib/games/move-runtime";
import { shareScore, useBeep, useTx } from "./GameKit";
import { isSessionId, setWarmStatus } from "@/lib/rehabverse/warmup";

type Phase = "intro" | "loading" | "calibrate" | "play" | "done";
type Rep = { target: number; reached: number; clean: boolean };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; c: string };
const BONES: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const BEST_KEY = "pna-move-best";
const bestOf = (id: string): number => { try { return Number(JSON.parse(window.localStorage.getItem(BEST_KEY) || "{}")[id] || 0); } catch { return 0; } };
const saveBest = (id: string, v: number) => { try { const o = JSON.parse(window.localStorage.getItem(BEST_KEY) || "{}"); o[id] = Math.max(o[id] || 0, v); window.localStorage.setItem(BEST_KEY, JSON.stringify(o)); } catch { /* optional */ } };

const PROBLEMS: Record<CameraProblem, [string, string]> = {
  denied: ["The camera is blocked. Allow it in your browser's site settings, then try again. Or use the practice mode below.", "Camera block hai. Browser ki site settings mein allow karein, phir dobara try karein. Ya neeche practice mode istemal karein."],
  policy: ["This page may not use the camera. Try the practice mode below.", "Is page ko camera ki ijazat nahi. Neeche practice mode try karein."],
  none: ["No camera was found on this device. Use the practice mode below.", "Is device par camera nahi mila. Neeche practice mode istemal karein."],
  busy: ["The camera is being used by another app. Close it and try again.", "Camera kisi aur app mein chal raha hai. Use band karke dobara try karein."],
  insecure: ["The camera needs a secure (https) page.", "Camera ke liye secure (https) page chahiye."],
  unsupported: ["This browser cannot open the camera. Use the practice mode below.", "Ye browser camera nahi khol sakta. Neeche practice mode istemal karein."],
  in_app: ["Open this page in your phone's own browser (Chrome or Safari): app browsers often block the camera.", "Ye page phone ke apne browser (Chrome ya Safari) mein kholein: app browsers aksar camera band kar dete hain."],
  failed: ["The camera could not start. Try again or use the practice mode below.", "Camera shuru nahi hua. Dobara try karein ya neeche practice mode istemal karein."],
};

export function MoveGame({ id }: { id: MoveId }) {
  const def = GAMES[id];
  const { tx, ur } = useTx();
  const { good, bad, beep, Toggle } = useBeep();
  const [phase, setPhase] = useState<Phase>("intro");
  const [level, setLevel] = useState<LevelId>("gentle");
  const [side, setSide] = useState<"left" | "right">("right");
  const [practice, setPractice] = useState(false);
  const [problem, setProblem] = useState<CameraProblem | "model" | null>(null);
  const [hud, setHud] = useState({ rep: 0, score: 0, cue: "", value: 0, target: 0, hold: 0, say: "", rest: 0, calib: 0 });
  const [result, setResult] = useState<{ reps: Rep[]; score: number; secs: number; stopped: boolean } | null>(null);
  const [best, setBest] = useState(0);
  const [pv, setPv] = useState({ a: 0, b: 0 }); // practice sliders
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const rt = useRef<PoseRuntime | null>(null);
  const head = useRef<HeadRuntime | null>(null);
  const hand = useRef<HandRuntime | null>(null);
  const raf = useRef(0);
  const live = useRef({ phase: "intro" as Phase, level: "gentle" as LevelId, side: "right" as "left" | "right", practice: false, pv: { a: 0, b: 0 } });
  live.current = { phase, level, side, practice, pv };
  const R = useRef({
    base: null as Base | null, calib: [] as Base[], plan: [] as ReturnType<typeof repPlan>, idx: 0, st: "rest" as "rest" | "reach" | "return" | "break", holdT: 0, streak: 0, score: 0, reps: [] as Rep[], peak: 0, dirty: false,
    breakT: 0, t0: 0, last: 0, filt: new OneEuroFilter(1.2, 0.06), bal: 0, slowC: null as number | null, particles: [] as Particle[], flash: 0, hudAt: 0, lastCue: "", armLen: 0, wobble: 0, noPerson: 0,
  });
  const warmRef = useRef<string | null>(null);
  const [warm, setWarm] = useState<string | null>(null); // a RehabVerse day this game is the warm-up for (?warmup=<session id>)
  useEffect(() => { setBest(bestOf(id)); try { const w = new URLSearchParams(window.location.search).get("warmup"); const ok = isSessionId(w) ? w : null; warmRef.current = ok; setWarm(ok); } catch { /* optional */ } }, [id]);

  const stop = useCallback(() => { cancelAnimationFrame(raf.current); closeCamera(video.current, stream.current); stream.current = null; rt.current?.close(); rt.current = null; head.current?.close(); head.current = null; hand.current?.close(); hand.current = null; }, []);
  useEffect(() => stop, [stop]);

  const finish = useCallback((stopped: boolean) => {
    const r = R.current; cancelAnimationFrame(raf.current);
    const secs = Math.round((performance.now() - r.t0) / 1000);
    setResult({ reps: r.reps.slice(), score: r.score, secs, stopped }); saveBest(id, r.score); setBest(bestOf(id));
    if (warmRef.current && !live.current.practice) setWarmStatus(warmRef.current, stopped ? "pain" : "done");
    closeCamera(video.current, stream.current); stream.current = null; setPhase("done");
  }, [id]);

  const begin = useCallback(async (isPractice: boolean) => {
    setProblem(null); setPractice(isPractice); live.current.practice = isPractice;
    const r = R.current; Object.assign(r, { base: null, calib: [], plan: repPlan(id, live.current.level, live.current.side), idx: 0, st: "rest", holdT: 0, streak: 0, score: 0, reps: [], peak: 0, dirty: false, bal: 0, slowC: null, particles: [], noPerson: 0 }); r.filt.reset();
    if (isPractice) { r.base = def.source === "face" ? faceBase(syntheticFace()) : def.source === "hand" ? handBase(syntheticHand()) : standBase(syntheticPose()); setPv({ a: 0, b: 0 }); r.t0 = performance.now(); setPhase("play"); return; }
    setPhase("loading");
    try {
      const v = video.current!; const opened = await openCamera(v, "user");
      if (!opened.ok) { setProblem(opened.problem); setPhase("intro"); return; }
      stream.current = opened.camera.stream;
      if (def.source === "face") { const { HeadRuntime } = await import("@/lib/games/move-runtime"); head.current = await HeadRuntime.create(); }
      else if (def.source === "hand") { const { HandRuntime } = await import("@/lib/games/move-runtime"); hand.current = await HandRuntime.create(); }
      else { const { PoseRuntime } = await import("@/lib/formcheck/browser/runtime"); const touch = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); rt.current = await PoseRuntime.create({ model: touch ? "lite" : "full" }); }
      setPhase("calibrate"); loop();
    } catch { stop(); setProblem("model"); setPhase("intro"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, stop, def.source]);

  // ---------- the frame loop ----------
  const loop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const cv = canvas.current; if (!cv) return; const ctx = cv.getContext("2d"); if (!ctx) return;
    const r = R.current; let lastVideoT = -1; let lastPose: Pose | null = null; let lastFace: FacePose | null = null; let lastHand: HandPose | null = null;
    const tick = (now: number) => {
      raf.current = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - (r.last || now)) / 1000); r.last = now;
      const L = live.current; if (L.phase === "done" || L.phase === "intro") return;
      const plan0 = r.plan[r.idx]; let w = 360, h = 640;
      let pose: Pose | null = null; let face: FacePose | null = null; let handP: HandPose | null = null;
      if (L.practice) { w = 360; h = 640; if (def.source === "pose") pose = practicePose(id, L.pv, L.side, plan0?.dir ?? 1); else if (def.source === "face") face = syntheticFace({ yaw: L.pv.a }); else handP = syntheticHand(id === "piano-pinch" ? { pinch: Math.max(0, Math.round(L.pv.a)) } : { curl: L.pv.a / 100 }); }
      else if (video.current && video.current.readyState >= 2 && (rt.current || head.current || hand.current)) {
        const v = video.current; const sc = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight)); w = Math.round(v.videoWidth * sc); h = Math.round(v.videoHeight * sc);
        if (v.currentTime !== lastVideoT) {
          lastVideoT = v.currentTime;
          if (rt.current) { const out = rt.current.detect(v); lastPose = out.landmarks ? { lm: out.landmarks, w: v.videoWidth, h: v.videoHeight } : null; }
          if (head.current) lastFace = head.current.detect(v);
          if (hand.current) lastHand = hand.current.detect(v);
        }
        pose = lastPose; face = lastFace; handP = lastHand;
      }
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      drawBackground(ctx, w, h, L.practice ? null : video.current, def.accent, now);
      const sensed = def.source === "pose" ? !!pose : def.source === "face" ? !!face : !!handP;
      const calibBase = (): Base | null => (def.source === "face" ? faceBase(face) : def.source === "hand" ? (handP ? handBase(handP) : null) : pose ? standBase(pose) : null);
      const run = (): ReturnType<typeof evaluate> | null => {
        if (!r.base) return null;
        if (def.source === "face") return evaluateFace(face, r.base);
        if (def.source === "hand") return evaluateHand(id, handP, r.base);
        return pose ? evaluate(id, pose, r.base, { side: L.side, dir: plan0?.dir }) : null;
      };
      const ev = run();
      if (L.phase === "calibrate") {
        const b = calibBase(); const key = (x: Base) => (def.source === "hand" ? x.open ?? 1 : def.source === "face" ? x.shoulderW : x.leg);
        if (b && (r.calib.length === 0 || Math.abs(key(b) - key(r.calib[r.calib.length - 1])) / (key(b) || 1) < 0.06)) r.calib.push(b); else r.calib = [];
        const need = def.source === "pose" ? 20 : 14;
        if (r.calib.length >= need) { const m = r.calib; const avg = (k: keyof Base) => m.reduce((q, x) => q + ((x[k] as number) ?? 0), 0) / m.length; r.base = { leg: avg("leg"), shoulderW: avg("shoulderW"), hipY: avg("hipY"), hipX: avg("hipX"), tilt0: avg("tilt0"), lean0: avg("lean0"), thighR0: avg("thighR0"), thighL0: avg("thighL0"), legR0: avg("legR0"), legL0: avg("legL0"), open: avg("open"), yaw0: avg("yaw0") }; r.t0 = performance.now(); setPhase("play"); live.current.phase = "play"; beep(660, 100); }
        drawSensed(ctx, def.source, pose, face, handP, w, h, def.accent, true);
        drawCalibration(ctx, w, h, !!b, r.calib.length / need, def.source);
        if (now - r.hudAt > 90) { r.hudAt = now; setHud((q) => ({ ...q, calib: r.calib.length / need })); }
        return;
      }
      if (!ev || !ev.seen || ev.value === null) {
        drawSensed(ctx, def.source, pose, face, handP, w, h, def.accent, false);
        drawLost(ctx, w, h, def.source, sensed, ev?.cues[0]); if (now - r.hudAt > 120) { r.hudAt = now; setHud((q) => ({ ...q, cue: ev?.cues[0] ?? "lost" })); } return;
      }
      const raw = ev.value; const value = id === "piano-pinch" ? raw : r.filt.filter(raw, now);
      const plan = r.plan[r.idx]; if (!plan) return;
      const tol = def.tol; const hold = def.hold[L.level];
      let cue = ev.cues[0] ?? ""; let progress = 0;
      if (id === "tightrope") {
        const foot = r.idx % 2 === 0 ? "right" : "left"; const base = r.base!;
        const lift = value; const up = lift >= 8;
        const c = pose ? centre(pose) : 0; if (r.slowC === null || !up) r.slowC = c; else r.slowC += (c - r.slowC) * Math.min(1, dt / 1.2);
        const dev = pose ? (c - (r.slowC ?? c)) / (base.shoulderW || 1) : 0; r.wobble += (dev - r.wobble) * Math.min(1, dt * 12);
        const rightLift = pose ? liftedFoot(pose, base) : null;
        const correctFoot = rightLift === foot;
        if (r.st === "rest" || r.st === "return") { if (!up) { r.st = "reach"; r.holdT = 0; r.bal = 0; } else cue = "down"; }
        else if (r.st === "reach") {
          if (up && correctFoot && ev.ok) { const q = steadiness(r.wobble); if (Math.abs(r.wobble) <= SWAY_OK) r.holdT += dt * (0.5 + 0.5 * q); else cue = "wall"; }
          else if (up && !correctFoot) cue = "foot";
          if (r.holdT >= plan.value) completeRep(plan.value, plan.value, true);
        }
        progress = Math.min(1, r.holdT / plan.value);
      } else {
        const dir = plan.dir; const signed = id === "balloon-neck" || id === "surf-lean";
        if (r.st === "rest") { if (atRest(id, value)) { r.st = "reach"; r.holdT = 0; r.peak = 0; r.dirty = false; } else cue = cue || "back"; }
        else if (r.st === "reach") {
          const abs = signed ? value * dir : value; r.peak = Math.max(r.peak, abs);
          const on = onTarget(id, value, plan.value, dir, tol);
          if (on && ev.ok) r.holdT += dt; else { if (on && !ev.ok) r.dirty = true; r.holdT = Math.max(0, r.holdT - dt * 2); }
          if (id !== "piano-pinch" && !ev.ok && abs > plan.value * 0.5) r.dirty = true;
          if (id === "piano-pinch" && value > 0 && value !== plan.value) { cue = "wrongfinger"; }
          if (r.holdT >= hold) completeRep(id === "piano-pinch" ? 100 : abs, id === "piano-pinch" ? 100 : plan.value, !r.dirty);
          progress = Math.min(1, r.holdT / hold);
        } else if (r.st === "return") { if (atRest(id, value)) { r.st = "rest"; } else cue = "back"; }
      }
      if (r.st === "break") { r.breakT -= dt; if (r.breakT <= 0) { r.st = "rest"; } }
      drawGame(ctx, w, h, id, { pose, face, hand: handP }, r, plan, value, progress, L.side, def.accent, now, L.level, cue);
      drawSensed(ctx, def.source, pose, face, handP, w, h, def.accent, !ev.ok && false, ev.ok ? def.accent : "#fbbf24");
      stepParticles(ctx, r.particles, dt);
      if (now - r.hudAt > 100) { r.hudAt = now; setHud({ rep: r.idx, score: r.score, cue, value, target: plan.value, hold: progress, say: "", rest: Math.max(0, Math.ceil(r.breakT)), calib: 1 }); }
    };
    const completeRep = (reached: number, target: number, clean: boolean) => {
      const rr = R.current; rr.streak = clean ? rr.streak + 1 : 0; rr.score += repScore(1, clean, rr.streak); rr.reps.push({ target, reached, clean });
      if (id === "piano-pinch") beep([262, 294, 330, 349][(rr.plan[rr.idx]?.value ?? 1) - 1] ?? 262, 320, "sine", 0.09); else good();
      rr.flash = 1; const cv2 = canvas.current; if (cv2) for (let i = 0; i < 40; i++) rr.particles.push({ x: cv2.width / 2, y: cv2.height * 0.45, vx: (Math.random() - 0.5) * 380, vy: (Math.random() - 0.7) * 380, life: 1, c: i % 2 ? def.accent : "#ffffff" });
      rr.idx++; rr.holdT = 0; rr.st = "return";
      if (rr.idx >= rr.plan.length) { rr.score += 500 * (rr.reps.filter((x) => x.clean).length / rr.plan.length) | 0; setTimeout(() => finish(false), 700); }
      else if (rr.idx === Math.floor(rr.plan.length / 2)) { rr.st = "break"; rr.breakT = 8; }
    };
    raf.current = requestAnimationFrame(tick);
  }, [beep, def, finish, good, id]);

  useEffect(() => { if (phase === "play" && practice) loop(); }, [phase, practice, loop]);

  const stopPain = () => { bad(); finish(true); };
  const skip = () => { const r = R.current; r.reps.push({ target: r.plan[r.idx].value, reached: Math.max(0, r.peak), clean: false }); r.streak = 0; r.idx++; r.st = "return"; r.holdT = 0; if (r.idx >= r.plan.length) finish(false); };
  const share = () => result && shareScore(`${def.emoji} ${def.name.en} on PNA: ${result.score} points. A rehab exercise game you play with your body.`);
  const cueText = (k: string) => { const c = CUES[k]; if (c) return ur ? c.ur : c.en; const own: Record<string, [string, string]> = { back: ["Come back to the start", "Shuru ki position par wapas aayein"], down: ["Put your foot down first", "Pehle pair neeche rakhein"], foot: [`Lift your ${R.current.idx % 2 === 0 ? "right" : "left"} foot`, `Apna ${R.current.idx % 2 === 0 ? "daya" : "baya"} pair uthayein`], lost: ["Step into view: the camera cannot see you", "Camera ke samne aayein: aap nazar nahi aa rahe"], wrongfinger: ["Touch the lit finger with your thumb", "Angoothe se roshan ungli ko chhuein"] }; const t = own[k]; return t ? (ur ? t[1] : t[0]) : ""; };

  const total = R.current.plan.length || def.reps;
  const okReps = result ? result.reps.filter((x) => x.clean).length : 0;
  const ratio = result ? result.score / maxScore(id) : 0;

  return (
    <div className="gm-wrap mv-wrap" style={{ ["--mv" as string]: def.accent }}>
      <video ref={video} playsInline muted className="mv-hidden-video" aria-hidden="true" />
      {phase === "intro" && (
        <div className="mv-card">
          {warm ? <p className="gm-fine"><a href={`/rehabverse/me/day/${warm}`}>{tx("← Back to my day (skip the warm-up)", "← Apne din par wapas (warm-up chhodein)")}</a></p> : null}
          <div className="mv-safety"><ShieldAlert aria-hidden="true" /><p><b>{tx("Move gently.", "Aahista harkat karein.")}</b> {tx("Stop if pain gets worse, or you feel dizzy. This is exercise support, not a diagnosis or treatment. Follow your physiotherapist's advice.", "Dard barhe ya chakkar aaye to ruk jayein. Ye exercise mein madad hai, diagnosis ya ilaaj nahi. Apne physiotherapist ki hidayat par chalein.")}</p></div>
          <h2>{def.emoji} {ur ? def.goal.ur : def.goal.en}</h2>
          <p className="mv-set">{ur ? def.setup.ur : def.setup.en}</p>
          <p className="gm-fine">{tx("Works on", "Kis par kaam karta hai")}: <b>{ur ? def.muscles.ur : def.muscles.en}</b></p>
          <div className="mv-levels" role="radiogroup" aria-label={tx("Level", "Level")}>
            {LEVELS.map((l) => (<button key={l} type="button" role="radio" aria-checked={level === l} className={level === l ? "on" : ""} onClick={() => setLevel(l)}><b>{l === "gentle" ? tx("Gentle", "Narm") : l === "standard" ? tx("Standard", "Standard") : tx("Full range", "Poori range")}</b><small>{def.targets[l].join(def.unit + " · ")}{def.unit}</small></button>))}
          </div>
          {def.sides && <div className="mv-levels two" role="radiogroup" aria-label={tx("Which arm", "Kaun sa bazu")}>{(["right", "left"] as const).map((s) => (<button key={s} type="button" role="radio" aria-checked={side === s} className={side === s ? "on" : ""} onClick={() => setSide(s)}><b>{s === "right" ? tx("Right arm", "Seedha bazu") : tx("Left arm", "Ulta bazu")}</b></button>))}</div>}
          {problem && <p className="gm-err" role="alert">{problem === "model" ? tx("The motion engine could not load. Check your connection, or use the practice mode.", "Motion engine load nahi hua. Connection check karein ya practice mode istemal karein.") : PROBLEMS[problem][ur ? 1 : 0]}</p>}
          <div className="mv-actions">
            <button type="button" className="gm-btn hot" onClick={() => begin(false)}><Camera aria-hidden="true" style={{ width: 18, height: 18, verticalAlign: "-4px" }} /> {tx("Start with camera", "Camera ke saath shuru karein")}</button>
            <button type="button" className="gm-btn alt" onClick={() => begin(true)}><Hand aria-hidden="true" style={{ width: 18, height: 18, verticalAlign: "-4px" }} /> {tx("Practice without camera", "Bina camera practice")}</button>
          </div>
          <p className="gm-fine">{tx("Your camera video stays on your device. Nothing is recorded or uploaded.", "Aap ki camera video aap ke device par rehti hai. Kuch record ya upload nahi hota.")}</p>
          {best > 0 && <p className="gm-fine">{tx("Your best", "Aap ka best")}: <b>{best}</b></p>}
        </div>
      )}
      {phase !== "intro" && phase !== "done" && (
        <>
          <div className="mv-hud">
            <span className="mv-chip">{def.emoji} {ur ? def.name.ur : def.name.en}</span>
            <span className="mv-chip">{tx("Rep", "Rep")} <b>{Math.min(hud.rep + 1, total)}</b>/{total}</span>
            <span className="mv-chip"><b>{hud.score}</b> {tx("pts", "pts")}</span>
            <Toggle />
          </div>
          <div className="mv-pips" aria-hidden="true">{Array.from({ length: total }).map((_, i) => <i key={i} className={i < hud.rep ? "done" : i === hud.rep ? "now" : ""} />)}</div>
          <div className={`mv-stage${hud.cue && hud.cue !== "lost" ? " warn" : ""}`}>
            <canvas ref={canvas} aria-label={tx(`${def.name.en} game`, `${def.name.ur} game`)} />
            {phase === "loading" && <div className="mv-over"><p>{tx("Starting camera and motion engine…", "Camera aur motion engine shuru ho raha hai…")}</p></div>}
            {phase === "calibrate" && <div className="mv-over soft"><p>{def.source === "face" ? tx("Look straight at the camera, face lit, and sit still", "Seedha camera ko dekhein, chehra roshan, sakit baithein") : def.source === "hand" ? tx("Hold one hand open in front of the camera, fingers spread, and keep still", "Aik haath camera ke samne kholkar rakhein, ungliyan khuli, sakit rahein") : tx("Stand so your whole body is in view. Arms by your side. Stand still", "Aise khare hon ke poora jism nazar aaye. Bazu body ke saath. Sakit rahein")}</p></div>}
            {phase === "play" && hud.rest > 0 && <div className="mv-over"><p>{tx("Rest", "Aaram")} {hud.rest}s</p><button className="gm-btn alt" type="button" onClick={() => { R.current.breakT = 0; }}>{tx("Continue", "Jaari rakhein")}</button></div>}
          </div>
          {phase === "play" && <p className={`mv-cue${hud.cue && hud.cue !== "lost" ? " bad" : ""}`} aria-live="polite">{hud.cue ? cueText(hud.cue) : ur ? def.tagline.ur : def.tagline.en}</p>}
          {practice && phase === "play" && <PracticeControls id={id} pv={pv} setPv={setPv} ur={ur} />}
          <div className="mv-actions">
            <button type="button" className="gm-btn alt" onClick={skip} disabled={phase !== "play"}><SkipForward aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Skip this one", "Ye chhor dein")}</button>
            <button type="button" className="gm-btn mv-stop" onClick={stopPain}><Square aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Stop (pain or tired)", "Rukein (dard ya thakan)")}</button>
          </div>
        </>
      )}
      {phase === "done" && result && (
        <div className="mv-card mv-done">
          <h2>{result.stopped ? tx("Session stopped. Well done for listening to your body.", "Session ruk gaya. Apne jism ki sunne par shabash.") : ratio > 0.8 ? tx("Excellent session!", "Kamaal ka session!") : tx("Session complete!", "Session mukammal!")}</h2>
          <p className="mv-score">{result.score}<small> {tx("points", "points")}</small></p>
          <ul className="mv-stats">
            <li><b>{result.reps.length}</b>{tx("reps done", "reps mukammal")}</li>
            <li><b>{result.reps.length ? Math.round((okReps / result.reps.length) * 100) : 0}%</b>{tx("with good form", "sahi form ke saath")}</li>
            <li><b>{result.reps.length ? Math.round(Math.max(...result.reps.map((x) => x.reached))) : 0}{def.unit === "s" ? "s" : def.unit}</b>{tx("best reach", "sab se zyada")}</li>
            <li><b>{Math.floor(result.secs / 60)}:{String(result.secs % 60).padStart(2, "0")}</b>{tx("time", "waqt")}</li>
          </ul>
          <p className="gm-fine">{tx("Come back tomorrow, or when your physiotherapist advises. If any pain stays after exercise, tell them.", "Kal wapas aayein, ya jab physiotherapist kahe. Agar exercise ke baad dard rahe to unhein batayein.")}</p>
          <div className="mv-actions">
            {warm ? <a className="gm-btn hot" href={`/rehabverse/me/day/${warm}`}>{tx("Back to my day", "Apne din par wapas")}</a> : null}
            <button type="button" className={warm ? "gm-btn alt" : "gm-btn hot"} onClick={() => { setResult(null); setPhase("intro"); }}>{tx("Play again", "Dobara khelein")}</button>
            <button type="button" className="gm-btn alt" onClick={share}><Share2 aria-hidden="true" style={{ width: 16, height: 16, verticalAlign: "-3px" }} /> {tx("Share", "Share")}</button>
          </div>
        </div>
      )}
      <p className="gm-disc">{tx("Motion games for exercise practice. They do not diagnose or treat. Camera angles are estimates: use them as a guide, not a measurement.", "Exercise practice ke motion games. Ye diagnosis ya ilaaj nahi karte. Camera ke angles andaze hain: rehnumai samjhein, paimaish nahi.")}</p>
    </div>
  );
}

// ---------- helpers ----------
const centre = (p: Pose) => ((p.lm[23].x + p.lm[24].x + p.lm[11].x + p.lm[12].x) / 4) * p.w;
function liftedFoot(p: Pose, b: Base): "left" | "right" | null { const d = ((p.lm[27].y - p.lm[28].y) * p.h) / b.leg; return Math.abs(d) < 0.04 ? null : d > 0 ? "right" : "left"; }
function practicePose(id: MoveId, pv: { a: number; b: number }, side: "left" | "right", dir: 1 | -1): Pose {
  if (id === "star-catcher") return syntheticPose({ armRight: side === "right" ? pv.a : 0, armLeft: side === "left" ? pv.a : 0 });
  if (id === "surf-lean") return syntheticPose({ lean: pv.a });
  if (id === "beam-ducker") return syntheticPose({ squat: pv.a / 100 });
  if (id === "side-kick") return syntheticPose(dir === 1 ? { abdR: pv.a } : { abdL: pv.a });
  if (id === "march-parade") return syntheticPose(dir === 1 ? { marchR: pv.a } : { marchL: pv.a });
  return syntheticPose({ footRight: pv.a > 0 ? pv.a / 100 : 0, footLeft: pv.a < 0 ? -pv.a / 100 : 0, sway: pv.b * 3 });
}
function PracticeControls({ id, pv, setPv, ur }: { id: MoveId; pv: { a: number; b: number }; setPv: (v: { a: number; b: number }) => void; ur: boolean }) {
  const cfg: Record<MoveId, [number, number, string, string]> = { "star-catcher": [0, 180, "Arm angle", "Bazu ka angle"], "balloon-neck": [-80, 80, "Head turn", "Sar ka ghoomna"], "surf-lean": [-28, 28, "Side bend", "Side bend"], "beam-ducker": [0, 45, "Squat depth", "Squat gehrai"], tightrope: [-30, 30, "Lift foot (– left, + right)", "Pair uthana (– baya, + daya)"], "side-kick": [0, 45, "Leg out to the side", "Taang side par"], "march-parade": [0, 100, "Knee lift", "Ghutna uthana"], "piano-pinch": [0, 4, "Thumb touches finger (0 = none)", "Angoothe se ungli (0 = koi nahi)"], "fist-fireworks": [0, 100, "Hand closed (%)", "Haath band (%)"] };
  const [min, max, en, u] = cfg[id];
  return (
    <div className="mv-practice">
      <label>{ur ? u : en}: <b>{Math.round(pv.a)}</b><input type="range" min={min} max={max} step={1} value={pv.a} onChange={(e) => setPv({ ...pv, a: Number(e.target.value) })} /></label>
      {id === "tightrope" && <label>{ur ? "Hilna" : "Sway"}: <b>{Math.round(pv.b)}</b><input type="range" min={-30} max={30} step={1} value={pv.b} onChange={(e) => setPv({ ...pv, b: Number(e.target.value) })} /></label>}
    </div>
  );
}

// ---------- drawing ----------
function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number, v: HTMLVideoElement | null, accent: string, now: number) {
  ctx.save();
  if (v && v.readyState >= 2) { ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(v, 0, 0, w, h); ctx.restore(); ctx.save(); ctx.fillStyle = "rgba(5,8,20,.45)"; ctx.fillRect(0, 0, w, h); }
  else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0b1030"); g.addColorStop(1, "#16102e"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "rgba(167,139,250,.14)"; ctx.lineWidth = 1; for (let i = 0; i < 12; i++) { const y = h * (0.62 + 0.38 * (i / 12) ** 1.6); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); } for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * 14, h * 0.62); ctx.lineTo(w / 2 + i * 70, h); ctx.stroke(); } }
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(now / 500); ctx.lineWidth = 3; ctx.strokeRect(2, 2, w - 4, h - 4); ctx.restore();
}
const dx = (p: Pose, i: number, w: number) => (1 - p.lm[i].x) * w;
const dy = (p: Pose, i: number, h: number) => p.lm[i].y * h;
function drawSkeleton(ctx: CanvasRenderingContext2D, p: Pose, w: number, h: number, color: string, faint: boolean) {
  ctx.save(); ctx.lineCap = "round"; ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.strokeStyle = color; ctx.globalAlpha = faint ? 0.6 : 0.95; ctx.lineWidth = Math.max(3, w / 90);
  for (const [a, b] of BONES) { if ((p.lm[a].v < 0.4) || (p.lm[b].v < 0.4)) continue; ctx.beginPath(); ctx.moveTo(dx(p, a, w), dy(p, a, h)); ctx.lineTo(dx(p, b, w), dy(p, b, h)); ctx.stroke(); }
  ctx.fillStyle = "#fff"; for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { if (p.lm[i].v < 0.4) continue; ctx.beginPath(); ctx.arc(dx(p, i, w), dy(p, i, h), Math.max(3, w / 110), 0, 6.3); ctx.fill(); }
  if (p.lm[7].v > 0.4 && p.lm[8].v > 0.4) { const cx = (dx(p, 7, w) + dx(p, 8, w)) / 2, cy = (dy(p, 7, h) + dy(p, 8, h)) / 2, r = Math.abs(dx(p, 7, w) - dx(p, 8, w)) * 0.75; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.stroke(); }
  ctx.restore();
}

const HAND_CHAINS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [5, 9, 13, 17], [0, 17]];
function drawHand(ctx: CanvasRenderingContext2D, hd: HandPose, w: number, h: number, color: string) {
  const X = (i: number) => (1 - hd.lm[i].x) * w, Y = (i: number) => hd.lm[i].y * h;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, w / 90);
  for (const ch of HAND_CHAINS) { ctx.beginPath(); ch.forEach((i, k) => (k ? ctx.lineTo(X(i), Y(i)) : ctx.moveTo(X(i), Y(i)))); ctx.stroke(); }
  ctx.fillStyle = "#fff"; for (let i = 0; i < 21; i++) { ctx.beginPath(); ctx.arc(X(i), Y(i), Math.max(3, w / 120) * (i % 4 === 0 && i > 0 ? 1.6 : 1), 0, 6.3); ctx.fill(); } ctx.restore();
}
function drawFace(ctx: CanvasRenderingContext2D, f: FacePose, w: number, h: number, color: string) {
  const X = (i: number) => (1 - f.lm[i].x) * w, Y = (i: number) => f.lm[i].y * h;
  const cx = (X(234) + X(454)) / 2, cy = (Y(234) + Y(454)) / 2, rx = Math.abs(X(234) - X(454)) / 2, ry = rx * 1.3;
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 16; ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, w / 100); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(33), Y(33)); ctx.lineTo(X(263), Y(263)); ctx.stroke();
  ctx.fillStyle = "#fff"; for (const i of [1, 33, 263, 234, 454]) { ctx.beginPath(); ctx.arc(X(i), Y(i), Math.max(3, w / 110), 0, 6.3); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(X(1), Y(1)); ctx.stroke(); ctx.restore();
}
function drawSensed(ctx: CanvasRenderingContext2D, src: "pose" | "face" | "hand", pose: Pose | null, face: FacePose | null, hd: HandPose | null, w: number, h: number, accent: string, faint: boolean, color?: string) {
  if (src === "pose" && pose) drawSkeleton(ctx, pose, w, h, color ?? accent, faint); else if (src === "face" && face) drawFace(ctx, face, w, h, color ?? accent); else if (src === "hand" && hd) drawHand(ctx, hd, w, h, color ?? accent);
}
function drawCalibration(ctx: CanvasRenderingContext2D, w: number, h: number, ok: boolean, prog: number, src: "pose" | "face" | "hand") {
  ctx.save(); ctx.strokeStyle = ok ? "#2dd4bf" : "rgba(255,255,255,.6)"; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
  if (src === "face") { ctx.beginPath(); ctx.ellipse(w / 2, h * 0.42, w * 0.24, h * 0.2, 0, 0, 6.3); ctx.stroke(); }
  else if (src === "hand") { ctx.strokeRect(w * 0.2, h * 0.2, w * 0.6, h * 0.55); ctx.beginPath(); ctx.arc(w / 2, h * 0.62, w * 0.13, 0, 6.3); ctx.stroke(); }
  else { ctx.beginPath(); ctx.ellipse(w / 2, h * 0.16, w * 0.09, h * 0.06, 0, 0, 6.3); ctx.stroke(); ctx.strokeRect(w * 0.3, h * 0.24, w * 0.4, h * 0.46); ctx.beginPath(); ctx.moveTo(w * 0.34, h * 0.7); ctx.lineTo(w * 0.34, h * 0.95); ctx.moveTo(w * 0.66, h * 0.7); ctx.lineTo(w * 0.66, h * 0.95); ctx.stroke(); }
  ctx.setLineDash([]); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(w * 0.2, h * 0.97 - 8, w * 0.6, 8); ctx.fillStyle = "#2dd4bf"; ctx.fillRect(w * 0.2, h * 0.97 - 8, w * 0.6 * prog, 8); ctx.restore();
}
function drawLost(ctx: CanvasRenderingContext2D, w: number, h: number, src: "pose" | "face" | "hand", sensed: boolean, cue?: string) {
  ctx.save(); ctx.fillStyle = "rgba(251,191,36,.95)"; ctx.font = `800 ${Math.round(w / 18)}px system-ui,sans-serif`; ctx.textAlign = "center";
  ctx.fillText(cue === "handIn" ? "Keep your whole hand in view" : src === "face" ? "Show your face to the camera" : src === "hand" ? (sensed ? "Open your hand to start" : "Show one hand to the camera") : "Step back: show your whole body", w / 2, h * 0.5); ctx.restore();
}
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const a = rot + (i * Math.PI) / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, prog: number, color: string) { ctx.save(); ctx.lineWidth = Math.max(5, r / 5); ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.283 * prog); ctx.stroke(); ctx.restore(); }
function gauge(ctx: CanvasRenderingContext2D, w: number, h: number, value: number, target: number, tol: number, min: number, max: number, unit: string, accent: string, signed: boolean) {
  const x0 = w * 0.08, x1 = w * 0.92, y = h * 0.93; const m = (v: number) => x0 + ((v - min) / (max - min)) * (x1 - x0);
  ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.strokeStyle = "#2dd4bf"; ctx.shadowColor = "#2dd4bf"; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(m(Math.max(min, target - tol)), y); ctx.lineTo(m(Math.min(max, target + tol)), y); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(m(Math.max(min, Math.min(max, value))), y, 12, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 15)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${signed ? Math.round(value) : Math.max(0, Math.round(value))}${unit}`, w / 2, y - 22); ctx.restore();
}
type Sensed = { pose: Pose | null; face: FacePose | null; hand: HandPose | null };
function drawGame(ctx: CanvasRenderingContext2D, w: number, h: number, id: MoveId, sensed: Sensed, r: { st: string; holdT: number; wobble: number; flash: number; idx: number; base: Base | null }, plan: { value: number; dir: 1 | -1 }, value: number, prog: number, side: "left" | "right", accent: string, now: number, level: LevelId, cue: string) {
  void level; const p = sensed.pose; const active = r.st === "reach"; const pulse = 1 + 0.08 * Math.sin(now / 160);
  const glowy = (c: string) => { ctx.shadowColor = c; ctx.shadowBlur = 22; };
  ctx.save();
  if (id === "star-catcher" && p) {
    const out = side === "right" ? 1 : -1; const sh = side === "right" ? 12 : 11, wr = side === "right" ? 16 : 15, el = side === "right" ? 14 : 13;
    const S = { x: dx(p, sh, w), y: dy(p, sh, h) }; const armLen = Math.hypot(dx(p, el, w) - S.x, dy(p, el, h) - S.y) + Math.hypot(dx(p, wr, w) - dx(p, el, w), dy(p, wr, h) - dy(p, el, h));
    const room = (out > 0 ? w - S.x : S.x) * 0.88; const R = Math.max(Math.min(Math.max(armLen * 0.95, w * 0.28), room), w * 0.12);
    ctx.setLineDash([6, 10]); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.beginPath(); for (let a = 0; a <= 180; a += 6) { const rad = (a * Math.PI) / 180; const x = S.x + out * Math.sin(rad) * R, y = S.y + Math.cos(rad) * R; a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
    const t = (plan.value * Math.PI) / 180; const tx2 = S.x + out * Math.sin(t) * R, ty2 = S.y + Math.cos(t) * R;
    glowy(accent); ctx.fillStyle = accent; star(ctx, tx2, ty2, (w / 14) * pulse, now / 900); ctx.fill(); ctx.shadowBlur = 0;
    ring(ctx, tx2, ty2, w / 9, prog, "#2dd4bf");
    ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 22)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}°`, tx2, ty2 - w / 8);
    const hand = { x: dx(p, wr, w), y: dy(p, wr, h) }; glowy("#fff"); ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(hand.x, hand.y, w / 40, 0, 6.3); ctx.stroke(); ctx.shadowBlur = 0;
    gauge(ctx, w, h, value, plan.value, 9, 0, 180, "°", accent, false);
  } else if (id === "balloon-neck" && sensed.face) {
    const f = sensed.face; const head = { x: (1 - (f.lm[234].x + f.lm[454].x) / 2) * w, y: ((f.lm[234].y + f.lm[454].y) / 2) * h }; const personLeft = plan.dir === 1; const sgn = personLeft ? -1 : 1;
    const off = w * (0.2 + (plan.value / 90) * 0.22); const bx = Math.max(w * 0.14, Math.min(w * 0.86, head.x + sgn * off)), by = head.y - h * 0.1 + Math.sin(now / 500) * 6;
    glowy(accent); ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(bx, by, w / 11, w / 9, 0, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, by + w / 9); ctx.quadraticCurveTo(bx + 8, by + w / 6, bx, by + w / 4); ctx.stroke();
    ring(ctx, bx, by, w / 8, prog, "#2dd4bf"); ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 22)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}°`, bx, by + 6);
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `700 ${Math.round(w / 26)}px system-ui,sans-serif`; ctx.fillText(personLeft ? "← turn to your left" : "turn to your right →", bx, by + w / 5);
    gauge(ctx, w, h, value * plan.dir, plan.value, 7, 0, 90, "°", accent, true);
  } else if (id === "surf-lean" && p) {
    const hipC = { x: (dx(p, 23, w) + dx(p, 24, w)) / 2, y: (dy(p, 23, h) + dy(p, 24, h)) / 2 }; const shC = { x: (dx(p, 11, w) + dx(p, 12, w)) / 2, y: (dy(p, 11, h) + dy(p, 12, h)) / 2 };
    const sgn = plan.dir === 1 ? -1 : 1; const torso = Math.hypot(shC.x - hipC.x, shC.y - hipC.y); const ang = (plan.value * Math.PI) / 180;
    const cx = hipC.x + sgn * Math.sin(ang) * torso, cy = hipC.y - Math.cos(ang) * torso;
    ctx.fillStyle = "rgba(45,212,191,.35)"; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * 0.88 + Math.sin(x / 34 + now / 380) * 9); ctx.lineTo(w, h); ctx.fill();
    glowy("#fbbf24"); ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(cx, cy, (w / 15) * pulse, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0; ring(ctx, cx, cy, w / 10, prog, "#2dd4bf");
    ctx.fillStyle = "#7c2d12"; ctx.font = `900 ${Math.round(w / 18)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}°`, cx, cy + w / 50);
    gauge(ctx, w, h, value * plan.dir, plan.value, 3, -4, 30, "°", accent, true);
  } else if (id === "beam-ducker" && p && r.base) {
    const y = r.base.hipY / p.h * h + (plan.value / 100) * (r.base.leg / p.h) * h; const hip = { x: (dx(p, 23, w) + dx(p, 24, w)) / 2, y: dy(p, 23, h) };
    const g = ctx.createLinearGradient(0, y - 12, 0, y + 12); g.addColorStop(0, "rgba(167,139,250,0)"); g.addColorStop(0.5, active ? "#c4b5fd" : "#a78bfa"); g.addColorStop(1, "rgba(167,139,250,0)");
    glowy(accent); ctx.fillStyle = g; ctx.fillRect(0, y - 14, w, 28); ctx.shadowBlur = 0; ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 24)}px system-ui,sans-serif`; ctx.textAlign = "right"; ctx.fillText(`${plan.value}%`, w - 12, y - 18);
    ring(ctx, hip.x, hip.y, w / 12, prog, "#2dd4bf"); glowy("#fff"); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hip.x, hip.y, w / 60, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0;
    gauge(ctx, w, h, value, plan.value, 3, 0, 45, "%", accent, false);
  } else if (id === "side-kick" && p && r.base) {
    const rightLeg = plan.dir === 1; const hipI = rightLeg ? 24 : 23, anI = rightLeg ? 28 : 27; const out = rightLeg ? 1 : -1;
    const hip = { x: dx(p, hipI, w), y: dy(p, hipI, h) }; const legPx = (r.base.leg / p.h) * h * 1.05; const t = (plan.value * Math.PI) / 180;
    const bx = hip.x + out * Math.sin(t) * legPx, by = hip.y + Math.cos(t) * legPx;
    ctx.setLineDash([6, 10]); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.beginPath(); for (let a = 0; a <= 50; a += 3) { const rad = (a * Math.PI) / 180; const x = hip.x + out * Math.sin(rad) * legPx, y = hip.y + Math.cos(rad) * legPx; a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
    glowy(accent); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx, by, (w / 16) * pulse, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = "#111"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, (w / 16) * pulse, 0, 6.3); ctx.stroke(); ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(bx, by, w / 44, 0, 6.3); ctx.fill();
    ring(ctx, bx, by, w / 10, prog, "#2dd4bf"); ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 22)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}°`, bx, by - w / 9);
    ctx.font = `700 ${Math.round(w / 26)}px system-ui,sans-serif`; ctx.fillText(rightLeg ? "right leg →" : "← left leg", w / 2, h * 0.08);
    const ft = { x: dx(p, anI, w), y: dy(p, anI, h) }; glowy("#fff"); ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ft.x, ft.y, w / 40, 0, 6.3); ctx.stroke(); ctx.shadowBlur = 0;
    gauge(ctx, w, h, value, plan.value, 3.5, 0, 45, "°", accent, false);
  } else if (id === "march-parade" && p && r.base) {
    const rightLeg = plan.dir === 1; const hipI = rightLeg ? 24 : 23, knI = rightLeg ? 26 : 25;
    const hip = { x: dx(p, hipI, w), y: dy(p, hipI, h) }; const thigh = ((rightLeg ? r.base.thighR0 : r.base.thighL0) ?? 0) / p.h * h; const t = (plan.value * Math.PI) / 180;
    const ty = hip.y + Math.cos(t) * thigh; const kn = { x: dx(p, knI, w), y: dy(p, knI, h) };
    const beat = 1 + (active ? 0.06 * Math.sin(now / 120) : 0);
    glowy(accent); ctx.fillStyle = "rgba(251,146,60,.35)"; ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(hip.x, ty, (w / 8) * beat, (w / 26) * beat, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ring(ctx, hip.x, ty - w / 14, w / 12, prog, "#2dd4bf"); ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 22)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}°`, hip.x, ty + w / 12);
    ctx.font = `700 ${Math.round(w / 26)}px system-ui,sans-serif`; ctx.fillText(rightLeg ? "right knee up →" : "← left knee up", w / 2, h * 0.08);
    glowy("#fff"); ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(kn.x, kn.y, w / 40, 0, 6.3); ctx.stroke(); ctx.shadowBlur = 0;
    gauge(ctx, w, h, value, plan.value, 6, 0, 100, "°", accent, false);
  } else if (id === "piano-pinch" && sensed.hand) {
    const hd = sensed.hand; const X = (i: number) => (1 - hd.lm[i].x) * w, Y = (i: number) => hd.lm[i].y * h; const tips = [8, 12, 16, 20]; const tgt = tips[plan.value - 1];
    const notes = ["C", "D", "E", "F"]; const names = ["Index", "Middle", "Ring", "Little"];
    glowy(accent); ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(X(tgt), Y(tgt), (w / 16) * pulse, 0, 6.3); ctx.stroke(); ctx.shadowBlur = 0;
    ring(ctx, X(4), Y(4), w / 22, prog, "#2dd4bf");
    const kw = (w * 0.9) / 4, kx0 = w * 0.05, ky = h * 0.78, kh = h * 0.16;
    tips.forEach((_, i) => { const lit = i + 1 === plan.value; const pressed = lit && prog > 0; ctx.fillStyle = pressed ? "#2dd4bf" : lit ? accent : "rgba(255,255,255,.88)"; ctx.shadowColor = lit ? accent : "transparent"; ctx.shadowBlur = lit ? 24 : 0; ctx.beginPath(); ctx.roundRect(kx0 + i * kw + 3, ky, kw - 6, kh, 12); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = lit ? "#1e1b4b" : "#334155"; ctx.font = `900 ${Math.round(w / 14)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(notes[i], kx0 + i * kw + kw / 2, ky + kh * 0.5); ctx.font = `700 ${Math.round(w / 32)}px system-ui,sans-serif`; ctx.fillText(names[i], kx0 + i * kw + kw / 2, ky + kh * 0.8); });
    void cue;
  } else if (id === "fist-fireworks" && sensed.hand) {
    const hd = sensed.hand; const cx = (1 - hd.lm[9].x) * w, cy = hd.lm[9].y * h; const rr2 = w * 0.22;
    ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = "#2dd4bf"; ctx.lineWidth = 12; ctx.shadowColor = accent; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(cx, cy, rr2, -Math.PI / 2, -Math.PI / 2 + (Math.min(100, Math.max(0, value)) / 100) * 6.283); ctx.stroke(); ctx.shadowBlur = 0;
    const tA = -Math.PI / 2 + (plan.value / 100) * 6.283; glowy(accent); ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx + Math.cos(tA) * rr2, cy + Math.sin(tA) * rr2, w / 36, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0;
    ring(ctx, cx, cy, w / 12, prog, "#2dd4bf");
    ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(w / 20)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(`${plan.value}%`, cx, cy + rr2 + w / 10);
    gauge(ctx, w, h, value, plan.value, 6, 0, 100, "%", accent, false);
  } else if (id === "tightrope") {
    const foot = r.idx % 2 === 0 ? "right" : "left"; const ry = h * 0.78; const zone = w * 0.35 * (SWAY_OK / SWAY_MAX); const bx = w / 2 + Math.max(-1, Math.min(1, r.wobble / SWAY_MAX)) * w * 0.35;
    ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(w * 0.08, ry); ctx.lineTo(w * 0.92, ry); ctx.stroke();
    ctx.fillStyle = "rgba(45,212,191,.35)"; ctx.fillRect(w / 2 - zone, ry - 26, zone * 2, 52);
    const inZone = Math.abs(r.wobble) <= SWAY_OK; glowy(inZone ? "#2dd4bf" : "#f87171"); ctx.fillStyle = inZone ? "#2dd4bf" : "#f87171"; ctx.beginPath(); ctx.arc(bx, ry - 22, w / 28, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0;
    ring(ctx, w / 2, h * 0.42, w / 6, prog, "#2dd4bf"); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `900 ${Math.round(w / 9)}px system-ui,sans-serif`; ctx.fillText(`${Math.max(0, Math.ceil(plan.value - r.holdT))}s`, w / 2, h * 0.42 + w / 26);
    ctx.font = `800 ${Math.round(w / 24)}px system-ui,sans-serif`; ctx.fillText(active ? (foot === "right" ? "Right foot up" : "Left foot up") : "Stand tall", w / 2, h * 0.42 - w / 5);
    void cue;
  }
  if (r.flash > 0) { ctx.fillStyle = `rgba(45,212,191,${r.flash * 0.28})`; ctx.fillRect(0, 0, w, h); r.flash = Math.max(0, r.flash - 0.04); }
  ctx.restore();
}
function stepParticles(ctx: CanvasRenderingContext2D, ps: Particle[], dt: number) {
  ctx.save(); for (let i = ps.length - 1; i >= 0; i--) { const q = ps[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 520 * dt; q.life -= dt * 1.2; if (q.life <= 0) { ps.splice(i, 1); continue; } ctx.globalAlpha = q.life; ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, 6.3); ctx.fill(); } ctx.restore();
}


export const StarCatcher = () => <MoveGame id="star-catcher" />;
export const BalloonNeck = () => <MoveGame id="balloon-neck" />;
export const SurfLean = () => <MoveGame id="surf-lean" />;
export const BeamDucker = () => <MoveGame id="beam-ducker" />;
export const Tightrope = () => <MoveGame id="tightrope" />;
export const SideKick = () => <MoveGame id="side-kick" />;
export const MarchParade = () => <MoveGame id="march-parade" />;
export const PianoPinch = () => <MoveGame id="piano-pinch" />;
export const FistFireworks = () => <MoveGame id="fist-fireworks" />;
export default MoveGame;
