"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, Clock, Download, HeartPulse, Lock, LogOut, PlayCircle, ShieldAlert, Sparkles, TrendingDown, Trash2 } from "lucide-react";
import "./rv-friendly.css";
import { exportMyDataAction, logoutAction, markNotificationsReadAction, requestDeletionAction } from "@/app/rehabverse/actions";
import type { History, Notification, Overview, OverviewSession, PatientFollowup, PatientSummary } from "@/lib/rehabverse/api-types";
import { WINDOWS, checkinStates } from "@/lib/rehabverse/followup";
import { GUIDE, TOPIC_LOCKED, TOPIC_MISSED, type GuideBeat } from "@/lib/rehabverse/guide";
import { INTAKE_REGIONS, TIMEPOINT_LABEL } from "@/lib/rehabverse/intake";
import { cleanDayTitle } from "@/lib/rehabverse/format";
import { GuideStage } from "./GuideStage";
import { AdherenceRing, FollowUpCard, PainTrendCard, type NextStep } from "./FollowUp";
import { LineChart } from "./charts";
import { T, useRvLang } from "./useLang";
import { useDefaultLanguage } from "./useDefaultLanguage";
import { AiAssistCard } from "./AiAssistCard";
import { ScreeningCard } from "./ScreeningCard";

const OPEN_ASSESSMENT = ["submitted", "needs_clinical_assessment", "in_review", "cleared_for_programme", "programme_created"];

const fmtDate = (iso: string, lang: string) =>
  new Date(iso).toLocaleString(lang === "ru" ? "en-PK" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function StatusChip({ session }: { session: OverviewSession }) {
  const scheduled = session.status === "unlocked" && session.available_from && new Date(session.available_from).getTime() > Date.now();
  if (session.status === "reviewed") return <span className="rv-chip rv-chip-navy"><T en="Completed" ru="Mukammal" /></span>;
  if (session.status === "awaiting_review") return <span className="rv-chip rv-chip-amber"><T en="Waiting for approval" ru="Approval ka intezar" /></span>;
  if (scheduled) return <span className="rv-chip rv-chip-amber"><T en="Opens soon" ru="Jald khulega" /></span>;
  if (session.status === "unlocked") return <span className="rv-chip rv-chip-teal"><T en="Open" ru="Khula hua" /></span>;
  return <span className="rv-chip"><T en="Locked" ru="Locked" /></span>;
}

/** What the patient's answers pointed to. Drawn (and so logged as shown) only while it is open. */
function ScreeningPanel({ defaultOpen }: { defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details className="rv-glass p-3 sm:p-4" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)} data-testid="screening-panel">
      <summary className="cursor-pointer text-[15px] font-bold text-navy-800"><T en="What your answers pointed to (screening)" ru="Aap ke jawab kis taraf ishara kar rahe the (screening)" /></summary>
      {open ? <div className="mt-3"><ScreeningCard /></div> : null}
    </details>
  );
}

export function PatientDashboard({ overview, history, notifications, followup = null, hasScreening = false, outcomesDue = 0, studyDue = null }: { overview: Overview & { patient: PatientSummary }; history: History | null; notifications: Notification[]; followup?: PatientFollowup | null; hasScreening?: boolean; outcomesDue?: number; studyDue?: number | null }) {
  const [lang] = useRvLang();
  useDefaultLanguage(overview.patient.preferred_language);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [unread, setUnread] = useState(overview.unread_notifications ?? 0);
  const [dataNote, setDataNote] = useState<string | null>(null);
  const { patient, programme, sessions = [], assessments = [] } = overview;
  const firstName = patient.full_name.split(" ")[0];
  const now = Date.now();

  const open = sessions.find((s) => s.status === "unlocked" && (!s.available_from || new Date(s.available_from).getTime() <= now));
  const scheduled = sessions.find((s) => s.status === "unlocked" && s.available_from && new Date(s.available_from).getTime() > now);
  const awaiting = sessions.find((s) => s.status === "awaiting_review");
  const latest = assessments[0];
  const openAssessment = assessments.find((a) => OPEN_ASSESSMENT.includes(a.status) && !(a.status === "programme_created" && programme));
  const live = programme && ["active", "paused"].includes(programme.status);
  const flagged = latest && latest.red_flag_level !== "none" && latest.status === "needs_clinical_assessment";

  // Which recovery check-ins can be answered right now.
  const due = useMemo(() => {
    if (!programme || !history) return [];
    const out: { session_id: string; day: number; point: keyof typeof WINDOWS }[] = [];
    for (const d of history.days) {
      if (!d.submitted_at || d.completion === "none") continue;
      const hours = (now - new Date(d.submitted_at).getTime()) / 3_600_000;
      for (const point of programme.errp_schedule) {
        const [lo, hi] = WINDOWS[point];
        if (hours >= lo && hours <= hi && !d.observations.some((o) => o.timepoint === point)) out.push({ session_id: d.session_id, day: d.day_number, point });
      }
    }
    return out;
  }, [history, programme, now]);

  // Guide script follows the situation.
  const state = flagged ? "flagged" : !programme && openAssessment ? "review" : !programme ? "new" : programme.status === "completed" ? "done" : programme.status !== "active" ? "paused" : open ? `open-${open.day_number}` : awaiting ? "waiting" : "idle";
  const beats: GuideBeat[] =
    state === "flagged" ? GUIDE.flagged : state === "review" ? GUIDE.awaitingReview : state === "new" ? GUIDE.intake : state === "done" ? GUIDE.completed
    : state === "paused" ? GUIDE.paused : state.startsWith("open-") ? GUIDE.dayOpen : GUIDE.waitingReview;

  // Progress figures.
  const days = history?.days ?? [];
  const done = days.filter((d) => d.completion && d.completion !== "none");
  const released = sessions.filter((s) => s.status !== "locked").length;
  const adherence = released ? Math.round((done.length / released) * 100) : null;
  const point = (d: (typeof days)[number], t: string) => d.observations.find((o) => o.timepoint === t)?.pain ?? null;
  const labels = days.filter((d) => d.submitted_at).map((d) => `${lang === "ru" ? "Din" : "Day"} ${d.day_number}`);
  const logged = days.filter((d) => d.submitted_at);
  const lastAfter = [...logged].reverse().map((d) => point(d, "immediately_after")).find((v) => v !== null) ?? null;
  const change = history?.baseline_pain !== null && history?.baseline_pain !== undefined && lastAfter !== null ? lastAfter - history.baseline_pain : null;

  // The single most useful next thing for the follow-up card.
  const nextStep: NextStep = (() => {
    if (due.length) return { icon: "checkin", en: `A 1-minute check-in is open for Day ${due[0].day}.`, ru: `Din ${due[0].day} ka 1 minute ka check-in khula hai.` };
    if (open) return { icon: "open", en: `Day ${open.day_number} is open — start your session whenever you are ready.`, ru: `Din ${open.day_number} khula hai — jab tayyar hon session shuru karein.` };
    if (scheduled) return { icon: "scheduled", en: `Day ${scheduled.day_number} opens ${fmtDate(scheduled.available_from!, lang)}.`, ru: `Din ${scheduled.day_number} ${fmtDate(scheduled.available_from!, lang)} ko khulega.` };
    if (awaiting) return { icon: "review", en: `Your physiotherapist is reviewing Day ${awaiting.day_number}. You will be notified.`, ru: `Aap ke physiotherapist Din ${awaiting.day_number} dekh rahe hain. Aap ko notification milegi.` };
    if (programme && history) {
      const soonest = history.days
        .flatMap((d) => checkinStates(d, programme.errp_schedule, now))
        .filter((c) => c.state === "soon")
        .sort((a, b) => a.opensAt - b.opensAt)[0];
      if (soonest) return { icon: "soon", en: `Your next check-in opens ${new Date(soonest.opensAt).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" })}.`, ru: `Aap ka agla check-in ${new Date(soonest.opensAt).toLocaleString("en-PK", { weekday: "short", hour: "2-digit", minute: "2-digit" })} par khulega.` };
    }
    return { icon: "done", en: "You are all caught up. Nothing is waiting for you right now.", ru: "Aap sab kuch kar chuke hain. Abhi koi kaam baaqi nahi." };
  })();

  const markRead = () =>
    startTransition(async () => {
      await markNotificationsReadAction();
      setUnread(0);
      router.refresh();
    });

  return (
    <div className="container-content pb-20 pt-6 sm:pt-9">
      <header className="rv-hero">
        <div className="rv-hero-text">
          <p className="rv-hero-kicker">PNA RehabVerse · <span>{patient.reference_code}</span></p>
          <h1><T en={`Hello, ${firstName}`} ru={`Assalam-o-alaikum, ${firstName}`} /></h1>
          {programme ? <p className="rv-hero-sub">{programme.title}{programme.goal ? ` — ${programme.goal}` : ""}</p> : null}
          {live && sessions.length ? <p className="rv-hero-day"><i aria-hidden="true" /> <T en={`Day ${Math.min(sessions.length, done.length + 1)} of ${sessions.length}`} ru={`Din ${Math.min(sessions.length, done.length + 1)} / ${sessions.length}`} /></p> : null}
        </div>
        <div className="rv-hero-side">
          {adherence !== null ? <div className="rv-hero-ring"><AdherenceRing percent={adherence} /><span><T en="adherence" ru="pabandi" /></span></div> : null}
          <button type="button" className="rv-hero-out" disabled={pending} onClick={() => startTransition(async () => { await logoutAction(); router.push("/rehabverse"); router.refresh(); })}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> <T en="Sign out" ru="Sign out" />
          </button>
        </div>
      </header>

      {open ? (
        <Link href={`/rehabverse/me/day/${open.id}`} className="rv-today" data-testid="today-card">
          <span className="rv-today-orb"><PlayCircle aria-hidden="true" /></span>
          <span className="rv-today-text">
            <small><T en="Today" ru="Aaj" /> · <T en="Day" ru="Din" /> {open.day_number}</small>
            <b><T en="Start today's session" ru="Aaj ka session shuru karein" /></b>
            <span>{cleanDayTitle(open.title)} · {open.exercise_count ?? 0} <T en="exercises, each with a 3D demo" ru="exercises, har ek ka 3D demo" /></span>
          </span>
          <span className="rv-today-go"><ChevronRight aria-hidden="true" /></span>
        </Link>
      ) : null}

      {patient.ai_assist === "on" ? <div className="mt-4"><AiAssistCard value="on" /></div> : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="order-2 space-y-5 lg:order-1">
          {outcomesDue > 0 ? (
            <Link href="/rehabverse/me/outcomes" className="rv-glass flex items-center justify-between gap-3 border-l-4 !border-l-[#0db3aa] p-4 hover:shadow-md" data-testid="outcomes-card">
              <span className="flex items-center gap-3"><ClipboardList className="h-6 w-6 shrink-0 text-teal-600" aria-hidden="true" /><span><b className="block text-[15px] text-navy-800"><T en="Questions from your physiotherapist" ru="Aap ke physiotherapist ke sawal" /></b><span className="text-[13px] text-slate-600"><T en={`${outcomesDue} short questionnaire(s) waiting for you`} ru={`${outcomesDue} chhote sawalnaame aap ke intezar mein`} /></span></span></span>
              <span className="rv-btn rv-btn-primary !min-h-[38px] !text-[13px]"><T en="Answer" ru="Jawab dein" /></span>
            </Link>
          ) : null}
          {studyDue !== null ? (
            <Link href="/rehabverse/me/study" className="rv-glass flex items-center justify-between gap-3 p-4 hover:shadow-md" data-testid="study-card">
              <span className="text-[15px] font-bold text-navy-800"><T en="The research study" ru="Research study" />{studyDue > 0 ? <span className="ml-2 text-[13px] font-normal text-slate-600"><T en={`${studyDue} question(s) waiting`} ru={`${studyDue} sawal intezar mein`} /></span> : null}</span>
              <span className="rv-btn rv-btn-ghost !min-h-[38px] !text-[13px]"><T en="Open" ru="Kholein" /></span>
            </Link>
          ) : null}
          {hasScreening ? <ScreeningPanel defaultOpen={!live} /> : null}
          {/* Where things stand */}
          {state === "flagged" ? (
            <section className="rv-glass border-l-4 !border-l-[#d6293a] p-5" role="alert">
              <p className="flex items-center gap-2 font-bold text-[#a1121f]"><ShieldAlert className="h-5 w-5" aria-hidden="true" /> <T en="Please get a clinical assessment first" ru="Pehle clinical assessment karwayein" /></p>
              <p className="mt-2 text-[14px] leading-6 text-slate-700"><T en="Some of your answers need a clinician before any exercise, so no programme has been started. Your physiotherapist has been alerted." ru="Aap ke kuch jawabat ke liye exercise se pehle clinician ka check zaroori hai, isliye koi programme shuru nahi hua. Aap ke physiotherapist ko alert kar diya gaya hai." /></p>
              <Link href="/appointment" className="rv-btn rv-btn-primary mt-3"><T en="Book an assessment" ru="Assessment book karein" /></Link>
            </section>
          ) : null}

          {state === "review" ? (
            <section className="rv-glass p-5">
              <p className="flex items-center gap-2 font-bold text-navy-800"><Clock className="h-5 w-5 text-teal-600" aria-hidden="true" /> <T en="Your assessment is being reviewed" ru="Aap ka assessment review ho raha hai" /></p>
              <p className="mt-2 text-[14px] leading-6 text-slate-700"><T en="Your physiotherapist is preparing your programme. You will get a notification as soon as it is approved." ru="Aap ke physiotherapist aap ka programme bana rahe hain. Approve hote hi notification aa jayegi." /></p>
              {latest ? <p className="mt-2 text-xs text-slate-500">{latest.regions.map((r) => INTAKE_REGIONS.find((o) => o.id === r)?.label[lang] ?? r).join(", ")} · {fmtDate(latest.submitted_at, lang)}</p> : null}
            </section>
          ) : null}

          {live && programme ? <FollowUpCard next={nextStep} history={history} schedule={programme.errp_schedule} followup={followup} /> : null}

          {state === "new" ? (
            <section className="rv-glass p-5">
              <p className="font-bold text-navy-800"><T en="Welcome! You are 1 step in." ru="Khush aamdeed! Aap ek qadam aage hain." /></p>
              <ol className="mt-3 space-y-2.5">
                {[
                  { done: true, en: ["Account created", "You are signed in."], ru: ["Account ban gaya", "Aap sign in hain."] },
                  { done: false, now: true, en: ["Tell us what hurts", "A short assessment: your area, symptoms, pain and safety questions — about 5 minutes."], ru: ["Takleef bataein", "Chhota assessment: kahan takleef hai, alamaat, dard aur safety sawal — lagbhag 5 minute."] },
                  { done: false, en: ["Your physiotherapist builds your programme", "They review your answers and approve a plan made for you."], ru: ["Physiotherapist aap ka programme banate hain", "Wo aap ke jawabat dekh kar aap ke liye plan approve karte hain."] },
                  { done: false, en: ["Start Day 1", "3D demos for every exercise. Feedback opens the next day."], ru: ["Din 1 shuru karein", "Har exercise ka 3D demo. Feedback se agla din khulta hai."] },
                ].map((st, i) => (
                  <li key={i} className={"flex gap-3 " + (st.done || st.now ? "" : "opacity-60")}>
                    <span className={"grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold " + (st.done ? "bg-teal-500 text-white" : st.now ? "bg-[#0a1f3d] text-white" : "bg-slate-200 text-slate-500")}>{st.done ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : i + 1}</span>
                    <span><b className="block text-[14px] text-navy-800"><T en={st.en[0]} ru={st.ru[0]} /></b><span className="block text-[13px] leading-5 text-slate-600"><T en={st.en[1]} ru={st.ru[1]} /></span></span>
                  </li>
                ))}
              </ol>
              <Link href="/rehabverse/start" className="rv-btn rv-btn-primary mt-4"><ClipboardList className="h-4 w-4" aria-hidden="true" /> <T en="Start my assessment" ru="Mera assessment shuru karein" /></Link>
            </section>
          ) : null}

          {programme?.status === "paused" || programme?.status === "discontinued" ? (
            <section className="rv-glass border-l-4 !border-l-[#d99a00] p-5" role="status">
              <p className="font-bold text-navy-800">{programme.status === "paused" ? <T en="Your programme is paused" ru="Aap ka programme pause hai" /> : <T en="This programme has been stopped" ru="Ye programme rok diya gaya hai" />}</p>
              {programme.pause_reason ? <p className="mt-1 text-[14px] leading-6 text-slate-700">{programme.pause_reason}</p> : null}
              <p className="mt-2 text-[13px] text-slate-600"><T en="Please contact the clinic or book a reassessment. Do not continue exercises until your physiotherapist says so." ru="Clinic se rabta karein ya reassessment book karein. Jab tak physiotherapist na kahein exercises jaari na rakhein." /></p>
              <Link href="/appointment" className="rv-btn rv-btn-ghost mt-3"><T en="Book a reassessment" ru="Reassessment book karein" /></Link>
            </section>
          ) : null}


          {scheduled && !open ? (
            <section className="rv-glass p-5">
              <p className="flex items-center gap-2 font-bold text-navy-800"><CalendarClock className="h-5 w-5 text-teal-600" aria-hidden="true" /> <T en="Your next day opens soon" ru="Aap ka agla din jald khulega" /></p>
              <p className="mt-1 text-[14px] text-slate-600">{fmtDate(scheduled.available_from!, lang)}</p>
            </section>
          ) : null}

          {awaiting && !open ? (
            <section className="rv-glass p-5">
              <p className="flex items-center gap-2 font-bold text-navy-800"><CheckCircle2 className="h-5 w-5 text-teal-600" aria-hidden="true" /> <T en={`Day ${awaiting.day_number} feedback received`} ru={`Din ${awaiting.day_number} ka feedback mil gaya`} /></p>
              <p className="mt-1 text-[14px] leading-6 text-slate-700"><T en="Your physiotherapist will review it before the next day opens. You will be notified." ru="Agla din khulne se pehle aap ke physiotherapist ise review karenge. Aap ko notification milegi." /></p>
            </section>
          ) : null}

          {due.length ? (
            <section className="rv-glass p-5" aria-label="Recovery check-ins">
              <p className="flex items-center gap-2 font-bold text-navy-800"><HeartPulse className="h-5 w-5 text-teal-600" aria-hidden="true" /> <T en="A quick check-in is due" ru="Ek chhota check-in baaqi hai" /></p>
              <ul className="mt-2 space-y-2">
                {due.map((d) => (
                  <li key={`${d.session_id}-${d.point}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[13.5px]">
                    <span><b><T en="Day" ru="Din" /> {d.day}</b> · {TIMEPOINT_LABEL[d.point][lang]}</span>
                    <Link href={`/rehabverse/me/day/${d.session_id}#checkin`} className="rv-btn rv-btn-primary !min-h-[36px] !px-4 !text-[13px]"><T en="Answer (1 minute)" ru="Jawab dein (1 minute)" /></Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Timeline */}
          {sessions.length ? (
            <section className="rv-glass p-5" aria-labelledby="timeline">
              <div className="flex items-center justify-between gap-2">
                <h2 id="timeline" className="font-heading text-lg font-bold text-navy-800"><T en="Your programme timeline" ru="Aap ke programme ka timeline" /></h2>
                {adherence !== null ? <span className="rv-chip rv-chip-teal"><T en="Adherence" ru="Pabandi" /> {adherence}%</span> : null}
              </div>
              <ol className="mt-3 space-y-2">
                {sessions.map((s) => {
                  const clickable = s.status !== "locked";
                  const body = (
                    <>
                      <span className={"grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold " + (s.status === "reviewed" ? "bg-[#0a1f3d] text-white" : s.status === "unlocked" ? "bg-teal-500 text-white" : s.status === "awaiting_review" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-400")}>
                        {s.status === "locked" ? <Lock className="h-4 w-4" aria-hidden="true" /> : s.status === "reviewed" ? <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" /> : s.day_number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold text-navy-800"><T en="Day" ru="Din" /> {s.day_number} · {cleanDayTitle(s.title)}</span>
                        <span className="block text-[12px] text-slate-500">
                          {s.status === "locked" ? <T en="Opens after your feedback and your physiotherapist's approval" ru="Aap ke feedback aur physiotherapist ki approval ke baad khulega" /> : s.review_message ? s.review_message : s.exercise_count !== null ? `${s.exercise_count} ${lang === "ru" ? "exercises" : "exercises"}` : ""}
                        </span>
                      </span>
                      <StatusChip session={s} />
                    </>
                  );
                  return (
                    <li key={s.id}>
                      {clickable ? <Link href={`/rehabverse/me/day/${s.id}`} className="rv-card flex items-center gap-3">{body}</Link> : <div className="flex items-center gap-3 rounded-[1.1rem] border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-3 opacity-80">{body}</div>}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}

          {programme && logged.length ? <PainTrendCard history={history} /> : null}

          {/* Progress */}
          {logged.length ? (
            <section className="rv-glass p-5" aria-labelledby="progress">
              <h2 id="progress" className="font-heading text-lg font-bold text-navy-800"><T en="Your progress" ru="Aap ki progress" /></h2>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-extrabold text-navy-800">{done.length}/{released || sessions.length}</p><p className="text-[11px] font-semibold text-slate-500"><T en="Days done" ru="Din mukammal" /></p></div>
                <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-extrabold text-navy-800">{adherence ?? "—"}{adherence !== null ? "%" : ""}</p><p className="text-[11px] font-semibold text-slate-500"><T en="Adherence" ru="Pabandi" /></p></div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-navy-800">{change === null ? "—" : change > 0 ? `+${change}` : change}{change !== null && change < 0 ? <TrendingDown className="h-4 w-4 text-teal-600" aria-hidden="true" /> : null}</p>
                  <p className="text-[11px] font-semibold text-slate-500"><T en="Pain vs start" ru="Dard shuru ke muqable" /></p>
                </div>
              </div>
              <div className="mt-4 grid gap-6">
                <div>
                  <h3 className="mb-1 text-[13px] font-bold text-slate-700"><T en="Pain around each session (0–10)" ru="Har session ke aas paas dard (0–10)" /></h3>
                  <LineChart
                    title={lang === "ru" ? "Har session ke aas paas dard" : "Pain around each session"}
                    labels={labels.map((l) => l.replace(/^(Day|Din) /, "D"))}
                    series={[
                      { name: lang === "ru" ? "Pehle" : "Before", colour: "#94a3b8", points: logged.map((d) => point(d, "before")) },
                      { name: lang === "ru" ? "Dauran" : "During", colour: "#d99a00", points: logged.map((d) => point(d, "during")) },
                      { name: lang === "ru" ? "Foran baad" : "After", colour: "#0db3aa", points: logged.map((d) => point(d, "immediately_after")) },
                      ...(history?.baseline_pain !== null && history?.baseline_pain !== undefined ? [{ name: lang === "ru" ? "Shuru ka dard" : "Starting pain", colour: "#0a1f3d", dashed: true, points: logged.map(() => history.baseline_pain) }] : []),
                    ]}
                  />
                </div>
                <div>
                  <h3 className="mb-1 text-[13px] font-bold text-slate-700"><T en="How you recovered afterwards (0–10)" ru="Baad mein recovery kaisi rahi (0–10)" /></h3>
                  <LineChart
                    title={lang === "ru" ? "Recovery pattern" : "Recovery pattern"}
                    labels={labels.map((l) => l.replace(/^(Day|Din) /, "D"))}
                    series={[
                      { name: lang === "ru" ? "Usi din baad" : "Later that day", colour: "#7c8cf8", points: logged.map((d) => point(d, "later_same_day")) },
                      { name: lang === "ru" ? "Agle din" : "Next day", colour: "#0db3aa", points: logged.map((d) => point(d, "24h")) },
                      { name: lang === "ru" ? "48 ghante" : "48 hours", colour: "#0a1f3d", points: logged.map((d) => point(d, "48h")) },
                    ]}
                  />
                </div>
              </div>
              <p className="mt-3 text-[11.5px] leading-5 text-slate-500"><T en="These charts show what you reported. Your physiotherapist decides what they mean for your programme." ru="Ye charts wohi dikhate hain jo aap ne bataya. In ka matlab aur programme par asar aap ke physiotherapist tay karte hain." /></p>
            </section>
          ) : null}

          {/* Notifications */}
          <section className="rv-glass p-5" aria-labelledby="notes">
            <div className="flex items-center justify-between gap-2">
              <h2 id="notes" className="flex items-center gap-2 font-heading text-lg font-bold text-navy-800"><Bell className="h-4.5 w-4.5 text-teal-600" aria-hidden="true" /> <T en="Notifications" ru="Notifications" /> {unread ? <span className="rv-chip rv-chip-rose">{unread}</span> : null}</h2>
              {unread ? <button type="button" onClick={markRead} disabled={pending} className="text-[12.5px] font-bold text-teal-700 underline-offset-2 hover:underline"><T en="Mark all read" ru="Sab parh liye" /></button> : null}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-slate-500"><T en="Nothing yet." ru="Abhi kuch nahi." /></p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {notifications.slice(0, 8).map((n) => (
                  <li key={n.id} className="py-2.5">
                    <p className="flex items-center gap-2 text-[13.5px] font-bold text-navy-800">
                      {!n.read_at ? <span className="h-2 w-2 rounded-full bg-teal-500" aria-label="unread" /> : null}
                      {n.title}
                      {n.severity === "urgent" ? <span className="rv-chip rv-chip-rose">!</span> : null}
                    </p>
                    {n.body ? <p className="text-[13px] leading-5 text-slate-600">{n.body}</p> : null}
                    <p className="mt-0.5 text-[11px] text-slate-400">{fmtDate(n.created_at, lang)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rv-glass p-5" aria-labelledby="mydata">
            <h2 id="mydata" className="font-heading text-base font-bold text-navy-800"><T en="Your data" ru="Aap ka data" /></h2>
            <p className="mt-1 text-[13px] leading-5 text-slate-600"><T en="Your record is yours: download a copy any time, or ask the clinic to delete your account." ru="Aap ka record aap ka hai: kabhi bhi copy download karein, ya clinic se account delete karne ko kahein." /></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rv-btn rv-btn-ghost !min-h-[40px] !text-[13px]" disabled={pending} onClick={() => startTransition(async () => {
                const r = await exportMyDataAction();
                if (!r.ok) return setDataNote(lang === "ru" ? "Download nahi ho saka. Dobara koshish karein." : "Could not prepare the download. Please try again.");
                const url = URL.createObjectURL(new Blob([r.json], { type: "application/json" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = r.filename;
                a.click();
                URL.revokeObjectURL(url);
                setDataNote(lang === "ru" ? "Aap ki copy download ho gayi." : "Your copy was downloaded.");
              })}><Download className="h-4 w-4" aria-hidden="true" /> <T en="Download my data" ru="Mera data download karein" /></button>
              <button type="button" className="rv-btn rv-btn-danger !min-h-[40px] !text-[13px]" disabled={pending} onClick={() => {
                if (!window.confirm(lang === "ru" ? "Kya aap clinic se apna RehabVerse account aur record delete karne ko kehna chahte hain?" : "Ask the clinic to delete your RehabVerse account and records?")) return;
                startTransition(async () => {
                  const r = await requestDeletionAction();
                  setDataNote(r.ok ? (lang === "ru" ? "Aap ki request clinic ko bhej di gayi. Wo aap se email par rabta karenge." : "Your request was sent to the clinic. They will contact you by email.") : (lang === "ru" ? "Request nahi bheji ja saki. Dobara koshish karein." : "Could not send the request. Please try again."));
                });
              }}><Trash2 className="h-4 w-4" aria-hidden="true" /> <T en="Ask to delete my account" ru="Account delete karne ko kahein" /></button>
            </div>
            {dataNote ? <p className="mt-2 text-[13px] font-semibold text-teal-800" role="status">{dataNote}</p> : null}
          </section>

          {!live && !openAssessment && state !== "new" ? (
            <section className="rv-glass p-5 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-teal-600" aria-hidden="true" />
              <p className="mt-2 text-[14px] text-slate-700"><T en="Need more help? You can send a new assessment." ru="Aur madad chahiye? Naya assessment bhej sakte hain." /></p>
              <Link href="/rehabverse/start" className="rv-btn rv-btn-primary mt-3"><T en="New assessment" ru="Naya assessment" /></Link>
            </section>
          ) : null}
        </div>

        <aside className="order-1 space-y-3 lg:sticky lg:top-24 lg:order-2">
          <GuideStage beats={beats} restartKey={state} extraTopics={[TOPIC_LOCKED, TOPIC_MISSED]} compact />
          <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12px] leading-5 text-rose-900">
            <b><T en="Not an emergency service." ru="Ye emergency service nahi." /></b>{" "}
            <T en="For chest pain, trouble breathing, sudden weakness or numbness, or loss of bladder/bowel control, call your local emergency number (for example 1122 in much of Pakistan) or go to the nearest emergency department." ru="Seene mein dard, saans mein mushkil, achanak kamzori/sunn-pan, ya peshab/pakhane par control khatam hone par apna local emergency number (jaise Pakistan mein aksar jagah 1122) milayein ya qareebi emergency department jayein." />
          </p>
        </aside>
      </div>
    </div>
  );
}
