"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Flame, Share2, Shuffle, Trophy } from "lucide-react";
import { useLang } from "@/lib/lang";

type Bi = { en: string; ur: string };
type Case = { id: number; answer: string; lesson: string | null; clues: Bi[]; why: Bi };
type Day = { guesses: string[]; done: boolean; won: boolean };
type Store = { days: Record<string, Day>; played: number; won: number; streak: number; best: number; last: number; dist: number[] };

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
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setStore(load());
    fetch("/mystery-data/cases.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setCases).catch(() => setFailed(true));
  }, []);

  const day = todayNo();
  const dailyIndex = cases ? day % cases.length : 0;
  const idx = practice ?? dailyIndex;
  const c = cases?.[idx];
  const state: Day = practice !== null ? { guesses: practiceGuesses, done: practiceGuesses.some((g) => c && norm(g) === norm(c.answer)) || practiceGuesses.length >= 6, won: !!c && practiceGuesses.some((g) => norm(g) === norm(c.answer)) } : store.days[String(day)] ?? { guesses: [], done: false, won: false };
  const options = useMemo(() => (cases ? cases.map((x) => x.answer).sort((a, b) => a.localeCompare(b)) : []), [cases]);
  const matches = useMemo(() => { const q = norm(query); return q.length < 1 ? [] : options.filter((o) => norm(o).includes(q) && !state.guesses.some((g) => norm(g) === norm(o))).slice(0, 6); }, [query, options, state.guesses]);

  const guess = useCallback((g: string) => {
    if (!c || state.done) return;
    const guesses = [...state.guesses, g];
    const won = norm(g) === norm(c.answer);
    const done = won || guesses.length >= 6;
    setQuery("");
    if (practice !== null) { setPracticeGuesses(guesses); return; }
    const next: Store = { ...store, days: { ...store.days, [String(day)]: { guesses, done, won } } };
    if (done) {
      next.played += 1;
      if (won) { next.won += 1; next.dist = next.dist.map((n, i) => (i === guesses.length - 1 ? n + 1 : n)); }
      next.streak = won ? (store.last === day - 1 ? store.streak + 1 : 1) : 0;
      next.best = Math.max(next.best, next.streak);
      next.last = day;
    }
    setStore(next); save(next);
  }, [c, state, practice, store, day]);

  if (failed) return <p className="my-wrap my-err" role="alert">{tx("The cases could not be loaded. Please check your internet and refresh.", "Cases load nahi ho sake. Internet check karke page refresh karein.")}</p>;
  if (!c) return <p className="my-wrap">{tx("Loading today's patient…", "Aaj ka mareez load ho raha hai…")}</p>;

  const shown = state.done ? 6 : Math.min(6, state.guesses.length + 1);
  const grid = state.guesses.map((g) => (norm(g) === norm(c.answer) ? "🟩" : "🟥")).join("") + "⬜".repeat(Math.max(0, 6 - state.guesses.length));
  const score = state.won ? `${state.guesses.length}/6` : "X/6";
  const shareText = `PNA Mystery Patient #${practice !== null ? c.id : day - 20000} 🔎\n${grid} ${score}\nCan you diagnose it? https://physionexusacademy.com/mystery`;
  const share = async () => {
    try { if (navigator.share) { await navigator.share({ text: shareText }); return; } } catch { /* cancelled */ }
    try { await navigator.clipboard.writeText(shareText); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener"); }
  };
  const nextPractice = () => { if (!cases) return; let n = Math.floor(Math.random() * cases.length); if (n === idx) n = (n + 1) % cases.length; setPractice(n); setPracticeGuesses([]); setQuery(""); };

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
          <p className="my-hint">{tx(`There are ${options.length} possible diagnoses. Each wrong guess unlocks the next clue.`, `${options.length} mumkin tashkhees hain. Har ghalat guess agla clue kholta hai.`)}</p>
        </div>
      ) : (
        <section className="my-end" aria-live="polite">
          <h2>{state.won ? tx(`Solved in ${state.guesses.length}!`, `${state.guesses.length} mein hal!`) : tx("Not this time", "Is baar nahi")}</h2>
          <p className="my-ans">{tx("The diagnosis was", "Tashkhees thi")}: <strong>{c.answer}</strong></p>
          <p>{L(c.why)}</p>
          <pre className="my-share" aria-label={tx("Your result", "Aap ka nateeja")}>{shareText}</pre>
          <div className="my-actions">
            <button type="button" className="my-btn" onClick={share}><Share2 aria-hidden="true" /> {copied ? tx("Copied! Paste it in WhatsApp", "Copy ho gaya! WhatsApp mein paste karein") : tx("Share result", "Result share karein")}</button>
            {c.lesson && <Link className="my-btn my-alt" href={`/learn/${c.lesson}`}>{tx("Learn it in PNA Teacher", "PNA Teacher mein seekhein")}</Link>}
            <button type="button" className="my-btn my-alt" onClick={nextPractice}><Shuffle aria-hidden="true" /> {tx("Play another case", "Aik aur case khelein")}</button>
          </div>
          {practice === null && <p className="my-hint">{tx("A new case arrives at midnight (Pakistan time).", "Naya case raat 12 baje (Pakistan time) aata hai.")}</p>}
        </section>
      )}
      <p className="my-fine">{tx("Cases are original teaching examples, not real patients. Not a diagnostic tool.", "Cases seekhne ki original misalein hain, asli mareez nahi. Tibbi tashkhees ka tool nahi.")}</p>
    </div>
  );
}
