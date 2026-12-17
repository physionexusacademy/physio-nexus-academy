"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Trophy, Volume2, VolumeX } from "lucide-react";
import { useLang } from "@/lib/lang";
import type { GameId } from "@/lib/games/common";

export type Tx = (en: string, ur: string) => string;
/** English / Roman Urdu text picker for the current site language. */
export function useTx(): { tx: Tx; ur: boolean } {
  const [lang] = useLang();
  const ur = lang === "ur";
  return { tx: (en, u) => (ur ? u : en), ur };
}

const KEY = "pna-games-v1";
type Store = { device: string; nick: string; best: Partial<Record<GameId, number>>; mute: boolean };
const newId = () => { try { return crypto.randomUUID(); } catch { return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.padEnd(16, "0"); } };
export function loadStore(): Store {
  const base: Store = { device: newId(), nick: "", best: {}, mute: false };
  try {
    const r = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (r && typeof r === "object") return { ...base, ...r, best: { ...(r.best || {}) } };
    const m = JSON.parse(window.localStorage.getItem("pna-mystery-v1") ?? "null"); // reuse the Mystery Patient nickname and device id
    if (m && typeof m === "object") { if (typeof m.nick === "string") base.nick = m.nick; if (typeof m.device === "string" && m.device.length >= 16) base.device = m.device; }
  } catch { /* private mode: the game still works */ }
  return base;
}
export function saveStore(s: Store) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

/** Short WebAudio beeps (no speech). Always safe to call; silent when muted or unsupported. */
export function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  useEffect(() => { const m = loadStore().mute; setMuted(m); mutedRef.current = m; }, []);
  const toggle = useCallback(() => { const s = loadStore(); s.mute = !mutedRef.current; mutedRef.current = s.mute; setMuted(s.mute); saveStore(s); }, []);
  const beep = useCallback((freq: number, ms = 110, type: OscillatorType = "sine", vol = 0.05) => {
    if (mutedRef.current) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx.current = ctx.current ?? new AC();
      const c = ctx.current; if (c.state === "suspended") void c.resume();
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      o.connect(g); g.connect(c.destination);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + ms / 1000);
      o.start(); o.stop(c.currentTime + ms / 1000);
    } catch { /* sound is optional */ }
  }, []);
  const good = useCallback(() => { beep(660, 90); setTimeout(() => beep(880, 120), 90); }, [beep]);
  const bad = useCallback(() => beep(150, 220, "sawtooth", 0.06), [beep]);
  const Toggle = () => (
    <button type="button" className="gm-mute" onClick={toggle} aria-pressed={muted} aria-label={muted ? "Sound is off. Turn on" : "Sound is on. Turn off"}>
      {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
    </button>
  );
  return { beep, good, bad, Toggle, muted };
}

type Row = { place: number; name: string; best: number; plays: number };
export function GameBoard({ game, refreshKey = 0 }: { game: GameId; refreshKey?: number }) {
  const { tx } = useTx();
  const [period, setPeriod] = useState<"today" | "week" | "all">("today");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    setRows(null); setErr(false);
    fetch(`/api/games/leaderboard?game=${game}&period=${period}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { if (live) setRows(j.rows ?? []); }).catch(() => { if (live) setErr(true); });
    return () => { live = false; };
  }, [game, period, refreshKey]);
  const tabs: ["today" | "week" | "all", string][] = [["today", tx("Today", "Aaj")], ["week", tx("This week", "Is hafte")], ["all", tx("All time", "Hamesha")]];
  return (
    <section className="gm-board" aria-label={tx("Leaderboard", "Leaderboard")}>
      <h2><Trophy aria-hidden="true" /> {tx("Leaderboard", "Leaderboard")}</h2>
      <div className="gm-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={period === k} className={period === k ? "on" : ""} onClick={() => setPeriod(k)}>{l}</button>)}</div>
      {err ? <p className="gm-fine">{tx("The leaderboard is not available right now. Your game still works.", "Leaderboard abhi dastiyab nahi. Aap ka khel phir bhi chalta hai.")}</p>
        : rows === null ? <p className="gm-fine">{tx("Loading…", "Load ho raha hai…")}</p>
        : rows.length === 0 ? <p className="gm-fine">{tx("Nobody is here yet. Be the first!", "Abhi koi nahi. Pehle aap bane!")}</p>
        : <ol className="gm-rows">{rows.map((r) => <li key={r.place}><span className="gm-pl">{r.place}</span><span className="gm-nm">{r.name}</span><span className="gm-pt">{r.best}</span></li>)}</ol>}
      <p className="gm-fine">{tx("Best score of each player. Friendly board: scores come from players' phones.", "Har player ka behtareen score. Dostana board hai, scores players ke phone se aate hain.")}</p>
    </section>
  );
}

/** After a run: remembers the personal best on this phone and lets the player add it to the board with a nickname. */
export function ScoreSubmit({ game, score, onPosted }: { game: GameId; score: number; onPosted: () => void }) {
  const { tx } = useTx();
  const [nick, setNick] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [best, setBest] = useState(0);
  useEffect(() => {
    const s = loadStore();
    setNick(s.nick);
    const prev = s.best[game] ?? 0;
    setBest(Math.max(prev, score));
    if (score > prev) { s.best[game] = score; saveStore(s); }
  }, [game, score]);
  useEffect(() => { setDone(false); setMsg(null); }, [score]);
  const post = async () => {
    setBusy(true); setMsg(null);
    const s = loadStore(); s.nick = nick.trim(); saveStore(s);
    try {
      const r = await fetch("/api/games/score", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game, deviceId: s.device, nickname: nick, score }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg(j.error || tx("Could not save. Try again.", "Save nahi hua. Dobara koshish karein."));
      else { setDone(true); onPosted(); }
    } catch { setMsg(tx("No connection. Your best score is still saved on this phone.", "Connection nahi. Aap ka best score is phone par save hai.")); }
    setBusy(false);
  };
  return (
    <div className="gm-submit">
      <p className="gm-fine">{tx("Your best on this phone", "Is phone par aap ka best")}: <b>{best}</b></p>
      {done ? <p className="gm-ok">{tx("Added to the leaderboard. Well played!", "Leaderboard par add ho gaya. Shabash!")}</p> : (
        <div className="gm-nick">
          <label htmlFor={`gm-nick-${game}`}>{tx("Nickname for the board (no real name needed)", "Board ke liye nickname (asli naam zaroori nahi)")}</label>
          <input id={`gm-nick-${game}`} value={nick} maxLength={24} autoComplete="off" onChange={(e) => setNick(e.target.value)} />
          <button type="button" className="gm-btn" disabled={busy || nick.trim().length < 2} onClick={post}>{busy ? tx("Saving…", "Save ho raha hai…") : tx("Add to board", "Board par daalein")}</button>
        </div>
      )}
      {msg && <p className="gm-err" role="alert">{msg}</p>}
    </div>
  );
}

export function shareScore(text: string) {
  const url = typeof window !== "undefined" ? window.location.href : "";
  const full = `${text}\n${url}`;
  if (typeof navigator !== "undefined" && navigator.share) { void navigator.share({ text: full }).catch(() => undefined); return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(full)}`, "_blank", "noopener,noreferrer");
}
