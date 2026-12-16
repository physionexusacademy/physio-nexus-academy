"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/lib/lang";
import { EXAMS, SECTIONS } from "@/lib/qbank/blueprint";
import type { QItem } from "@/lib/qbank/types";
import "./tools.css";

type Manifest = { total: number; sections: Record<string, { name: string; weight: number; count: number; topics: Record<string, number> }> };
type Stats = Record<string, [number, number]>; // question id -> [times right, times asked]
type Mode = "mock" | "section" | "weak";
const KEY = "pna-qbank-v1";
const HIST = "pna-qbank-history";

const shuffle = <T,>(a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const secOf = (id: string) => id.split("-")[0];
const read = <T,>(k: string, d: T): T => {
  try {
    const v = window.localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    window.localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

/** How many questions each section gets in a mock: by blueprint weight, capped by what the bank has, the shortfall given to sections that still have spare questions. */
function allocate(total: number, manifest: Manifest) {
  const ids = SECTIONS.map((s) => s.id);
  const want: Record<string, number> = {};
  const wsum = SECTIONS.reduce((s, x) => s + x.weight, 0);
  let given = 0;
  for (const s of SECTIONS) {
    want[s.id] = Math.min(manifest.sections[s.id]?.count ?? 0, Math.round((total * s.weight) / wsum));
    given += want[s.id];
  }
  for (let guard = 0; given < total && guard < 10000; guard++) {
    const open = ids.filter((id) => want[id] < (manifest.sections[id]?.count ?? 0));
    if (!open.length) break;
    want[open[guard % open.length]]++;
    given++;
  }
  return want;
}

export function ExamPrep() {
  const [lang] = useLang();
  const t = (en: string, ru: string) => (lang === "ur" ? ru : en);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [err, setErr] = useState(false);
  const [stats, setStats] = useState<Stats>({});
  const [hist, setHist] = useState<Array<{ exam: string; pct: number; at: number }>>([]);
  const [examId, setExamId] = useState<(typeof EXAMS)[number]["id"]>("scfhs");
  const [mode, setMode] = useState<Mode>("mock");
  const [section, setSection] = useState<string>(SECTIONS[0].id);
  const [count, setCount] = useState(20);
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [items, setItems] = useState<QItem[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<Array<number | null>>([]);
  const [left, setLeft] = useState(0);
  const [loading, setLoading] = useState(false);
  const finished = useRef(false);
  const cache = useRef<Record<string, QItem[]>>({});
  const exam = EXAMS.find((e) => e.id === examId)!;
  const instant = mode !== "mock";

  useEffect(() => {
    let live = true;
    fetch("/qbank/manifest.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Manifest) => live && setManifest(d))
      .catch(() => live && setErr(true));
    setStats(read<Stats>(KEY, {}));
    setHist(read(HIST, []));
    return () => {
      live = false;
    };
  }, []);

  const loadSections = async (ids: string[]) => {
    await Promise.all(
      ids.filter((id) => !cache.current[id]).map(async (id) => {
        const r = await fetch(`/qbank/${id}.json`);
        if (!r.ok) throw new Error(id);
        cache.current[id] = (await r.json()) as QItem[];
      }),
    );
  };

  const start = async () => {
    if (!manifest) return;
    setLoading(true);
    setErr(false);
    try {
      let chosen: QItem[] = [];
      if (mode === "mock") {
        await loadSections(SECTIONS.map((s) => s.id));
        const total = Math.min(exam.questions, manifest.total);
        const want = allocate(total, manifest);
        // one section after another (blueprint order), random inside each, so the paper reads in a sensible sequence
        chosen = SECTIONS.flatMap((s) => shuffle(cache.current[s.id]).slice(0, want[s.id]));
      } else if (mode === "section") {
        await loadSections([section]);
        chosen = shuffle(cache.current[section]).slice(0, count);
      } else {
        await loadSections(SECTIONS.map((s) => s.id));
        const all = SECTIONS.flatMap((s) => cache.current[s.id]);
        // questions answered wrongly more than rightly first, then the ones never asked
        const wrong = all.filter((q) => stats[q.id] && stats[q.id][0] < stats[q.id][1]);
        const fresh = all.filter((q) => !stats[q.id]);
        const pick = [...shuffle(wrong), ...shuffle(fresh)].slice(0, count);
        const rank = (x: QItem) => SECTIONS.findIndex((sc) => x.id.startsWith(sc.id + "-"));
        chosen = pick.sort((a, b) => rank(a) - rank(b));
      }
      if (!chosen.length) {
        setErr(true);
        return;
      }
      finished.current = false;
      setItems(chosen);
      setPicked(chosen.map(() => null));
      setI(0);
      setLeft(mode === "mock" ? Math.round((exam.minutes * 60 * chosen.length) / exam.questions) : 0);
      setPhase("run");
    } catch {
      setErr(true);
    } finally {
      setLoading(false);
    }
  };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    const next = { ...stats };
    items.forEach((q, k) => {
      if (picked[k] === null) return;
      const [ok, n] = next[q.id] ?? [0, 0];
      next[q.id] = [ok + (picked[k] === q.a ? 1 : 0), n + 1];
    });
    setStats(next);
    write(KEY, next);
    const right = items.filter((q, k) => picked[k] === q.a).length;
    if (mode === "mock") {
      const h = [...hist, { exam: examId, pct: Math.round((right / Math.max(1, items.length)) * 100), at: Date.now() }].slice(-20);
      setHist(h);
      write(HIST, h);
    }
    setPhase("done");
  };

  useEffect(() => {
    if (phase !== "run" || mode !== "mock") return;
    const id = window.setInterval(() => setLeft((l) => l - 1), 1000);
    return () => window.clearInterval(id);
  }, [phase, mode]);
  useEffect(() => {
    if (phase === "run" && mode === "mock" && left <= 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase, mode]);

  const bySection = useMemo(() => {
    const out: Record<string, { ok: number; n: number }> = {};
    for (const [id, [ok, n]] of Object.entries(stats)) {
      const s = secOf(id);
      out[s] = out[s] ?? { ok: 0, n: 0 };
      out[s].ok += ok;
      out[s].n += n;
    }
    return out;
  }, [stats]);

  const lessonLinks = (q: QItem) =>
    q.l.length > 0 && (
      <p style={{ margin: "6px 0 0" }}>
        {q.l.map(([slug, title]) => (
          <Link key={slug} className="tl-link" href={`/learn/${slug}`} style={{ display: "block" }}>
            {t("Learn with PNA Teacher:", "PNA Teacher se seekhein:")} {title}
          </Link>
        ))}
      </p>
    );

  if (phase === "run" && items[i]) {
    const q = items[i];
    const chosen = picked[i];
    const shown = instant && chosen !== null;
    return (
      <main className="tl">
        <div className="tl-row" style={{ justifyContent: "space-between" }}>
          <span className="tl-muted">{t("Question", "Sawal")} {i + 1} / {items.length} · {SECTIONS.find((sc) => q.id.startsWith(sc.id + "-"))?.name ?? ""} · {q.t}</span>
          {mode === "mock" && <b aria-live="off">{fmt(Math.max(0, left))}</b>}
        </div>
        <div className="tl-bar" aria-hidden="true"><i style={{ width: `${((i + 1) / items.length) * 100}%` }} /></div>
        <div className="tl-card" style={{ marginTop: 14 }}>
          <h2 style={{ marginTop: 0 }}>{q.q}</h2>
          {q.o.map((o, pos) => (
            <button
              key={pos}
              type="button"
              disabled={shown}
              className={"tl-opt" + (shown ? (pos === q.a ? " ok" : pos === chosen ? " bad" : "") : chosen === pos ? " on" : "")}
              aria-pressed={chosen === pos}
              onClick={() => setPicked((p) => p.map((v, k) => (k === i ? pos : v)))}
            >
              {String.fromCharCode(65 + pos)}. {o}
            </button>
          ))}
          {shown && (
            <>
              <p className="tl-muted" style={{ margin: "10px 0 0" }}><b>{chosen === q.a ? t("Correct. ", "Sahi. ") : t("Not quite. ", "Ghalat. ")}</b>{q.w}</p>
              {chosen !== q.a && lessonLinks(q)}
            </>
          )}
        </div>
        <div className="tl-row" style={{ justifyContent: "space-between" }}>
          <button type="button" className="tl-btn alt" disabled={i === 0} onClick={() => setI(i - 1)}>{t("Back", "Peeche")}</button>
          {i < items.length - 1 ? (
            <button type="button" className="tl-btn" disabled={instant && chosen === null} onClick={() => setI(i + 1)}>{chosen === null ? t("Skip", "Skip") : t("Next", "Agla")}</button>
          ) : (
            <button type="button" className="tl-btn" onClick={finish}>{t("Finish", "Khatam karein")}</button>
          )}
        </div>
        <p className="tl-muted" style={{ marginTop: 12 }}>{picked.filter((p) => p !== null).length} / {items.length} {t("answered", "jawab diye")}</p>
      </main>
    );
  }

  if (phase === "done") {
    const right = items.filter((q, k) => picked[k] === q.a).length;
    const pct = Math.round((right / Math.max(1, items.length)) * 100);
    const per: Record<string, { ok: number; n: number }> = {};
    const topics: Record<string, { ok: number; n: number; q: QItem }> = {};
    items.forEach((q, k) => {
      const s = secOf(q.id);
      per[s] = per[s] ?? { ok: 0, n: 0 };
      per[s].n++;
      topics[q.t] = topics[q.t] ?? { ok: 0, n: 0, q };
      topics[q.t].n++;
      if (picked[k] === q.a) {
        per[s].ok++;
        topics[q.t].ok++;
      }
    });
    const weak = Object.entries(topics).filter(([, v]) => v.ok < v.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    const passed = pct >= exam.pass;
    return (
      <main className="tl">
        <h1>{pct}% <span className="tl-muted" style={{ fontSize: "1rem", fontWeight: 400 }}>({right}/{items.length})</span></h1>
        {mode === "mock" && (
          <p className="tl-lead">{passed ? t(`Above the ${exam.pass}% practice target. Keep sharpening the weak topics below.`, `${exam.pass}% target se upar. Neeche ke kamzor topics par mehnat jari rakhein.`) : t(`Below the ${exam.pass}% practice target. Study the weak topics below, then try again.`, `${exam.pass}% target se neeche. Neeche ke kamzor topics parhein, phir dobara dein.`)}</p>
        )}
        <div className="tl-card">
          <h2 style={{ marginTop: 0 }}>{t("By section", "Section ke hisaab se")}</h2>
          {SECTIONS.filter((s) => per[s.id]).map((s) => (
            <p key={s.id} style={{ margin: "4px 0" }}>{s.name}: <b>{per[s.id].ok}/{per[s.id].n}</b> ({Math.round((per[s.id].ok / per[s.id].n) * 100)}%)</p>
          ))}
        </div>
        {weak.length > 0 && (
          <div className="tl-card">
            <h2 style={{ marginTop: 0 }}>{t("Weak concepts: learn them now", "Kamzor concepts: abhi seekhein")}</h2>
            {weak.slice(0, 8).map(([name, v]) => (
              <div key={name} style={{ marginBottom: 8 }}>
                <b>{name}</b> <span className="tl-muted">{v.ok}/{v.n}</span>
                {v.q.l.map(([slug, title]) => (
                  <Link key={slug} className="tl-link" href={`/learn/${slug}`} style={{ display: "block" }}>{title}</Link>
                ))}
              </div>
            ))}
          </div>
        )}
        <h2>{t("Review", "Review")}</h2>
        {items.map((q, k) => (
          <div key={q.id} className="tl-card">
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>{k + 1}. {q.q}</p>
            {q.o.map((o, pos) => (
              <div key={pos} className={"tl-opt " + (pos === q.a ? "ok" : picked[k] === pos ? "bad" : "")} style={{ cursor: "default" }}>{String.fromCharCode(65 + pos)}. {o}</div>
            ))}
            <p className="tl-muted" style={{ margin: "6px 0 0" }}>{picked[k] === null ? t("Not answered. ", "Jawab nahi diya. ") : ""}{q.w}</p>
            {picked[k] !== q.a && lessonLinks(q)}
          </div>
        ))}
        <div className="tl-row">
          <button type="button" className="tl-btn" onClick={() => setPhase("setup")}>{t("Back to exam prep", "Exam prep par wapis")}</button>
        </div>
      </main>
    );
  }

  return (
    <main className="tl">
      <h1>{t("Licensing exam prep: DHA, SCFHS and Gulf", "Licensing exam ki tayyari: DHA, SCFHS aur Gulf")}</h1>
      <p className="tl-lead">{t("A free question bank written for PNA on the official SCFHS blueprint. Practise by section, take a timed mock, and for every weak concept open the PNA Teacher lesson that teaches it.", "PNA ke liye likha gaya free question bank, SCFHS ke official blueprint par. Section ke hisaab se practice karein, timed mock dein, aur har kamzor concept ka PNA Teacher lesson kholein.")}</p>
      {err && <p className="tl-muted">{t("Could not load the questions. Please try again.", "Sawal load nahi ho sake. Dobara koshish karein.")}</p>}
      {!manifest ? (
        <p className="tl-muted">{t("Loading…", "Load ho raha hai…")}</p>
      ) : (
        <>
          <div className="tl-card">
            <h2 style={{ marginTop: 0 }}>{t("What do you want to do?", "Aap kya karna chahte hain?")}</h2>
            <div className="tl-row">
              <button type="button" className="tl-chip" aria-pressed={mode === "mock"} onClick={() => setMode("mock")}>{t("Full mock exam", "Full mock exam")}</button>
              <button type="button" className="tl-chip" aria-pressed={mode === "section"} onClick={() => setMode("section")}>{t("Practise a section", "Section practice")}</button>
              <button type="button" className="tl-chip" aria-pressed={mode === "weak"} onClick={() => setMode("weak")}>{t("Fix my weak questions", "Meri kamzor practice")}</button>
            </div>
            {mode === "mock" && (
              <>
                <h2>{t("Exam", "Exam")}</h2>
                <div className="tl-row">
                  {EXAMS.map((e) => (
                    <button key={e.id} type="button" className="tl-chip" aria-pressed={examId === e.id} onClick={() => setExamId(e.id)}>{e.name}</button>
                  ))}
                </div>
                <p className="tl-muted">{exam.questions} {t("questions", "sawal")} · {exam.minutes} {t("minutes", "minute")} · {t("practice target", "practice target")} {exam.pass}%. {exam.note} {manifest.total < exam.questions && t(`The bank has ${manifest.total} questions so far, so this mock has ${manifest.total}; it keeps growing.`, `Abhi bank mein ${manifest.total} sawal hain, is liye mock mein itne hi hain; bank barh raha hai.`)}</p>
              </>
            )}
            {mode === "section" && (
              <>
                <label className="tl-l" htmlFor="qb-sec">{t("Section", "Section")}</label>
                <select id="qb-sec" className="tl-in" value={section} onChange={(e) => setSection(e.target.value)}>
                  {SECTIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({manifest.sections[s.id]?.count ?? 0})</option>
                  ))}
                </select>
              </>
            )}
            {mode !== "mock" && (
              <>
                <h2>{t("Questions", "Sawal")}</h2>
                <div className="tl-row">
                  {[10, 20, 50].map((n) => (
                    <button key={n} type="button" className="tl-chip" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>
                  ))}
                </div>
                <p className="tl-muted">{t("You see the answer and the reason after every question, with the lesson to learn it from.", "Har sawal ke baad jawab, wajah aur seekhne ka lesson nazar aata hai.")}</p>
              </>
            )}
          </div>
          <div className="tl-row">
            <button type="button" className="tl-btn" onClick={start} disabled={loading}>{loading ? t("Loading…", "Load ho raha hai…") : t("Start", "Shuru karein")}</button>
            {hist.length > 0 && <span className="tl-muted">{t("Last mock", "Aakhri mock")}: {hist[hist.length - 1].pct}%</span>}
          </div>
          <div className="tl-card" style={{ marginTop: 16 }}>
            <h2 style={{ marginTop: 0 }}>{t("Blueprint and your progress", "Blueprint aur aap ki progress")}</h2>
            {SECTIONS.map((s) => {
              const b = bySection[s.id];
              return (
                <p key={s.id} style={{ margin: "4px 0" }}>
                  {s.name} <span className="tl-muted">· {s.weight}% · {manifest.sections[s.id]?.count ?? 0} {t("questions", "sawal")}</span>
                  {b && b.n > 0 && <b> · {Math.round((b.ok / b.n) * 100)}% ({b.n})</b>}
                </p>
              );
            })}
            <p className="tl-muted">{t("Weights follow the published SCFHS blueprint. Questions are original, written for PNA; they are not real exam questions. Progress is saved only in this browser.", "Weights SCFHS ke published blueprint ke mutabiq hain. Sawal original hain, PNA ke liye likhe gaye hain; asli exam ke sawal nahi. Progress sirf is browser mein save hoti hai.")}</p>
          </div>
        </>
      )}
    </main>
  );
}
