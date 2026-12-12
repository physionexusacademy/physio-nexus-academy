"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLang } from "@/lib/lang";
import "./tools.css";

type Kind = "learn" | "practise" | "skills" | "review";
type Task = { kind: Kind; en: string; ur: string; href: string; min: number };
type Goal = { id: string; en: string; ur: string; blurb: { en: string; ur: string }; weeks: { en: string; ur: string; learn: Task[]; skills: Task[] }[] };

const L = (en: string, ur: string, href: string, min: number): Task => ({ kind: "learn", en, ur, href, min });
const S = (en: string, ur: string, href: string, min: number): Task => ({ kind: "skills", en, ur, href, min });

/** Every href is an existing page of the site. */
const GOALS: Goal[] = [
  {
    id: "dpt", en: "DPT university exams", ur: "DPT university exams",
    blurb: { en: "Core subjects in order, with MCQ practice every week.", ur: "Core subjects tarteeb se, har hafte MCQ practice ke saath." },
    weeks: [
      { en: "Anatomy and kinesiology foundations", ur: "Anatomy aur kinesiology ki buniyad", learn: [L("PNA Academia: Year 1 anatomy and kinesiology lectures", "PNA Academia: Year 1 anatomy aur kinesiology lectures", "/academia", 40), L("3D Body Explorer: find each structure", "3D Body Explorer: har structure dhoondein", "/anatomy-explorer", 20)], skills: [S("Clinical skills: goniometry and MMT", "Clinical skills: goniometry aur MMT", "/skills", 25)] },
      { en: "Physiology and biochemistry", ur: "Physiology aur biochemistry", learn: [L("PNA Academia: physiology and biochemistry lectures", "PNA Academia: physiology aur biochemistry lectures", "/academia", 40), L("PNA Teacher: hard concepts step by step", "PNA Teacher: mushkil concepts qadam ba qadam", "/learn", 25)], skills: [S("Skills lab: vital signs", "Skills lab: vital signs", "/skills", 25)] },
      { en: "Musculoskeletal conditions and tests", ur: "Musculoskeletal conditions aur tests", learn: [L("Conditions and treatment guides", "Conditions aur treatment guides", "/conditions", 35), L("MSK special tests: how to perform and read", "MSK special tests: karna aur parhna", "/msk-special-tests", 25)], skills: [S("Manual therapy techniques", "Manual therapy techniques", "/manual-therapy", 25)] },
      { en: "Neuro, cardiopulmonary and clinical reasoning", ur: "Neuro, cardiopulmonary aur clinical reasoning", learn: [L("PNA Academia: Years 3 to 5 core courses", "PNA Academia: Year 3 se 5 core courses", "/academia", 40), L("PNA Teacher lessons on neuro and cardiopulmonary topics", "PNA Teacher: neuro aur cardiopulmonary lessons", "/learn", 25)], skills: [S("Virtual Patient: examine, diagnose, get scored", "Virtual Patient: muaina, tashkhees, score", "/virtual-patient", 30)] },
    ],
  },
  {
    id: "licence", en: "Licensing and job interviews", ur: "Licensing aur job interviews",
    blurb: { en: "Clinical reasoning, assessment and safety first.", ur: "Clinical reasoning, assessment aur safety pehle." },
    weeks: [
      { en: "Assessment and red flags", ur: "Assessment aur red flags", learn: [L("Symptom checker: patterns and red flags", "Symptom checker: patterns aur red flags", "/symptom-checker", 20), L("Conditions: assessment to treatment", "Conditions: assessment se treatment tak", "/conditions", 35)], skills: [S("Skills lab: neuro exam", "Skills lab: neuro exam", "/skills", 25)] },
      { en: "Special tests and imaging", ur: "Special tests aur imaging", learn: [L("MSK special tests", "MSK special tests", "/msk-special-tests", 30), L("PNA Teacher: imaging and reports", "PNA Teacher: imaging aur reports", "/learn", 25)], skills: [S("Virtual Patient cases", "Virtual Patient cases", "/virtual-patient", 30)] },
      { en: "Treatment planning", ur: "Treatment planning", learn: [L("Manual therapy techniques and dosage", "Manual therapy techniques aur dosage", "/manual-therapy", 35), L("Exercise therapy: build a programme", "Exercise therapy: programme banayein", "/exercise-builder", 25)], skills: [S("Virtual Patient: treat and review", "Virtual Patient: treat aur review", "/virtual-patient", 30)] },
    ],
  },
  {
    id: "clinic", en: "Better clinical practice", ur: "Behtar clinical practice",
    blurb: { en: "Practical skills you can use with tomorrow's patients.", ur: "Practical skills jo kal ke mareezon par kaam aayen." },
    weeks: [
      { en: "Examination skills", ur: "Examination skills", learn: [L("MSK special tests", "MSK special tests", "/msk-special-tests", 30)], skills: [S("Skills lab: palpation and measurement", "Skills lab: palpation aur measurement", "/skills", 30)] },
      { en: "Hands-on treatment", ur: "Hands-on treatment", learn: [L("Manual therapy: technique, dosage, safety", "Manual therapy: technique, dosage, safety", "/manual-therapy", 35)], skills: [S("Virtual Patient practice", "Virtual Patient practice", "/virtual-patient", 30)] },
      { en: "Exercise prescription", ur: "Exercise prescription", learn: [L("Exercise Programme Builder", "Exercise Programme Builder", "/exercise-builder", 30)], skills: [S("RehabVerse 3D exercise library", "RehabVerse 3D exercise library", "/rehabverse", 20)] },
    ],
  },
  {
    id: "research", en: "Research and thesis", ur: "Research aur thesis",
    blurb: { en: "Evidence, statistics and critical appraisal.", ur: "Evidence, statistics aur critical appraisal." },
    weeks: [
      { en: "Reading and appraising evidence", ur: "Evidence parhna aur parkhna", learn: [L("Research hub", "Research hub", "/research", 30), L("PNA Teacher: research and evidence lessons", "PNA Teacher: research aur evidence lessons", "/learn", 30)], skills: [] },
      { en: "Methods and statistics", ur: "Methods aur statistics", learn: [L("PNA Academia: research methods and biostatistics", "PNA Academia: research methods aur biostatistics", "/academia", 40)], skills: [] },
    ],
  },
];

const DAY = { en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ur: ["Peer", "Mangal", "Budh", "Jumerat", "Jumma", "Hafta", "Itwar"] };
const WEEKS = [2, 4, 8, 12];
const MINS = [20, 30, 45, 60, 90];
const DAYS = [3, 4, 5, 6, 7];
const KEY = "pna-study-plan-v1";

type Slot = { id: string; day: number; tasks: Task[] };
type Week = { n: number; theme: { en: string; ur: string }; slots: Slot[] };

/** Deterministic: same answers, same plan. Each day = one main task + (if time allows) a practice or review task, never over the daily minutes. */
function build(goal: Goal, weeks: number, mins: number, days: number): Week[] {
  const dayIdx = [0, 2, 4, 1, 3, 5, 6].slice(0, days).sort((a, b) => a - b);
  const out: Week[] = [];
  for (let w = 0; w < weeks; w++) {
    const th = goal.weeks[w % goal.weeks.length];
    const slots: Slot[] = [];
    dayIdx.forEach((d, k) => {
      const tasks: Task[] = [];
      let used = 0;
      const add = (t: Task) => {
        const min = Math.min(t.min, Math.max(10, mins - used));
        if (used + min <= mins) {
          tasks.push({ ...t, min });
          used += min;
        }
      };
      const last = k === dayIdx.length - 1;
      if (last) {
        add({ kind: "practise", en: "Mock exam: this week's topics", ur: "Mock exam: is hafte ke topics", href: "/mock-exam", min: Math.min(30, mins) });
        add({ kind: "review", en: "Flashcard review (spaced repetition)", ur: "Flashcard review (spaced repetition)", href: "/learn/review", min: 15 });
      } else if (k % 3 === 2 && th.skills.length) {
        add(th.skills[(w + k) % th.skills.length]);
        add({ kind: "practise", en: "Daily Challenge: 5 questions", ur: "Daily Challenge: 5 sawal", href: "/daily-challenge", min: 10 });
      } else {
        add(th.learn[(w + k) % th.learn.length]);
        if (th.learn.length > 1 && mins >= 60) add(th.learn[(w + k + 1) % th.learn.length]);
        add({ kind: "review", en: "Quick review: flashcards", ur: "Jaldi review: flashcards", href: "/learn/review", min: 10 });
      }
      slots.push({ id: `${w}-${d}`, day: d, tasks });
    });
    out.push({ n: w + 1, theme: { en: th.en, ur: th.ur }, slots });
  }
  return out;
}

export function StudyPlan() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const t = (en: string, u: string) => (ur ? u : en);
  const [goalId, setGoalId] = useState("dpt");
  const [weeks, setWeeks] = useState(4);
  const [mins, setMins] = useState(45);
  const [days, setDays] = useState(5);
  const [made, setMade] = useState(false);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const s = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
      if (s && GOALS.some((g) => g.id === s.goalId)) {
        setGoalId(s.goalId);
        setWeeks(WEEKS.includes(s.weeks) ? s.weeks : 4);
        setMins(MINS.includes(s.mins) ? s.mins : 45);
        setDays(DAYS.includes(s.days) ? s.days : 5);
        setDone(s.done && typeof s.done === "object" ? s.done : {});
        setMade(true);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (!made) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ goalId, weeks, mins, days, done }));
    } catch {}
  }, [made, goalId, weeks, mins, days, done]);

  const goal = GOALS.find((g) => g.id === goalId) ?? GOALS[0];
  const plan = useMemo(() => build(goal, weeks, mins, days), [goal, weeks, mins, days]);
  const total = plan.reduce((a, w) => a + w.slots.reduce((b, s) => b + s.tasks.length, 0), 0);
  const ticked = plan.reduce((a, w) => a + w.slots.reduce((b, s) => b + s.tasks.filter((_, k) => done[`${s.id}:${k}`]).length, 0), 0);
  const hours = Math.round((plan.reduce((a, w) => a + w.slots.reduce((b, s) => b + s.tasks.reduce((c, x) => c + x.min, 0), 0), 0) / 60) * 10) / 10;

  return (
    <main className="tl">
      <h1>{t("Your personal study plan", "Aap ka apna study plan")}</h1>
      <p className="tl-lead">{t("Answer four quick questions. You get a day-by-day plan made from real PNA lessons, skills practice, mock exams and revision. Tick tasks off as you go; your progress stays on this device.", "Chaar chhote sawalon ke jawab dein. Aap ko din ba din ka plan milega: asli PNA lessons, skills practice, mock exams aur revision. Kaam tick karte jayen; progress is device par mehfooz rehti hai.")}</p>

      <div className="tl-card">
        <h2 style={{ marginTop: 0 }}>{t("1. My goal", "1. Mera maqsad")}</h2>
        <div className="tl-row">
          {GOALS.map((g) => (
            <button key={g.id} type="button" className="tl-chip" aria-pressed={goalId === g.id} onClick={() => setGoalId(g.id)}>{ur ? g.ur : g.en}</button>
          ))}
        </div>
        <p className="tl-muted">{ur ? goal.blurb.ur : goal.blurb.en}</p>
        <h2>{t("2. How many weeks", "2. Kitne hafte")}</h2>
        <div className="tl-row">
          {WEEKS.map((n) => (
            <button key={n} type="button" className="tl-chip" aria-pressed={weeks === n} onClick={() => setWeeks(n)}>{n}</button>
          ))}
        </div>
        <h2>{t("3. Minutes per study day", "3. Har din kitne minute")}</h2>
        <div className="tl-row">
          {MINS.map((n) => (
            <button key={n} type="button" className="tl-chip" aria-pressed={mins === n} onClick={() => setMins(n)}>{n}</button>
          ))}
        </div>
        <h2>{t("4. Study days per week", "4. Hafte mein kitne din")}</h2>
        <div className="tl-row">
          {DAYS.map((n) => (
            <button key={n} type="button" className="tl-chip" aria-pressed={days === n} onClick={() => setDays(n)}>{n}</button>
          ))}
        </div>
        <div className="tl-row" style={{ marginTop: 16 }}>
          <button type="button" className="tl-btn" onClick={() => { setMade(true); setDone({}); }}>{made ? t("Rebuild plan (clears ticks)", "Plan dobara banayein (ticks mit jayenge)") : t("Make my plan", "Mera plan banayein")}</button>
        </div>
      </div>

      {made && (
        <>
          <div className="tl-card">
            <div className="tl-row" style={{ justifyContent: "space-between" }}>
              <b>{ticked} / {total} {t("done", "mukammal")}</b>
              <span className="tl-muted">≈ {hours} {t("hours in total", "ghante kul")}</span>
            </div>
            <div className="tl-bar" style={{ marginTop: 8 }}><i style={{ width: `${total ? (ticked / total) * 100 : 0}%` }} /></div>
          </div>
          {plan.map((w) => (
            <section key={w.n} className="tl-card">
              <h2 style={{ marginTop: 0 }}>{t("Week", "Hafta")} {w.n}: {ur ? w.theme.ur : w.theme.en}</h2>
              {w.slots.map((s) => (
                <div key={s.id} style={{ margin: "0 0 10px" }}>
                  <b>{DAY[ur ? "ur" : "en"][s.day]}</b>
                  {s.tasks.map((task, k) => {
                    const id = `${s.id}:${k}`;
                    return (
                      <label key={id} className="tl-row" style={{ gap: 10, padding: "6px 0", cursor: "pointer", flexWrap: "nowrap", alignItems: "flex-start" }}>
                        <input type="checkbox" checked={!!done[id]} onChange={() => setDone((d) => ({ ...d, [id]: !d[id] }))} style={{ width: 20, height: 20, marginTop: 2 }} />
                        <span className={done[id] ? "tl-done" : ""}>
                          <Link className="tl-link" href={task.href}>{ur ? task.ur : task.en}</Link> <span className="tl-muted">· {task.min} min</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              ))}
            </section>
          ))}
          <p className="tl-muted">{t("Tip: after each week, take a", "Tip: har hafte ke baad")} <Link className="tl-link" href="/mock-exam">{t("mock exam", "mock exam")}</Link> {t("and revise the weak topics it shows.", "dein aur jo topics kamzor nikalen unhein dohrayein.")}</p>
        </>
      )}
    </main>
  );
}
