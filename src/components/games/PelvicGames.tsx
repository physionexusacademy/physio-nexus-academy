"use client";

import { useEffect, useRef, useState } from "react";
import { Ur } from "@/components/Ur";
import { motionReduced } from "@/lib/motion";

/**
 * Pelvic floor games. A camera cannot see the pelvic floor, so these games guide TIMING and BREATH only: you press and hold (or tap) while you squeeze.
 * Nothing is measured, nothing is saved, there is no score table. They support the exercises a physiotherapist gives; they do not check the squeeze.
 */
const note = <p className="gm-fine"><Ur en="Nothing here can see the squeeze: it only guides your timing and breathing. Breathe out as you squeeze and lift gently, never hold your breath. Stop if you feel pain, burning or heaviness, and tell your physiotherapist." ur="Yahan koi cheez squeeze ko dekh nahi sakti: ye sirf waqt aur saans ki rehnumai karti hai. Squeeze aur upar khinchte waqt saans bahar nikalein, saans rokein nahi. Dard, jalan ya bhaari pan ho to ruk jayein aur physiotherapist ko batayein." /></p>;

export function KegelElevator() {
  const SQ = 5, REST = 5, ROUNDS = 8;
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"idle" | "squeeze" | "rest" | "done">("idle");
  const [t, setT] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const start = () => {
    stop(); setRound(1); setPhase("squeeze"); setT(0);
    let elapsed = 0, ph: "squeeze" | "rest" = "squeeze", r = 1;
    timer.current = setInterval(() => {
      elapsed += 0.1;
      const lim = ph === "squeeze" ? SQ : REST;
      if (elapsed >= lim) {
        elapsed = 0;
        if (ph === "squeeze") ph = "rest";
        else { r++; ph = "squeeze"; if (r > ROUNDS) { stop(); setPhase("done"); return; } setRound(r); }
        setPhase(ph);
      }
      setT(elapsed);
    }, 100);
  };
  const frac = phase === "squeeze" ? t / SQ : phase === "rest" ? 1 - t / REST : phase === "done" ? 1 : 0;
  const floor = Math.round(frac * 4);
  return (
    <div className="gm-card" style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center" }}>
      <div aria-hidden="true" style={{ position: "relative", width: 120, height: 260, border: "3px solid #475569", borderRadius: 12, background: "#0f172a" }}>
        <div style={{ position: "absolute", left: 10, right: 10, height: 52, borderRadius: 8, background: "linear-gradient(#f472b6,#ec4899)", bottom: 10 + frac * 190, transition: motionReduced() ? "none" : "bottom .1s linear" }} />
      </div>
      <p style={{ fontSize: "1.3rem", fontWeight: 700, margin: 0 }} role="status" aria-live="polite">
        {phase === "idle" && <Ur en="Ready? Lie or sit comfortably." ur="Tayyar? Araam se let ya baith jayein." />}
        {phase === "squeeze" && <Ur en={`Squeeze and lift gently… floor ${floor} of 4 · breathe out`} ur={`Aahista dabayein aur upar khinchein… manzil ${floor}/4 · saans bahar`} />}
        {phase === "rest" && <Ur en="Let go completely. Breathe normally." ur="Poori tarah dheela chhor dein. Normal saans lein." />}
        {phase === "done" && <Ur en="Well done. 8 rounds finished." ur="Shabash. 8 rounds mukammal." />}
      </p>
      {phase !== "idle" && phase !== "done" && <p className="gm-fine" style={{ margin: 0 }}><Ur en={`Round ${round} of ${ROUNDS}`} ur={`Round ${round}/${ROUNDS}`} /></p>}
      <button type="button" className="gm-btn" onClick={start} style={{ minHeight: 48, padding: "0 22px" }}>
        {phase === "idle" ? <Ur en="Start" ur="Shuru karein" /> : phase === "done" ? <Ur en="Play again" ur="Dobara khelein" /> : <Ur en="Restart" ur="Dobara shuru" />}
      </button>
      {note}
    </div>
  );
}

export function FlickBeat() {
  const BEATS = 16, GAP = 1200;
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(0);
  const [hits, setHits] = useState(0);
  const [pulse, setPulse] = useState(false);
  const last = useRef(0);
  const hitBeat = useRef(-1);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const start = () => {
    if (timer.current) clearInterval(timer.current);
    setBeat(0); setHits(0); setRunning(true); hitBeat.current = -1;
    let b = 0; last.current = performance.now();
    timer.current = setInterval(() => {
      b++; last.current = performance.now();
      if (b > BEATS) { if (timer.current) clearInterval(timer.current); setRunning(false); setPulse(false); return; }
      setBeat(b); setPulse(true); setTimeout(() => setPulse(false), 300);
    }, GAP);
    setBeat(1); setPulse(true); setTimeout(() => setPulse(false), 300);
  };
  const tap = () => {
    if (!running || beat === 0 || hitBeat.current === beat) return;
    if (performance.now() - last.current < 700) { hitBeat.current = beat; setHits((h) => h + 1); }
  };
  return (
    <div className="gm-card" style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center" }}>
      <div aria-hidden="true" style={{ width: 150, height: 150, borderRadius: "50%", background: pulse ? "#f472b6" : "#334155", transform: pulse && !motionReduced() ? "scale(1.12)" : "scale(1)", transition: motionReduced() ? "none" : "all .2s" }} />
      <p style={{ fontSize: "1.3rem", fontWeight: 700, margin: 0 }} role="status" aria-live="polite">
        {!running && beat === 0 && <Ur en="Squeeze quickly on every pulse, then let go." ur="Har pulse par tezi se dabayein, phir chhor dein." />}
        {running && <Ur en={`Flick! (${Math.min(beat, BEATS)} of ${BEATS}) · tap the button as you squeeze`} ur={`Dabayein! (${Math.min(beat, BEATS)}/${BEATS}) · squeeze ke saath button dabayein`} />}
        {!running && beat > 0 && <Ur en={`Finished: you matched ${hits} of ${BEATS} beats.`} ur={`Khatam: ${BEATS} mein se ${hits} beats ke saath mile.`} />}
      </p>
      <button type="button" className="gm-btn" onClick={tap} disabled={!running} style={{ minHeight: 56, padding: "0 28px" }}><Ur en="I squeezed" ur="Maine dabaya" /></button>
      <button type="button" className="gm-btn" onClick={start} style={{ minHeight: 48, padding: "0 22px" }}>{running ? <Ur en="Restart" ur="Dobara shuru" /> : <Ur en="Start" ur="Shuru karein" />}</button>
      {note}
    </div>
  );
}
