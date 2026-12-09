"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookOpenCheck,
  ExternalLink,
  Flame,
  Layers,
  MessageCircle,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type { BiText, TeacherBeat, TeacherLang, TeacherLesson, TeacherLessonMeta } from "@/lib/teacher/types";
import {
  clearLessonSession,
  completeTeacherLesson,
  getTeacherLang,
  getTeacherProfile,
  lessonXp,
  loadLessonSession,
  saveLessonSession,
  setTeacherLang,
} from "@/lib/teacher/progress";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";
import { TeacherWidget } from "./widgets";
import { SortActivity } from "./SortActivity";
import { unlockAudio } from "@/lib/speech/voices";
import { useSpeech } from "./useSpeech";
import {
  Chip,
  LangToggle,
  ProgressRing,
  RichText,
  StudentBubble,
  TeacherAvatar,
  TeacherBubble,
  TypingBubble,
  pick,
  plainText,
  t,
  type BubbleTone,
} from "./ui";
import { motionReduced } from "@/lib/motion";

type Entry =
  | { k: "intro" }
  | { k: "beat"; i: number }
  | { k: "simpler"; i: number }
  | { k: "hint"; i: number }
  | { k: "student"; text: BiText }
  | { k: "feedback"; i: number; o: number }
  | { k: "sortDone"; i: number; correct: number; total: number }
  | { k: "revealed"; i: number }
  | { k: "end" };

type Session = { v: 1; log: Entry[]; attempts: Record<string, number[]> };

const VOICE_KEY = "pna-teacher-voice-v1";

/** Skills Lab 3D demonstrations inside a lesson: loaded only when a demo beat appears. */
const LessonDemo = dynamic(() => import("@/components/skills/Demo3D").then((module) => module.Demo3D), {
  ssr: false,
  loading: () => <div className="flex aspect-[4/3] w-full items-center justify-center rounded-3xl border border-slate-200 bg-[#e8eef3] text-sm font-bold text-navy-800 sm:aspect-[16/10]" role="status">Preparing the 3D patient…</div>,
});

const acknowledgements: BiText[] = [
  { en: "Got it 👍", ur: "Samajh gaya 👍" },
  { en: "Makes sense — next", ur: "Theek hai — aage" },
  { en: "Okay, keep going", ur: "Acha, jaari rakhein" },
  { en: "Clear! Next ➜", ur: "Wazeh hai! Aage ➜" },
];

const beatLabels: Partial<Record<TeacherBeat["type"], { tone: BubbleTone; label: BiText }>> = {
  analogy: { tone: "analogy", label: { en: "💡 Think of it like this", ur: "💡 Aise sochiye" } },
  memory: { tone: "memory", label: { en: "🧠 Memory trick", ur: "🧠 Yaad rakhne ka tareeqa" } },
  mistake: { tone: "mistake", label: { en: "⚠️ Common mistake", ur: "⚠️ Aam ghalti" } },
  clinic: { tone: "clinic", label: { en: "🩺 In the clinic", ur: "🩺 Clinic mein" } },
  check: { tone: "check", label: { en: "❓ Quick check", ur: "❓ Chhota sa sawal" } },
  try: { tone: "try", label: { en: "✋ Try it yourself", ur: "✋ Khud try karein" } },
  widget: { tone: "plain", label: { en: "🔬 See it for yourself", ur: "🔬 Khud dekhein" } },
  sort: { tone: "plain", label: { en: "🧩 Sorting game", ur: "🧩 Sorting game" } },
  compare: { tone: "plain", label: { en: "📊 Side by side", ur: "📊 Aamne saamne" } },
  safety: { tone: "safety", label: { en: "🛑 Safety first", ur: "🛑 Pehle safety" } },
  evidence: { tone: "evidence", label: { en: "🔬 What the evidence says", ur: "🔬 Evidence kya kehti hai" } },
  steps: { tone: "plain", label: { en: "🪜 Step by step", ur: "🪜 Qadam ba qadam" } },
  case: { tone: "clinic", label: { en: "🧑‍⚕️ Meet the patient", ur: "🧑‍⚕️ Patient se milein" } },
  reveal: { tone: "check", label: { en: "🧠 Think first", ur: "🧠 Pehle khud sochiye" } },
};

function freshSession(): Session {
  return { v: 1, log: [{ k: "intro" }], attempts: {} };
}

function isSession(value: unknown): value is Session {
  const session = value as Session | null;
  return Boolean(session && session.v === 1 && Array.isArray(session.log) && session.log.length > 0 && typeof session.attempts === "object");
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && motionReduced();
}

/**
 * Lesson bodies live in static files (/teacher-data/lessons/<slug>.json) so they
 * stay out of the Cloudflare Worker bundle. The greeting renders immediately on
 * the server; the conversation starts as soon as the file arrives.
 */
export function LessonPlayer({ meta }: { meta: TeacherLessonMeta }) {
  const [lesson, setLesson] = useState<TeacherLesson | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetch(`/teacher-data/lessons/${encodeURIComponent(meta.slug)}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<TeacherLesson>;
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.beats)) setLesson(data);
        else if (!cancelled) setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [meta.slug, attempt]);

  if (lesson) return <LessonConversation lesson={lesson} nextLesson={meta.next} />;

  return (
    <div className="pna-console mx-auto w-full max-w-3xl" data-pna-teacher-lesson={meta.slug} aria-busy={!failed}>
      <div className="space-y-4">
        <TeacherBubble>
          <RichText text={`Hello! 👋\nToday's concept: **${meta.title}**\n${meta.goal.en}`} />
        </TeacherBubble>
      </div>
      <div className="mt-5 flex min-h-11 flex-wrap items-center gap-2 pl-10 sm:pl-[3.25rem]">
        {failed ? (
          <>
            <p className="w-full text-sm font-semibold text-amber-800">The lesson couldn&apos;t load — please check your connection.</p>
            <Chip onClick={() => setAttempt((value) => value + 1)}>Try again</Chip>
          </>
        ) : (
          <Chip onClick={() => undefined} disabled>
            Preparing your lesson…
          </Chip>
        )}
      </div>
    </div>
  );
}

function LessonConversation({
  lesson,
  nextLesson,
}: {
  lesson: TeacherLesson;
  nextLesson: { slug: string; title: string; href?: string } | null;
}) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session>(freshSession);
  const [lang, setLang] = useState<TeacherLang>("en");
  const [name, setName] = useState("");
  const [typing, setTyping] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [pathSlug, setPathSlug] = useState<string | null>(null);
  const [completion, setCompletion] = useState<ReturnType<typeof completeTeacherLesson> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userActed = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  // The recorded voice of this lesson (English and Roman Urdu); the buttons appear only when the lesson has a recording in the language shown.
  const speech = useSpeech(`lesson-${lesson.slug}`);
  const canListen = speech.has(lang === "ur" ? "ur" : "en");
  const { beats } = lesson;

  useEffect(() => {
    setLang(getTeacherLang());
    setName(getTeacherProfile()?.name ?? "");
    const saved = loadLessonSession<Session>(lesson.slug);
    if (isSession(saved)) setSession(saved);
    try {
      setVoiceOn(window.localStorage.getItem(VOICE_KEY) === "on");
      const path = new URLSearchParams(window.location.search).get("path");
      if (path && /^[a-z0-9-]+$/.test(path)) setPathSlug(path);
    } catch {
      /* ignore */
    }
    setReady(true);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [lesson.slug]);

  useEffect(() => {
    if (ready) saveLessonSession(lesson.slug, session);
  }, [ready, lesson.slug, session]);

  // "Jump to the latest message" appears when the newest message is out of sight
  useEffect(() => {
    const target = bottomRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setAtBottom(entry.isIntersecting), { rootMargin: "0px 0px 140px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    if (!userActed.current) return;
    bottomRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "end" });
  }, [session.log.length, typing]);

  const lastBeat = useMemo(
    () => session.log.reduce((max, entry) => (entry.k === "beat" ? Math.max(max, entry.i) : max), -1),
    [session.log],
  );
  const ended = session.log.some((entry) => entry.k === "end");
  const checkIndexes = useMemo(() => beats.flatMap((beat, index) => (beat.type === "check" ? [index] : [])), [beats]);
  const firstTryCorrect = checkIndexes.filter((index) => {
    const tries = session.attempts[String(index)];
    const beat = beats[index];
    return beat.type === "check" && tries?.length ? Boolean(beat.options[tries[0]]?.correct) : false;
  }).length;

  // consecutive checks answered right at the first try, counted back from the latest answered check
  const streak = useMemo(() => {
    let run = 0;
    for (const index of checkIndexes) {
      const tries = session.attempts[String(index)];
      if (!tries?.length) break;
      const beat = beats[index];
      if (beat.type === "check" && beat.options[tries[0]]?.correct) run += 1;
      else run = 0;
    }
    return run;
  }, [beats, checkIndexes, session.attempts]);

  const entryText = useCallback(
    (entry: Entry): string => {
      const greeting = t(lang, `Hello${name ? " " + name : ""}!`, `Assalam-o-Alaikum${name ? " " + name : ""}!`);
      switch (entry.k) {
        case "intro":
          return `${greeting} ${lesson.title}. ${pick(lesson.goal, lang)}`;
        case "beat": {
          const beat = beats[entry.i];
          if (!beat) return "";
          if (beat.type === "widget" || beat.type === "demo") return pick(beat.intro, lang);
          if (beat.type === "check") return pick(beat.question, lang);
          if (beat.type === "figure") return pick(beat.caption, lang);
          if (beat.type === "try") return `${pick(beat.title, lang)}. ${beat.steps.map((step) => pick(step, lang)).join(". ")}. ${pick(beat.ask, lang)}`;
          if (beat.type === "sort") return pick(beat.prompt, lang);
          if (beat.type === "compare") return pick(beat.title, lang);
          if (beat.type === "steps")
            return `${pick(beat.title, lang)}. ${beat.steps.map((step, index) => lang === "ur" && step.detailUr ? `Qadam ${index + 1}: ${step.titleUr}. ${step.detailUr}` : `Step ${index + 1}: ${step.title}. ${step.detail}`).join(" ")}`;
          if (beat.type === "case") return `${beat.patient} ${beat.assessment} ${beat.treatment} ${beat.reassess}`;
          if (beat.type === "reveal") return pick(beat.question, lang);
          return pick(beat.text, lang);
        }
        case "simpler": {
          const beat = beats[entry.i];
          return beat && (beat.type === "say" || beat.type === "analogy") && beat.simpler ? pick(beat.simpler, lang) : "";
        }
        case "hint": {
          const beat = beats[entry.i];
          return beat?.type === "check" && beat.hint ? pick(beat.hint, lang) : "";
        }
        case "feedback": {
          const beat = beats[entry.i];
          if (beat?.type === "check" || beat?.type === "try") return pick(beat.options[entry.o].feedback, lang);
          return "";
        }
        case "revealed": {
          const beat = beats[entry.i];
          return beat?.type === "reveal" ? pick(beat.answer, lang) : "";
        }
        default:
          return "";
      }
    },
    [beats, lang, lesson.goal, lesson.title, name],
  );

  function respond(student: BiText | null, teacher: Entry[], update?: (session: Session) => Session) {
    if (typing) return;
    userActed.current = true;
    speech.stop();
    setSession((current) => {
      const withStudent = student ? { ...current, log: [...current.log, { k: "student", text: student } as Entry] } : current;
      return update ? update(withStudent) : withStudent;
    });
    const delay = prefersReducedMotion() ? 0 : 520 + Math.floor(Math.random() * 380);
    setTyping(true);
    timer.current = setTimeout(() => {
      setSession((current) => ({ ...current, log: [...current.log, ...teacher] }));
      setTyping(false);
      const last = teacher[teacher.length - 1];
      if (voiceOn && canListen && last) {
        const text = plainText(entryText(last));
        if (text) speech.speak("auto-" + Date.now(), text, lang);
      }
    }, delay);
  }

  function next() {
    if (lastBeat >= beats.length - 1) {
      const result = completeTeacherLesson({
        slug: lesson.slug,
        title: lesson.title,
        firstTryCorrect,
        checks: checkIndexes.length,
        flashcardIds: lesson.flashcards.map((card) => card.id),
      });
      setCompletion(result);
      respond({ en: "Finish the lesson 🎉", ur: "Lesson mukammal karein 🎉" }, [{ k: "end" }]);
      return;
    }
    const beat = beats[lastBeat];
    const ack =
      beat?.type === "widget" || beat?.type === "demo"
        ? { en: "I've explored it — next", ur: "Dekh liya — aage chalein" }
        : acknowledgements[Math.max(0, lastBeat) % acknowledgements.length];
    respond(ack, [{ k: "beat", i: lastBeat + 1 }]);
  }

  function restart() {
    if (timer.current) clearTimeout(timer.current);
    speech.stop();
    clearLessonSession(lesson.slug);
    setTyping(false);
    setCompletion(null);
    setSession(freshSession());
    userActed.current = false;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function changeLang(value: TeacherLang) {
    setLang(value);
    setTeacherLang(value);
    if (value === "ur") speech.stop();
  }

  function toggleVoice() {
    const value = !voiceOn;
    if (value) unlockAudio(); // from the tap: the only moment a browser lets sound start
    setVoiceOn(value);
    try {
      window.localStorage.setItem(VOICE_KEY, value ? "on" : "off");
    } catch {
      /* ignore */
    }
    if (!value) speech.stop();
  }

  const hasEntry = (kind: Entry["k"], index: number) =>
    session.log.some((entry) => entry.k === kind && "i" in entry && entry.i === index);

  function isResolved(index: number): boolean {
    const beat = beats[index];
    if (!beat) return true;
    if (beat.type === "check") {
      const correct = beat.options.findIndex((option) => option.correct);
      return (session.attempts[String(index)] ?? []).includes(correct);
    }
    if (beat.type === "try") return hasEntry("feedback", index);
    if (beat.type === "sort") return hasEntry("sortDone", index);
    if (beat.type === "reveal") return hasEntry("revealed", index);
    return true;
  }

  function renderBeat(beat: TeacherBeat, index: number, key: string) {
    const meta = beatLabels[beat.type];
    const label = meta ? pick(meta.label, lang) : undefined;
    const tone = meta?.tone ?? "plain";
    const listen = canListen ? () => speech.toggle(key, plainText(entryText({ k: "beat", i: index })), lang) : undefined;
    const common = { label, tone, onListen: listen, listening: speech.speakingId === key };

    switch (beat.type) {
      case "say":
      case "analogy":
      case "memory":
      case "mistake":
      case "clinic":
      case "safety":
      case "evidence":
        return (
          <TeacherBubble key={key} {...common}>
            <RichText text={pick(beat.text, lang)} />
          </TeacherBubble>
        );
      case "figure":
        return (
          <figure key={key} className="my-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={beat.src} width={beat.w} height={beat.h} loading="lazy" decoding="async" alt={plainText(pick(beat.caption, "en"))} className="mx-auto h-auto w-full max-w-[760px]" />
            <figcaption className="px-3 py-2 text-sm text-slate-600">{pick(beat.caption, lang)}</figcaption>
          </figure>
        );
      case "check":
        return (
          <TeacherBubble key={key} {...common}>
            <p className="font-bold text-navy-800">
              <RichText text={pick(beat.question, lang)} />
            </p>
            {!isResolved(index) ? (
              <p className="mt-1 text-sm text-slate-500">{t(lang, "Pick your answer below 👇", "Neeche se jawab chunein 👇")}</p>
            ) : null}
          </TeacherBubble>
        );
      case "try":
        return (
          <TeacherBubble key={key} {...common}>
            <p className="font-bold text-navy-800">{pick(beat.title, lang)}</p>
            <ol className="mt-2 space-y-1.5">
              {beat.steps.map((step, stepIndex) => (
                <li key={step.en} className="flex gap-2.5">
                  <span className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-emerald-200 text-xs font-extrabold text-emerald-900">
                    {stepIndex + 1}
                  </span>
                  <span>{pick(step, lang)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 font-bold text-navy-800">{pick(beat.ask, lang)}</p>
          </TeacherBubble>
        );
      case "widget":
        return (
          <TeacherBubble key={key} {...common} wide tray={<TeacherWidget widget={beat.widget} lang={lang} />}>
            <RichText text={pick(beat.intro, lang)} />
          </TeacherBubble>
        );
      case "demo":
        return (
          <TeacherBubble key={key} {...common} wide tray={<LessonDemo demoKey={beat.demo} title={beat.title} />}>
            <RichText text={pick(beat.intro, lang)} />
          </TeacherBubble>
        );
      case "sort":
        return (
          <TeacherBubble
            key={key}
            {...common}
            wide
            tray={
              <SortActivity
                categories={beat.categories}
                items={beat.items}
                lang={lang}
                revealAll={hasEntry("sortDone", index)}
                onDone={(correct, total) =>
                  respond({ en: "Done sorting ✅", ur: "Sorting mukammal ✅" }, [{ k: "sortDone", i: index, correct, total }])
                }
              />
            }
          >
            <RichText text={pick(beat.prompt, lang)} />
          </TeacherBubble>
        );
      case "steps":
        return (
          <TeacherBubble key={key} {...common} wide>
            <p className="font-bold text-navy-800">{pick(beat.title, lang)}</p>
            {lang === "ur" && beat.ur ? (
              <p className="mt-2">
                <RichText text={beat.ur} />
              </p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {beat.steps.map((step, stepIndex) => (
                  <li key={step.title + stepIndex} className="flex gap-3">
                    <span className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-teal-100 text-xs font-extrabold text-teal-800">
                      {stepIndex + 1}
                    </span>
                    <span>
                      <span className="font-bold text-navy-800">{lang === "ur" && step.titleUr ? step.titleUr : step.title}.</span> {lang === "ur" && step.detailUr ? step.detailUr : step.detail}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </TeacherBubble>
        );
      case "case":
        return (
          <TeacherBubble key={key} {...common} wide>
            {lang === "ur" && beat.ur ? (
              <RichText text={beat.ur} />
            ) : (
              <dl className="grid gap-2.5 sm:grid-cols-2">
                {(
                  [
                    [t(lang, "The patient", "Patient"), beat.patient],
                    [t(lang, "What you find", "Assessment"), beat.assessment],
                    [t(lang, "What you do", "Treatment"), beat.treatment],
                    [t(lang, "Did it work?", "Kya faida hua?"), beat.reassess],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-white/80 p-3">
                    <dt className="text-xs font-extrabold uppercase tracking-wider text-teal-700">{label}</dt>
                    <dd className="mt-1 text-[15px] leading-7 text-slate-700">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </TeacherBubble>
        );
      case "reveal":
        return (
          <TeacherBubble key={key} {...common}>
            <p className="font-bold text-navy-800">
              <RichText text={pick(beat.question, lang)} />
            </p>
            {!isResolved(index) ? (
              <p className="mt-1 text-sm text-slate-500">
                {t(lang, "Answer it in your head (or out loud!) before you peek. 🤫", "Jawab dekhne se pehle dil mein (ya zor se!) jawab dein. 🤫")}
              </p>
            ) : null}
          </TeacherBubble>
        );
      case "compare":
        return (
          <TeacherBubble
            key={key}
            {...common}
            wide
            tray={
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white" data-horizontal-scroll tabIndex={0} role="region" aria-label="Scrollable table">
                <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      {beat.headers.map((header, headerIndex) => (
                        <th
                          key={header.en}
                          scope="col"
                          className={cn(
                            "px-3 py-2 text-xs font-extrabold uppercase tracking-wider",
                            headerIndex === 1 ? "text-violet-800" : headerIndex === 2 ? "text-teal-800" : "text-slate-600",
                          )}
                        >
                          {pick(header, lang)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {beat.rows.map((row) => (
                      <tr key={row[0].en} className="border-t border-slate-100">
                        <th scope="row" className="px-3 py-2 font-bold text-navy-800">
                          {pick(row[0], lang)}
                        </th>
                        <td className="px-3 py-2 text-slate-700">{pick(row[1], lang)}</td>
                        <td className="px-3 py-2 text-slate-700">{pick(row[2], lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          >
            <p className="font-bold text-navy-800">{pick(beat.title, lang)}</p>
          </TeacherBubble>
        );
      default:
        return null;
    }
  }

  function renderEntry(entry: Entry, index: number) {
    const key = `${entry.k}-${index}`;
    const listen = (text: string) =>
      canListen ? () => speech.toggle(key, plainText(text), lang) : undefined;

    switch (entry.k) {
      case "intro": {
        const greeting = t(lang, `Hello${name ? ", " + name : ""}! 👋`, `Assalam-o-Alaikum${name ? ", " + name : ""}! 👋`);
        const text = `${greeting}\n${t(lang, "Today's concept:", "Aaj ka concept:")} **${lesson.title}**\n${pick(lesson.goal, lang)}\n${t(
          lang,
          "I'll explain one small step at a time and check your understanding along the way. Stuck? Tap **Explain more simply**, or switch to Roman Urdu at the top.",
          "Main ek waqt mein ek chhota qadam samjhaunga aur saath saath aap ki samajh check karunga. Atak jayein to **Aur asaan karein** dabayein, ya upar se English par switch karein.",
        )}`;
        return (
          <TeacherBubble key={key} onListen={listen(text)} listening={speech.speakingId === key}>
            <RichText text={text} />
          </TeacherBubble>
        );
      }
      case "beat": {
        const beat = beats[entry.i];
        return beat ? renderBeat(beat, entry.i, key) : null;
      }
      case "simpler": {
        const beat = beats[entry.i];
        if (!beat || (beat.type !== "say" && beat.type !== "analogy") || !beat.simpler) return null;
        const text = pick(beat.simpler, lang);
        return (
          <TeacherBubble key={key} tone="simpler" label={t(lang, "🔁 Even simpler", "🔁 Aur bhi asaan")} onListen={listen(text)} listening={speech.speakingId === key}>
            <RichText text={text} />
          </TeacherBubble>
        );
      }
      case "hint": {
        const beat = beats[entry.i];
        if (beat?.type !== "check" || !beat.hint) return null;
        return (
          <TeacherBubble key={key} tone="check" label={t(lang, "💡 Hint", "💡 Ishara")}>
            <RichText text={pick(beat.hint, lang)} />
          </TeacherBubble>
        );
      }
      case "student":
        return <StudentBubble key={key}>{pick(entry.text, lang)}</StudentBubble>;
      case "feedback": {
        const beat = beats[entry.i];
        if (beat?.type === "check") {
          const option = beat.options[entry.o];
          const correct = Boolean(option?.correct);
          const text = pick(option.feedback, lang);
          const firstTry = correct && (session.attempts[String(entry.i)] ?? [])[0] === entry.o;
          return (
            <TeacherBubble
              key={key}
              tone={correct ? "correct" : "retry"}
              label={
                correct ? (
                  <>
                    {t(lang, "✅ Correct!", "✅ Sahi jawab!")}
                    {firstTry ? <span className="pna-xp">+5 XP</span> : null}
                  </>
                ) : (
                  t(lang, "🤔 Not quite", "🤔 Abhi nahi")
                )
              }
              onListen={listen(text)}
              listening={speech.speakingId === key}
            >
              <RichText text={text} />
              {!correct ? (
                <p className="mt-2 text-sm font-semibold text-amber-800">
                  {t(lang, "No problem — mistakes are how we learn. Try another option 👇", "Koi baat nahi — ghalti se hi seekhte hain. Doosra option try karein 👇")}
                </p>
              ) : null}
            </TeacherBubble>
          );
        }
        if (beat?.type === "try") {
          const text = pick(beat.options[entry.o].feedback, lang);
          return (
            <TeacherBubble key={key} tone="try" label={t(lang, "👀 Here's what happened", "👀 Yeh hua")} onListen={listen(text)} listening={speech.speakingId === key}>
              <RichText text={text} />
            </TeacherBubble>
          );
        }
        return null;
      }
      case "revealed": {
        const beat = beats[entry.i];
        if (beat?.type !== "reveal") return null;
        const text = pick(beat.answer, lang);
        return (
          <TeacherBubble key={key} tone="correct" label={t(lang, "✅ Model answer", "✅ Model jawab")} onListen={listen(text)} listening={speech.speakingId === key}>
            <RichText text={text} />
            <p className="mt-2 text-sm font-semibold text-emerald-800">
              {t(lang, "Close to yours? Great. If not, no worries — this question is now in your flashcards.", "Aap ke jawab ke qareeb tha? Zabardast. Agar nahi, to fikar na karein — yeh sawal ab aap ke flashcards mein hai.")}
            </p>
          </TeacherBubble>
        );
      }
      case "sortDone": {
        const perfect = entry.correct === entry.total;
        const text = perfect
          ? t(lang, `You sorted all ${entry.total} correctly! 🌟 You've clearly got it.`, `Aap ne saare ${entry.total} sahi sort kiye! 🌟 Aap ko samajh aa gaya.`)
          : t(
              lang,
              `You sorted ${entry.correct} of ${entry.total} correctly. Read the explanation under the ones you missed — that's exactly where the learning happens.`,
              `Aap ne ${entry.total} mein se ${entry.correct} sahi sort kiye. Jo ghalat hue un ke neeche wazahat parhein — asal seekhna wahin hai.`,
            );
        return (
          <TeacherBubble key={key} tone={perfect ? "correct" : "plain"}>
            {text}
          </TeacherBubble>
        );
      }
      case "end":
        return null;
      default:
        return null;
    }
  }

  function renderChips() {
    if (!ready || typing || ended) return null;
    if (lastBeat === -1) {
      return (
        <Chip onClick={() => respond({ en: "Let's start! 🚀", ur: "Chaliye shuru karein! 🚀" }, [{ k: "beat", i: 0 }])}>
          {t(lang, "Let's start!", "Chaliye shuru karein!")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Chip>
      );
    }
    const beat = beats[lastBeat];
    const resolved = isResolved(lastBeat);
    const isLast = lastBeat === beats.length - 1;
    const nextChip = (
      <Chip key="next" onClick={next}>
        {isLast ? t(lang, "Finish the lesson 🎉", "Lesson mukammal karein 🎉") : t(lang, "Next", "Aage")}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Chip>
    );

    if (beat.type === "check" && !resolved) {
      const tried = session.attempts[String(lastBeat)] ?? [];
      return (
        <>
          {beat.options.map((option, optionIndex) =>
            tried.includes(optionIndex) ? null : (
              <Chip
                key={option.text.en}
                variant="soft"
                onClick={() =>
                  respond(option.text, [{ k: "feedback", i: lastBeat, o: optionIndex }], (current) => ({
                    ...current,
                    attempts: { ...current.attempts, [String(lastBeat)]: [...(current.attempts[String(lastBeat)] ?? []), optionIndex] },
                  }))
                }
              >
                {pick(option.text, lang)}
              </Chip>
            ),
          )}
          {beat.hint && !hasEntry("hint", lastBeat) ? (
            <Chip variant="ghost" onClick={() => respond({ en: "Give me a hint 💡", ur: "Ishara dein 💡" }, [{ k: "hint", i: lastBeat }])}>
              💡 {t(lang, "Hint", "Ishara")}
            </Chip>
          ) : null}
        </>
      );
    }

    if (beat.type === "try" && !resolved) {
      return beat.options.map((option, optionIndex) => (
        <Chip key={option.text.en} variant="soft" onClick={() => respond(option.text, [{ k: "feedback", i: lastBeat, o: optionIndex }])}>
          {pick(option.text, lang)}
        </Chip>
      ));
    }

    if (beat.type === "reveal" && !resolved) {
      return (
        <Chip onClick={() => respond({ en: "I've thought about it — show me 👀", ur: "Soch liya — jawab dikhayein 👀" }, [{ k: "revealed", i: lastBeat }])}>
          👀 {t(lang, "Show me the answer", "Jawab dikhayein")}
        </Chip>
      );
    }

    if (beat.type === "sort" && !resolved) {
      return (
        <>
          <p className="w-full text-sm font-semibold text-slate-500">{t(lang, "Sort every item above to continue.", "Aage barhne ke liye upar har item sort karein.")}</p>
          <Chip variant="ghost" onClick={() => respond({ en: "Skip this activity", ur: "Yeh activity skip karein" }, [{ k: "beat", i: lastBeat + 1 }])}>
            {t(lang, "Skip", "Skip")}
          </Chip>
        </>
      );
    }

    const canSimplify = (beat.type === "say" || beat.type === "analogy") && beat.simpler && !hasEntry("simpler", lastBeat);
    return (
      <>
        {nextChip}
        {canSimplify ? (
          <Chip variant="soft" onClick={() => respond({ en: "Can you explain that more simply? 🤔", ur: "Thora aur asaan kar ke samjhayein? 🤔" }, [{ k: "simpler", i: lastBeat }])}>
            🤔 {t(lang, "Explain more simply", "Aur asaan karein")}
          </Chip>
        ) : null}
      </>
    );
  }

  const progressPercent = ended ? 100 : Math.round(((lastBeat + 1) / beats.length) * 100);
  const doubtMessage = `Assalam-o-Alaikum PNA! I'm learning "${lesson.title}" on PNA Teacher and I have a question: `;

  const orbState = typing ? "thinking" : speech.speakingId ? "speaking" : "idle";
  const status = typing
    ? t(lang, "Thinking…", "Soch raha hun…")
    : speech.speakingId
      ? t(lang, "Speaking…", "Bol raha hun…")
      : ended
        ? t(lang, "Mission complete", "Mission mukammal")
        : t(lang, "Online", "Online");
  const xpNow = lessonXp(firstTryCorrect);

  return (
    <div className="pna-console mx-auto w-full max-w-3xl" data-pna-teacher-lesson={lesson.slug}>
      <div className="pna-toolbar">
        <LangToggle lang={lang} onChange={changeLang} />
        <div className="flex items-center gap-1.5">
          {canListen ? (
            <button
              type="button"
              onClick={toggleVoice}
              aria-pressed={voiceOn}
              title={voiceOn ? "Stop reading new messages aloud" : "Read new messages aloud (recorded male voice)"}
              className="pna-hud-btn"
            >
              {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="sr-only">{t(lang, "Teacher voice", "Teacher ki awaaz")}</span>
            </button>
          ) : null}
          <button type="button" onClick={restart} title={t(lang, "Start the lesson again", "Lesson dobara shuru karein")} className="pna-hud-btn">
            <RotateCcw className="h-4 w-4" />
            <span className="sr-only">{t(lang, "Restart lesson", "Lesson restart")}</span>
          </button>
        </div>
      </div>
      {voiceOn && speech.note ? (
        <p role="status" className="mb-3 rounded-lg bg-amber-100 px-3 py-1.5 text-xs leading-5 text-amber-950">
          {speech.note}
        </p>
      ) : null}

      <div className="pna-hud">
        <div className="flex items-center gap-2.5">
          <TeacherAvatar size="sm" state={orbState} />
          <div className="min-w-0 flex-1">
            <p className="pna-hud-status" aria-hidden="true">
              {status}
            </p>
            <p className="pna-hud-title truncate">{lesson.title}</p>
          </div>
          <div className="flex shrink-0 rounded-full border border-white/20 p-0.5" role="group" aria-label={t(lang, "Language", "Zubaan")}>
            {(["en", "ur"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => changeLang(code)}
                aria-pressed={lang === code}
                className={"rounded-full px-2 py-1 text-[11px] font-bold leading-none " + (lang === code ? "bg-teal-300 text-slate-900" : "text-slate-300")}
              >
                {code === "en" ? "EN" : "UR"}
              </button>
            ))}
          </div>
          <span className="pna-stat" title={t(lang, "XP you will earn: 30 plus 5 for every check answered right at the first try", "Aap ko milne wala XP: 30 aur har pehli koshish ke sahi jawab par 5")}>
            <Zap className="h-4 w-4 text-amber-300" aria-hidden="true" />
            {xpNow}
            <span className="sr-only"> XP</span>
          </span>
          <span className="pna-stat" data-hot={streak >= 2 ? "true" : "false"} title={t(lang, "Checks right at the first try, in a row", "Lagataar pehli koshish ke sahi jawab")}>
            <Flame className="h-4 w-4" aria-hidden="true" />
            {streak}
            <span className="sr-only">{t(lang, " in a row", " lagataar")}</span>
          </span>
          <ProgressRing percent={progressPercent} label={t(lang, "Lesson progress", "Lesson progress")} compact />
        </div>
      </div>

      <div className="space-y-4" role="log" aria-live="polite" aria-label={t(lang, "Lesson conversation", "Lesson ki guftagu")}>
        {session.log.map(renderEntry)}
        {typing ? <TypingBubble /> : null}
      </div>

      {ended ? (
        <CompletionCard
          lesson={lesson}
          lang={lang}
          firstTryCorrect={firstTryCorrect}
          checks={checkIndexes.length}
          completion={completion}
          nextLesson={nextLesson}
          pathSlug={pathSlug}
          onRestart={restart}
          doubtHref={whatsappLink(doubtMessage)}
        />
      ) : (
        <div className="pna-dock" data-prompt={t(lang, "Your move", "Aap ki baari")}>
          <div className="flex min-h-12 flex-wrap items-center gap-2.5">{renderChips()}</div>
          <a
            href={whatsappLink(doubtMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-teal-300"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {t(lang, "Still stuck? Ask a PNA teacher on WhatsApp", "Phir bhi atke hain? PNA teacher se WhatsApp par poochein")}
          </a>
        </div>
      )}
      {!atBottom && ready && session.log.length > 1 ? (
        <button
          type="button"
          className="pna-jump"
          onClick={() => bottomRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "end" })}
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          {t(lang, "Latest message", "Naya message")}
        </button>
      ) : null}
      <div ref={bottomRef} className="h-4 scroll-mb-36 lg:scroll-mb-10" />
    </div>
  );
}

function CompletionCard({
  lesson,
  lang,
  firstTryCorrect,
  checks,
  completion,
  nextLesson,
  pathSlug,
  onRestart,
  doubtHref,
}: {
  lesson: TeacherLesson;
  lang: TeacherLang;
  firstTryCorrect: number;
  checks: number;
  completion: ReturnType<typeof completeTeacherLesson> | null;
  nextLesson: { slug: string; title: string; href?: string } | null;
  pathSlug: string | null;
  onRestart: () => void;
  doubtHref: string;
}) {
  const xp = completion ? completion.xpAwarded : 0;
  const ratio = checks ? firstTryCorrect / checks : 1;
  const praise =
    ratio >= 0.85
      ? t(lang, "Outstanding — you could teach this to your batch now.", "Zabardast — ab aap yeh apni class ko parha sakte hain.")
      : ratio >= 0.5
        ? t(lang, "Great work. Your flashcards will lock it in over the next few days.", "Bohat khoob. Agle kuch din aap ke flashcards isay pakka kar denge.")
        : t(lang, "You finished — that's what matters. Mistakes today mean fewer mistakes in the clinic.", "Aap ne mukammal kiya — yehi asal baat hai. Aaj ki ghaltiyan clinic mein kam ghaltiyan hain.");

  return (
    <section className="pna-complete mt-6 animate-fadeUp overflow-hidden rounded-3xl border border-teal-200 bg-gradient-to-br from-white via-teal-50/60 to-cyan-50 shadow-sm" aria-labelledby="pna-lesson-complete">
      <div className="p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-teal-700 text-white">
            <PartyPopper className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 id="pna-lesson-complete" className="text-2xl font-bold text-navy-800">
              {t(lang, "Lesson complete!", "Shabash! Lesson mukammal!")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{praise}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" /> {t(lang, "First-try score", "Pehli koshish")}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy-800">
              {firstTryCorrect}/{checks}
            </p>
          </div>
          <div className="rounded-2xl border border-white bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" /> XP
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy-800">
              {xp > 0 ? `+${xp}` : completion && !completion.firstCompletion ? t(lang, "Revised", "Revision") : `✓ ${lessonXp(firstTryCorrect)}`}
            </p>
          </div>
          <div className="rounded-2xl border border-white bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Layers className="h-4 w-4 text-violet-600" aria-hidden="true" /> {t(lang, "Flashcards", "Flashcards")}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy-800">{lesson.flashcards.length}</p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="font-bold text-navy-800">{t(lang, "Remember these three things", "Yeh teen baatein yaad rakhein")}</h3>
          <ol className="mt-3 space-y-2">
            {lesson.summary.map((point, index) => (
              <li key={point.en} className="flex gap-3 text-[15px] leading-7 text-slate-700">
                <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-teal-100 text-xs font-extrabold text-teal-800">
                  {index + 1}
                </span>
                <span>{pick(point, lang)}</span>
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-violet-50 px-4 py-3 text-sm leading-6 text-violet-900">
          <Layers className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
          {t(
            lang,
            `I've added ${lesson.flashcards.length} flashcards to your review deck. Come back tomorrow for a 2-minute review — spacing your practice is what moves knowledge into long-term memory.`,
            `Main ne ${lesson.flashcards.length} flashcards aap ke review deck mein daal diye hain. Kal 2 minute ke review ke liye wapas aayein — waqfay se practice hi ilm ko lambi yaadasht mein le jati hai.`,
          )}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {pathSlug ? (
            <Link href={`/learn/paths/${pathSlug}`} className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800">
              {t(lang, "Continue my path", "Apna path jaari rakhein")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : nextLesson ? (
            <Link href={nextLesson.href ?? `/learn/${nextLesson.slug}`} className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800">
              {t(lang, "Next lesson:", "Agla lesson:")} {nextLesson.title} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
          <Link href="/learn/review" className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-5 py-3 text-sm font-bold text-teal-800 transition hover:bg-teal-50">
            <Layers className="h-4 w-4" aria-hidden="true" /> {t(lang, "My flashcards", "Mere flashcards")}
          </Link>
          <Link href="/learn" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-navy-700 transition hover:bg-slate-50">
            {t(lang, "PNA Teacher home", "PNA Teacher home")}
          </Link>
          <button type="button" onClick={onRestart} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-100">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t(lang, "Learn it again", "Dobara parhein")}
          </button>
        </div>
      </div>

      <div className="border-t border-teal-100 bg-white/70 p-5 sm:p-7">
        <h3 className="flex items-center gap-2 font-bold text-navy-800">
          <BookOpenCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
          {t(lang, "Go deeper on PNA", "PNA par mazeed gehrai")}
        </h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {lesson.goDeeper.map((link) => (
            <Link key={link.href} href={link.href} className="group rounded-2xl border border-slate-200 bg-white p-3 transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-sm">
              <p className="text-sm font-bold text-navy-800 group-hover:text-teal-800">{link.title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{pick(link.note, lang)}</p>
            </Link>
          ))}
        </div>

        <a
          href={doubtHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t(lang, "Still have a doubt? Ask PNA on WhatsApp", "Abhi bhi koi sawal? PNA se WhatsApp par poochein")}
        </a>

        <details className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-sm font-bold text-navy-800">{t(lang, "Evidence & sources for this lesson", "Is lesson ke sources")}</summary>
          <ul className="mt-3 space-y-2">
            {lesson.sources.map((source) => (
              <li key={source.citation} className="text-xs leading-5 text-slate-600">
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 hover:underline">
                    {source.citation}
                  </a>
                ) : (
                  source.citation
                )}
                {source.pubmedQuery ? (
                  <>
                    {" "}
                    <a
                      href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(source.pubmedQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-teal-700 hover:underline"
                    >
                      PubMed <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            {t(
              lang,
              "Educational content. It does not replace individual clinical assessment, supervision or your local guidelines.",
              "Yeh taleemi content hai. Yeh individual clinical assessment, supervision ya local guidelines ka badal nahi.",
            )}
          </p>
        </details>
      </div>
    </section>
  );
}
