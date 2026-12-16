"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/lib/lang";
import "./tools.css";

type Q = { id: string; topic: string; question: string; options: string[]; correct: number; explanation: string; href?: string; linkTitle?: string };
type Item = { q: Q; order: number[] }; // order = shown option positions -> original index
const LENGTHS = [10, 20, 40];
const BEST_KEY = "pna-mock-best";

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function MockExam() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const t = (en: string, u: string) => (ur ? u : en);
  const [pool, setPool] = useState<Q[] | null>(null);
  const [err, setErr] = useState(false);
  const [topic, setTopic] = useState("All");
  const [len, setLen] = useState(20);
  const [timed, setTimed] = useState(true);
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [items, setItems] = useState<Item[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<(number | null)[]>([]);
  const [left, setLeft] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    let live = true;
    fetch("/daily-content/pool.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Q[]) => live && Array.isArray(d) && setPool(d))
      .catch(() => live && setErr(true));
    try {
      const b = window.localStorage.getItem(BEST_KEY);
      if (b) setBest(Number(b));
    } catch {}
    return () => {
      live = false;
    };
  }, []);

  const topics = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of pool ?? []) m.set(q.topic, (m.get(q.topic) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [pool]);
  const available = topic === "All" ? pool?.length ?? 0 : topics.find(([n]) => n === topic)?.[1] ?? 0;
  const count = Math.min(len, available);

  function finish(final?: (number | null)[]) {
    if (finished.current) return;
    finished.current = true;
    setPhase("done");
    const ans = final ?? picked;
    const score = Math.round((items.filter((it, k) => ans[k] !== null && it.order[ans[k] as number] === it.q.correct).length / Math.max(1, items.length)) * 100);
    try {
      if (best === null || score > best) {
        window.localStorage.setItem(BEST_KEY, String(score));
        setBest(score);
      }
    } catch {}
  }

  function start() {
    if (!pool) return;
    const src = topic === "All" ? pool : pool.filter((q) => q.topic === topic);
    const order = topics.map(([n]) => n);
    const picked = shuffle(src).slice(0, count).sort((a, b) => order.indexOf(a.topic) - order.indexOf(b.topic));
    const chosen = picked.map((q) => ({ q, order: shuffle(q.options.map((_, k) => k)) }));
    finished.current = false;
    setItems(chosen);
    setPicked(chosen.map(() => null));
    setI(0);
    setLeft(chosen.length * 60);
    setPhase("run");
    window.scrollTo({ top: 0 });
  }

  useEffect(() => {
    if (phase !== "run" || !timed) return;
    const id = window.setInterval(() => setLeft((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [phase, timed]);
  useEffect(() => {
    if (phase === "run" && timed && left <= 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase, timed]);

  const result = useMemo(() => {
    if (phase !== "done") return null;
    const rows = items.map((it, k) => ({ it, k, ok: picked[k] !== null && it.order[picked[k] as number] === it.q.correct }));
    const correct = rows.filter((r) => r.ok).length;
    const by = new Map<string, { n: number; ok: number }>();
    for (const r of rows) {
      const e = by.get(r.it.q.topic) ?? { n: 0, ok: 0 };
      e.n++;
      if (r.ok) e.ok++;
      by.set(r.it.q.topic, e);
    }
    const weak = [...by.entries()].filter(([, v]) => v.ok / v.n < 0.7).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    return { rows, correct, by, weak };
  }, [phase, items, picked]);

  if (err)
    return (
      <main className="tl">
        <h1>{t("Mock exam", "Mock exam")}</h1>
        <div className="tl-warn">{t("The question bank could not be loaded. If the site is members-only, please sign in and try again.", "Sawalon ka bank load nahi hua. Agar site sirf members ke liye hai to sign in kar ke dobara koshish karein.")}</div>
      </main>
    );

  if (phase === "run" && items[i]) {
    const it = items[i];
    return (
      <main className="tl">
        <div className="tl-row" style={{ justifyContent: "space-between" }}>
          <span className="tl-muted">{t("Question", "Sawal")} {i + 1} / {items.length} · {it.q.topic}</span>
          {timed && <b aria-live="off">{fmt(Math.max(0, left))}</b>}
        </div>
        <div className="tl-bar" aria-hidden="true"><i style={{ width: `${((i + 1) / items.length) * 100}%` }} /></div>
        <div className="tl-card" style={{ marginTop: 14 }}>
          <h2 style={{ marginTop: 0 }}>{it.q.question}</h2>
          {it.order.map((orig, pos) => (
            <button key={pos} type="button" className={"tl-opt" + (picked[i] === pos ? " on" : "")} aria-pressed={picked[i] === pos} onClick={() => setPicked((p) => p.map((v, k) => (k === i ? pos : v)))}>
              {String.fromCharCode(65 + pos)}. {it.q.options[orig]}
            </button>
          ))}
        </div>
        <div className="tl-row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="tl-btn alt" disabled={i === 0} onClick={() => setI(i - 1)}>{t("Back", "Peeche")}</button>
          {i < items.length - 1 ? (
            <button type="button" className="tl-btn" onClick={() => setI(i + 1)}>{picked[i] === null ? t("Skip", "Skip") : t("Next", "Agla")}</button>
          ) : (
            <button type="button" className="tl-btn" onClick={() => finish()}>{t("Finish exam", "Exam khatam karein")}</button>
          )}
        </div>
        <p className="tl-muted" style={{ marginTop: 12 }}>{picked.filter((p) => p !== null).length} / {items.length} {t("answered", "jawab diye")}</p>
      </main>
    );
  }

  if (phase === "done" && result) {
    const pct = Math.round((result.correct / Math.max(1, items.length)) * 100);
    return (
      <main className="tl">
        <h1>{pct}% <span className="tl-muted" style={{ fontSize: "1rem", fontWeight: 400 }}>({result.correct}/{items.length})</span></h1>
        <p className="tl-lead">{pct >= 80 ? t("Excellent. You are exam-ready on these topics.", "Bahut khoob. In topics mein aap exam ke liye tayyar hain.") : pct >= 60 ? t("Good, but a few topics need revision.", "Acha, magar kuch topics ki revision chahiye.") : t("Keep going. Revise the topics below, then try again.", "Himmat rakhein. Neeche ke topics dohrayein, phir dobara dein.")}{best !== null && <> {t("Best score", "Best score")}: {best}%.</>}</p>
        {result.weak.length > 0 && (
          <div className="tl-card">
            <h2 style={{ marginTop: 0 }}>{t("Revise these first", "Pehle inhe dohrayein")}</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {result.weak.map(([name, v]) => (
                <li key={name}>{name} — {v.ok}/{v.n}</li>
              ))}
            </ul>
          </div>
        )}
        <h2>{t("Review", "Review")}</h2>
        {result.rows.map(({ it, k, ok }) => (
          <div key={it.q.id} className="tl-card">
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>{k + 1}. {it.q.question}</p>
            {it.order.map((orig, pos) => (
              <div key={pos} className={"tl-opt " + (orig === it.q.correct ? "ok" : picked[k] === pos ? "bad" : "")} style={{ cursor: "default" }}>
                {String.fromCharCode(65 + pos)}. {it.q.options[orig]}
              </div>
            ))}
            <p className="tl-muted" style={{ margin: "6px 0 0" }}>{picked[k] === null ? t("Not answered. ", "Jawab nahi diya. ") : ok ? "" : ""}{it.q.explanation}</p>
            {!ok && it.q.href && <Link className="tl-link" href={it.q.href}>{t("Revise:", "Dohrayein:")} {it.q.linkTitle ?? it.q.href}</Link>}
          </div>
        ))}
        <div className="tl-row">
          <button type="button" className="tl-btn" onClick={() => setPhase("setup")}>{t("New exam", "Naya exam")}</button>
          <Link className="tl-btn alt" href="/study-plan">{t("Make a study plan", "Study plan banayein")}</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="tl">
      <h1>{t("Physiotherapy mock exam", "Physiotherapy mock exam")}</h1>
      <p className="tl-lead">{t("Choose a topic and length. You get a score, your weak topics, and the exact lesson to revise for every mistake.", "Topic aur length chunein. Score, kamzor topics aur har ghalti par dohrane ka lesson milega.")}</p>
      {!pool ? (
        <p className="tl-muted">{t("Loading questions…", "Sawal load ho rahe hain…")}</p>
      ) : (
        <>
          <div className="tl-card">
            <label className="tl-l" htmlFor="mx-topic">{t("Topic", "Topic")}</label>
            <select id="mx-topic" className="tl-in" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="All">{t("All topics", "Tamam topics")} ({pool.length})</option>
              {topics.map(([n, c]) => (
                <option key={n} value={n}>{n} ({c})</option>
              ))}
            </select>
            <h2>{t("Questions", "Sawal")}</h2>
            <div className="tl-row">
              {LENGTHS.map((n) => (
                <button key={n} type="button" className="tl-chip" aria-pressed={len === n} onClick={() => setLen(n)}>{n}</button>
              ))}
            </div>
            <h2>{t("Timer", "Timer")}</h2>
            <div className="tl-row">
              <button type="button" className="tl-chip" aria-pressed={timed} onClick={() => setTimed(true)}>{t("1 minute per question", "Har sawal 1 minute")}</button>
              <button type="button" className="tl-chip" aria-pressed={!timed} onClick={() => setTimed(false)}>{t("No timer", "Bina timer")}</button>
            </div>
          </div>
          <div className="tl-row">
            <button type="button" className="tl-btn" onClick={start} disabled={count === 0}>{t("Start", "Shuru karein")} ({count})</button>
            {best !== null && <span className="tl-muted">{t("Your best", "Aap ka best")}: {best}%</span>}
          </div>
          <p className="tl-muted" style={{ marginTop: 16 }}>{t("Questions come from PNA lessons and skills. For a daily habit try the", "Sawal PNA ke lessons aur skills se hain. Roz ki aadat ke liye")} <Link className="tl-link" href="/daily-challenge">{t("Daily Challenge", "Daily Challenge")}</Link>.</p>
        </>
      )}
    </main>
  );
}
