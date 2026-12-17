"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Flame, Share2, Shuffle, Trophy } from "lucide-react";
import { useLang } from "@/lib/lang";
import { mysteryPoints } from "@/lib/mystery-score";

type Bi = { en: string; ur: string };
type Case = { id: number; answer: string; lesson: string | null; clues: Bi[]; why: Bi };
type Day = { guesses: string[]; done: boolean; won: boolean; hints?: number; posted?: boolean };
type Store = { device?: string; nick?: string; days: Record<string, Day>; played: number; won: number; streak: number; best: number; last: number; dist: number[] };

const KEY = "pna-mystery-v1";
const empty = (): Store => ({ days: {}, played: 0, won: 0, streak: 0, best: 0, last: 0, dist: [0, 0, 0, 0, 0, 0] });
/** Days since 1970 in Pakistan time (UTC+5), so the case changes at midnight there. */
const todayNo = () => Math.floor((Date.now() + 5 * 3600000) / 86400000);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const load = (): Store => { try { const r = JSON.parse(window.localStorage.getItem(KEY) ?? "null"); return r && typeof r === "object" && r.days ? { ...empty(), ...r } : empty(); } catch { return empty(); } };
const save = (s: Store) => { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: the game still works */ } };

export default function MysteryClient() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const L = (b: Bi) => (ur ? b.ur : b.en);
  const [cases, setCases] = useState<Case[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [store, setStore] = useState<Store>(empty());
  const [practice, setPractice] = useState<number | null>(null); // index of a practice case (not counted)
  const [practiceGuesses, setPracticeGuesses] = useState<string[]>([]);
  const [practiceHints, setPracticeHints] = useState(0);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [boardKey, setBoardKey] = useState(0);
  const [nick, setNick] = useState("");
  const [postMsg, setPostMsg] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  useEffect(() => { if (store.nick) setNick(store.nick); }, [store.nick]);

  useEffect(() => {
    setStore(load());
    fetch("/mystery-data/cases.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setCases).catch(() => setFailed(true));
  }, []);

  const day = todayNo();
  const dailyIndex = cases ? day % cases.length : 0;
  const idx = practice ?? dailyIndex;
  const c = cases?.[idx];
  const state: Day = practice !== null ? { hints: practiceHints, guesses: practiceGuesses, done: practiceGuesses.some((g) => c && norm(g) === norm(c.answer)) || practiceGuesses.length >= 6, won: !!c && practiceGuesses.some((g) => norm(g) === norm(c.answer)) } : store.days[String(day)] ?? { guesses: [], done: false, won: false };
  const options = useMemo(() => (cases ? cases.map((x) => x.answer).sort((a, b) => a.localeCompare(b)) : []), [cases]);
  const matches = useMemo(() => { const q = norm(query); return q.length < 1 ? [] : options.filter((o) => norm(o).includes(q) && !state.guesses.some((g) => norm(g) === norm(o))).slice(0, 6); }, [query, options, state.guesses]);

  const guess = useCallback((g: string) => {
    if (!c || state.done) return;
    const guesses = [...state.guesses, g];
    const won = norm(g) === norm(c.answer);
    const done = won || guesses.length >= 6;
    setQuery("");
    if (practice !== null) { setPracticeGuesses(guesses); return; }
    const next: Store = { ...store, days: { ...store.days, [String(day)]: { guesses, done, won, hints: state.hints ?? 0, posted: false } } };
    if (done) {
      next.played += 1;
      if (won) { next.won += 1; next.dist = next.dist.map((n, i) => (i === guesses.length - 1 ? n + 1 : n)); }
      next.streak = won ? (store.last === day - 1 ? store.streak + 1 : 1) : 0;
      next.best = Math.max(next.best, next.streak);
      next.last = day;
    }
    setStore(next); save(next);
  }, [c, state, practice, store, day]);

  const postScore = async () => {
    if (!c || !state.done || practice !== null || state.posted) return;
    setPosting(true); setPostMsg(null);
    const device = store.device ?? (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`);
    try {
      const r = await fetch("/api/mystery/score", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deviceId: device, nickname: nick, day, tries: state.guesses.length, hints: state.hints ?? 0, won: state.won }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok || r.status === 409 && String(j.error).includes("already")) {
        const next: Store = { ...store, device, nick, days: { ...store.days, [String(day)]: { ...state, posted: true } } };
        setStore(next); save(next); setBoardKey((k) => k + 1);
        setPostMsg(null);
      } else setPostMsg(j.error || tx("Could not save to the leaderboard.", "Leaderboard mein save nahi ho saka."));
    } catch { setPostMsg(tx("No connection. Your streak is saved on this phone; try the leaderboard again later.", "Connection nahi. Streak is phone mein save hai; leaderboard baad mein dobara try karein.")); }
    setPosting(false);
  };
  if (failed) return <p className="my-wrap my-err" role="alert">{tx("The cases could not be loaded. Please check your internet and refresh.", "Cases load nahi ho sake. Internet check karke page refresh karein.")}</p>;
  if (!c) return <p className="my-wrap">{tx("Loading today's patient…", "Aaj ka mareez load ho raha hai…")}</p>;

  const hints = state.hints ?? 0;
  const shown = state.done ? 6 : Math.min(6, 3 + state.guesses.length + hints);
  const hint = () => {
    if (state.done || shown >= 6) return;
    if (practice !== null) { setPracticeHints(practiceHints + 1); return; }
    const next: Store = { ...store, days: { ...store.days, [String(day)]: { ...state, hints: hints + 1 } } };
    setStore(next); save(next);
  };
  const grid = state.guesses.map((g) => (norm(g) === norm(c.answer) ? "🟩" : "🟥")).join("") + "⬜".repeat(Math.max(0, 6 - state.guesses.length));
  const score = (state.won ? `${state.guesses.length}/6` : "X/6") + (hints ? ` 💡${hints}` : "");
  const shareText = `PNA Mystery Patient #${practice !== null ? c.id : day - 20000} 🔎\n${grid} ${score}\nCan you diagnose it? https://physionexusacademy.com/mystery`;
  const share = async () => {
    try { if (navigator.share) { await navigator.share({ text: shareText }); return; } } catch { /* cancelled */ }
    try { await navigator.clipboard.writeText(shareText); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener"); }
  };
  const nextPractice = () => { if (!cases) return; let n = Math.floor(Math.random() * cases.length); if (n === idx) n = (n + 1) % cases.length; setPractice(n); setPracticeGuesses([]); setPracticeHints(0); setQuery(""); };

  return (
    <div className="my-wrap">
      <div className="my-stats" aria-label={tx("Your stats", "Aap ke stats")}>
        <span><Flame aria-hidden="true" /> <b>{store.streak}</b> {tx("day streak", "din ki streak")}</span>
        <span><Trophy aria-hidden="true" /> {tx("Best", "Behtareen")} <b>{store.best}</b></span>
        <span>{tx("Solved", "Hal")} <b>{store.won}</b>/{store.played}</span>
      </div>
      {practice !== null && <p className="my-mode">{tx("Practice case: this does not change your streak.", "Practice case: is se streak nahi badalti.")} <button type="button" onClick={() => { setPractice(null); setQuery(""); }}>{tx("Back to today's case", "Aaj ke case par wapas")}</button></p>}

      <ol className="my-clues">
        {c.clues.slice(0, shown).map((cl, i) => (
          <li key={i} className={i === shown - 1 && !state.done ? "my-new" : ""}><b>{tx("Clue", "Clue")} {i + 1}</b><span>{L(cl)}</span></li>
        ))}
        {Array.from({ length: 6 - shown }).map((_, i) => <li key={`l${i}`} className="my-locked" aria-hidden="true"><b>{tx("Clue", "Clue")} {shown + i + 1}</b><span>🔒</span></li>)}
      </ol>

      {state.guesses.length > 0 && <ul className="my-guesses" aria-label={tx("Your guesses", "Aap ke guesses")}>{state.guesses.map((g, i) => <li key={i} className={norm(g) === norm(c.answer) ? "my-ok" : "my-bad"}>{norm(g) === norm(c.answer) ? "✓" : "✗"} {g}</li>)}</ul>}

      {!state.done ? (
        <div className="my-guess">
          <label htmlFor="my-q">{tx(`Guess the diagnosis (${state.guesses.length}/6 used)`, `Tashkhees guess karein (${state.guesses.length}/6 istemal)`)}</label>
          <input id="my-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Type to search, e.g. carpal", "Likhein, jaise carpal")} autoComplete="off" />
          {matches.length > 0 && <ul className="my-opts">{matches.map((m) => <li key={m}><button type="button" onClick={() => guess(m)}>{m}</button></li>)}</ul>}
          {shown < 6 && <button type="button" className="my-btn my-alt my-hintbtn" onClick={hint}>{tx("Show the next clue (costs a hint 💡)", "Agla clue dikhayein (aik hint 💡 lagta hai)")}</button>}
          <p className="my-hint">{tx(`There are ${options.length} possible diagnoses. You start with 3 clues; each wrong guess or hint unlocks the next one. Hints are shown in your shared score.`, `${options.length} mumkin tashkhees hain. Shuru mein 3 clues; har ghalat guess ya hint agla clue kholta hai. Hints share kiye gaye score mein dikhte hain.`)}</p>
        </div>
      ) : (
        <section className="my-end" aria-live="polite">
          <h2>{state.won ? tx(`Solved in ${state.guesses.length}!`, `${state.guesses.length} mein hal!`) : tx("Not this time", "Is baar nahi")}</h2>
          <p className="my-ans">{tx("The diagnosis was", "Tashkhees thi")}: <strong>{c.answer}</strong></p>
          <p>{L(c.why)}</p>
          {practice === null && !state.posted && (
            <div className="my-post">
              <label htmlFor="my-nick">{tx("Add your score to the leaderboard (only a nickname is shown)", "Apna score leaderboard mein daalein (sirf nickname nazar aata hai)")}</label>
              <div className="my-row">
                <input id="my-nick" value={nick} maxLength={24} onChange={(e) => setNick(e.target.value)} placeholder={tx("Nickname, e.g. DrAli", "Nickname, jaise DrAli")} autoComplete="nickname" />
                <button type="button" className="my-btn" disabled={posting || nick.trim().length < 2} onClick={postScore}>{posting ? tx("Saving…", "Save ho raha hai…") : tx("Add to board", "Board par daalein")}</button>
              </div>
              {postMsg && <p role="alert" className="my-err">{postMsg}</p>}
              <small>{tx(`This case earns ${mysteryPoints(state.won, state.guesses.length, state.hints ?? 0)} points. No email or real name is needed.`, `Is case ke ${mysteryPoints(state.won, state.guesses.length, state.hints ?? 0)} points. Email ya asli naam ki zaroorat nahi.`)}</small>
            </div>
          )}
          {practice === null && state.posted && <p className="my-ok-note">{tx("You are on the leaderboard. See where you stand below.", "Aap leaderboard par hain. Neeche apni jagah dekhein.")}</p>}
          <pre className="my-share" aria-label={tx("Your result", "Aap ka nateeja")}>{shareText}</pre>
          <div className="my-actions">
            <button type="button" className="my-btn" onClick={share}><Share2 aria-hidden="true" /> {copied ? tx("Copied! Paste it in WhatsApp", "Copy ho gaya! WhatsApp mein paste karein") : tx("Share result", "Result share karein")}</button>
            {c.lesson && <Link className="my-btn my-alt" href={`/learn/${c.lesson}`}>{tx("Learn it in PNA Teacher", "PNA Teacher mein seekhein")}</Link>}
            <button type="button" className="my-btn my-alt" onClick={nextPractice}><Shuffle aria-hidden="true" /> {tx("Play another case", "Aik aur case khelein")}</button>
          </div>
          {practice === null && <p className="my-hint">{tx("A new case arrives at midnight (Pakistan time).", "Naya case raat 12 baje (Pakistan time) aata hai.")}</p>}
        </section>
      )}
      <Board refreshKey={boardKey} tx={tx} />
      <p className="my-fine">{tx("Cases are original teaching examples, not real patients. Not a diagnostic tool.", "Cases seekhne ki original misalein hain, asli mareez nahi. Tibbi tashkhees ka tool nahi.")}</p>
    </div>
  );
}

type Row = { place: number; name: string; points: number; solved: number; played: number };
/** Friendly leaderboard: today, this week, all time. Shows a calm message if the service is unavailable. */
function Board({ refreshKey, tx }: { refreshKey: number; tx: (en: string, u: string) => string }) {
  const [period, setPeriod] = useState<"today" | "week" | "all">("today");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    setRows(null); setErr(false);
    fetch(`/api/mystery/leaderboard?period=${period}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { if (live) setRows(j.rows ?? []); }).catch(() => { if (live) setErr(true); });
    return () => { live = false; };
  }, [period, refreshKey]);
  const tabs: ["today" | "week" | "all", string][] = [["today", tx("Today", "Aaj")], ["week", tx("This week", "Is hafte")], ["all", tx("All time", "Hamesha")]];
  return (
    <section className="my-board" aria-labelledby="my-board-h">
      <h2 id="my-board-h"><Trophy aria-hidden="true" /> {tx("Leaderboard", "Leaderboard")}</h2>
      <div className="my-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={period === k} className={period === k ? "on" : ""} onClick={() => setPeriod(k)}>{l}</button>)}</div>
      {err ? <p className="my-hint">{tx("The leaderboard is not available right now. Your game still works.", "Leaderboard abhi dastiyab nahi. Aap ka khel phir bhi chalta hai.")}</p>
        : rows === null ? <p className="my-hint">{tx("Loading…", "Load ho raha hai…")}</p>
        : rows.length === 0 ? <p className="my-hint">{tx("Nobody is here yet. Be the first!", "Abhi koi nahi. Pehle aap bane!")}</p>
        : <ol className="my-rows">{rows.map((r) => <li key={r.place}><span className="my-pl">{r.place}</span><span className="my-nm">{r.name}</span><span className="my-pt">{r.points} <small>{tx("pts", "pts")}</small></span><span className="my-sv">{r.solved}/{r.played}</span></li>)}</ol>}
      <p className="my-hint">{tx("Points: 100 for a first-guess solve, 12 less for each extra guess, 5 less for each hint. Friendly board, scores come from players' phones.", "Points: pehli guess par 100, har extra guess par 12 kam, har hint par 5 kam. Dostana board hai, scores players ke phone se aate hain.")}</p>
    </section>
  );
}
