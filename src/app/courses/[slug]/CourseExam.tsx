"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hasStudentSession } from "@/lib/student/outbox";

type Q = { q: string; options: string[] };
type Review = { correct: boolean; right: number; why: string };
type Cert = { certificate_id: string; participant_name: string; issued_at: string; course_title: string };
type Result = { correct: number; total: number; percent: number; passed: boolean; passPercent: number; review: Review[]; certificate?: Cert; error?: string };

export function CourseExam({ slug, title }: { slug: string; title: string }) {
  const [phase, setPhase] = useState<"idle" | "loading" | "run" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [qs, setQs] = useState<Q[]>([]);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(30);
  const [secs, setSecs] = useState(30);
  const [result, setResult] = useState<Result | null>(null);
  const [name, setName] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [earned, setEarned] = useState<Cert | null>(null);
  const [fixedName, setFixedName] = useState(false);
  const ticket = useRef("");
  const answers = useRef<(number | null)[]>([]);
  const picked = useRef<number | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    const on = hasStudentSession();
    setSignedIn(on);
    if (!on) return;
    fetch("/api/courses/mine", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { certificates?: (Cert & { course_slug: string })[]; name?: string }) => {
        setEarned(j.certificates?.find((c) => c.course_slug === slug) ?? null);
        if (j.name && j.name.length >= 2) { setName(j.name); setFixedName(true); }
      })
      .catch(() => {});
  }, [slug]);

  const submit = useCallback(async (nm: string) => {
    setPhase("sending"); setErr("");
    try {
      const r = await fetch("/api/courses/exam/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, ticket: ticket.current, answers: answers.current, name: nm }) });
      const j = (await r.json()) as Result;
      if (!r.ok) { setErr(j.error ?? "Something went wrong."); setPhase("done"); setResult(null); return; }
      setResult(j); setPhase("done");
    } catch { setErr("No connection. Please try again."); setPhase("done"); }
  }, [slug]);

  const next = useCallback(() => {
    answers.current[idx] = picked.current;
    picked.current = null;
    if (idx + 1 >= qs.length) { void submit(name); return; }
    setIdx(idx + 1); setLeft(secs);
  }, [idx, qs.length, secs, submit, name]);

  useEffect(() => {
    if (phase !== "run") return;
    if (left <= 0) { next(); return; }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, next]);

  async function start() {
    setPhase("loading"); setErr(""); setResult(null);
    try {
      const r = await fetch("/api/courses/exam/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? "Could not start."); setPhase("idle"); return; }
      ticket.current = j.ticket; answers.current = []; picked.current = null;
      setQs(j.questions); setSecs(j.secondsPerQuestion); setLeft(j.secondsPerQuestion); setIdx(0); setPhase("run");
    } catch { setErr("No connection. Please try again."); setPhase("idle"); }
  }

  if (phase === "run") {
    const q = qs[idx];
    return (
      <section aria-live="polite">
        <div className="cc-top"><span>Question {idx + 1} of {qs.length}</span><span>{left}s</span></div>
        <div className={`cc-bar${left <= 8 ? " low" : ""}`}><i style={{ width: `${(left / secs) * 100}%` }} /></div>
        <p className="cc-q">{q.q}</p>
        {q.options.map((o, i) => (
          <button key={i} type="button" className="cc-opt" aria-pressed={picked.current === i} onClick={() => { picked.current = i; force((n) => n + 1); }}>{o}</button>
        ))}
        <p style={{ marginTop: 16 }}><button type="button" className="cc-btn" onClick={next}>{idx + 1 >= qs.length ? "Finish exam" : "Next question"}</button></p>
      </section>
    );
  }

  if (phase === "done" && result) {
    return (
      <section aria-live="polite">
        <p className="cc-q">{result.passed ? "Congratulations, you passed!" : "Not passed this time"} — {result.correct}/{result.total} ({result.percent}%)</p>
        <p className="cc-lead">Pass mark: {result.passPercent}%.</p>
        {result.certificate && <Certificate cert={result.certificate} />}
        {result.error && <p role="alert" style={{ color: "#c0392b" }}>{result.error}</p>}
        <p style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
          {!result.passed && <button type="button" className="cc-btn" onClick={start}>Try again</button>}
          {result.certificate && <button type="button" className="cc-btn" onClick={() => window.print()}>Print or save as PDF</button>}
        </p>
        <h3 className="cc-q" style={{ marginTop: 24 }}>Review</h3>
        {result.review.map((r, i) => (
          <div key={i} className="cc-rev" data-ok={r.correct ? "1" : "0"}>
            <b>{i + 1}. {r.correct ? "Correct" : "Incorrect"}</b> — {qs[i]?.q}<br />
            <span>Right answer: {qs[i]?.options[r.right]}. {r.why}</span>
          </div>
        ))}
      </section>
    );
  }

  if (earned) {
    return (
      <section>
        <p className="cc-lead"><b>You have already earned this certificate.</b> It is saved to your account, so you can open it here any time.</p>
        <Certificate cert={earned} />
        <p style={{ marginTop: 16 }}><button type="button" className="cc-btn" onClick={() => window.print()}>Print or save as PDF</button></p>
      </section>
    );
  }

  return (
    <section>
      {signedIn === false && <p className="cc-lead"><a href="/account?m=login">Sign in</a> or <a href="/account?m=register">create a free account</a> first, then come back and start the exam.</p>}
      <div className="cc-rules">
        {fixedName ? (
          <>
            <span><b>Name on the certificate:</b> {name}</span>
            <span>This is the name on your My PNA account. To change it, update your account name before the exam.</span>
          </>
        ) : (
          <>
            <label htmlFor="cc-name"><b>Your full name as it should appear on the certificate</b></label>
            <input id="cc-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
            <span>Your account has no name saved, so type it here. Check the spelling. A certificate cannot be edited after it is issued.</span>
          </>
        )}
      </div>
      {err && <p role="alert" style={{ color: "#c0392b" }}>{err}</p>}
      <p><button type="button" className="cc-btn" onClick={start} disabled={phase === "loading" || phase === "sending" || signedIn === false || name.trim().length < 2}>{phase === "loading" ? "Starting…" : phase === "sending" ? "Checking…" : `Start the ${title} exam`}</button></p>
    </section>
  );
}

function Certificate({ cert }: { cert: Cert }) {
  const date = new Date(cert.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="cc-cert">
      <p className="cc-kicker">Physio Nexus Academy</p>
      <h2>CERTIFICATE OF COMPLETION</h2>
      <p>This certificate is proudly presented to</p>
      <div className="nm">{cert.participant_name}</div>
      <p>for completing the PNA online course and passing its exam</p>
      <p style={{ fontSize: 22, fontWeight: 800 }}>{cert.course_title}</p>
      <p>Issued on {date}</p>
      <p className="id">Certificate ID: {cert.certificate_id}</p>
      <p style={{ fontSize: 13 }}>Verify at physionexusacademy.com/verify?id={cert.certificate_id}</p>
    </div>
  );
}
