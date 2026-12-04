"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { submitOutsideAiAction, submitSusAction, withdrawAction, type MyStudy } from "@/app/rehabverse/study-actions";
import { CONSENT_PLACEHOLDER, OUTSIDE_AI_QUESTION, SUS_ITEMS, providerStatement } from "@/lib/rehabverse/study-text";

type Study = Extract<MyStudy, { in_study: true }>;
const TP: Record<string, string> = { w2: "2 weeks", w6: "6 weeks", w12: "12 weeks" };

/** What a participant sees about the study. The same screen for every participant: nothing on it depends on the group. */
export function StudyPage({ study, language }: { study: Study; language: "en" | "ru" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sus, setSus] = useState<(number | null)[]>(Array.from({ length: 10 }, () => null));
  const [confirm, setConfirm] = useState<"ai_only" | "study" | null>(null);
  const [reason, setReason] = useState("");
  const done = (r: { ok: boolean; error?: string }) => { if (!r.ok) setError(r.error ?? "failed"); else { setError(null); setConfirm(null); router.refresh(); } };
  const susDue = study.due.some((d) => d.kind === "sus");
  return (
    <div className="container-content pb-20 pt-6 sm:pt-9">
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold text-navy-800"><ShieldCheck className="h-6 w-6 text-teal-600" aria-hidden="true" /> The research study</h1>

        <section className="rv-glass p-5" aria-labelledby="st-about">
          <h2 id="st-about" className="font-heading text-lg font-bold text-navy-800">About the study</h2>
          <p className="mt-2 whitespace-pre-line text-[14px] leading-6 text-slate-700">{CONSENT_PLACEHOLDER}</p>
          <p className="mt-2 text-[14px] leading-6 text-slate-700" data-testid="provider-statement">{providerStatement(language)}</p>
          {study.consent_version ? <p className="mt-2 text-[12px] text-slate-500">Consent version {study.consent_version}</p> : null}
        </section>

        {study.withdrawn_study ? (
          <p className="rv-glass p-5 text-[14px] text-slate-700" role="status">You have left the study. No more study information is collected. Your physiotherapy care continues as normal.</p>
        ) : (
          <>
            {study.due.length ? (
              <section className="rv-glass p-5" aria-labelledby="st-due">
                <h2 id="st-due" className="font-heading text-lg font-bold text-navy-800">Questions for the study</h2>
                {study.due.filter((d): d is Extract<Study["due"][number], { kind: "outside_ai" }> => d.kind === "outside_ai").map((d) => (
                  <div key={d.timepoint} className="mt-3 rounded-xl border border-slate-200 p-3">
                    <p className="text-[14px] font-bold text-navy-800">After {TP[d.timepoint]}</p>
                    <p className="mt-1 text-[14px] text-slate-700">{OUTSIDE_AI_QUESTION[language]}</p>
                    <div className="mt-2 flex gap-2">
                      {[true, false].map((v) => <button key={String(v)} type="button" className="rv-btn rv-btn-ghost" disabled={pending} onClick={() => start(async () => done(await submitOutsideAiAction(d.timepoint, v, language)))}>{v ? "Yes" : "No"}</button>)}
                    </div>
                  </div>
                ))}
                {susDue ? (
                  <div className="mt-3 rounded-xl border border-slate-200 p-3">
                    <p className="text-[14px] font-bold text-navy-800">How easy was the platform to use?</p>
                    <ol className="mt-2 space-y-3">
                      {SUS_ITEMS.map((text, i) => (
                        <li key={i} className="text-[13.5px]">
                          <span className="block text-slate-700">{i + 1}. {text}</span>
                          <span className="mt-1 flex gap-1" role="radiogroup" aria-label={`Statement ${i + 1}`}>
                            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={sus[i] === n} onClick={() => setSus((a) => a.map((v, k) => (k === i ? n : v)))} className={"rv-pill !min-h-[40px] !min-w-[40px] " + (sus[i] === n ? "rv-pill-on" : "")}>{n}</button>)}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-2 text-[12px] text-slate-500">1 = lowest, 5 = highest.</p>
                    <button type="button" className="rv-btn rv-btn-primary mt-2" disabled={pending || sus.some((v) => v === null)} onClick={() => start(async () => done(await submitSusAction(sus as number[], language)))}>Send my answers</button>
                  </div>
                ) : null}
              </section>
            ) : null}

            <section className="rv-glass p-5" aria-labelledby="st-leave">
              <h2 id="st-leave" className="font-heading text-lg font-bold text-navy-800">You can leave at any time</h2>
              <p className="mt-1 text-[14px] leading-6 text-slate-700">Leaving does not change the physiotherapy care you receive.</p>
              {study.withdrawn_ai ? <p className="mt-2 text-[13.5px] text-slate-700" role="status">You have stopped using the AI assistant. It stays off for you.</p> : null}
              {confirm ? (
                <div className="mt-3 space-y-2">
                  <p className="text-[14px] font-bold text-navy-800">{confirm === "ai_only" ? "Stop using the AI assistant, and stay in the study?" : "Leave the study completely? No more study information will be collected."}</p>
                  <label className="rv-label" htmlFor="wd-reason">Why? (optional)</label>
                  <input id="wd-reason" className="rv-input" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rv-btn rv-btn-danger" disabled={pending} onClick={() => start(async () => done(await withdrawAction(confirm, reason)))}>Yes, confirm</button>
                    <button type="button" className="rv-btn rv-btn-ghost" disabled={pending} onClick={() => setConfirm(null)}>No, go back</button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {!study.withdrawn_ai ? <button type="button" className="rv-btn rv-btn-ghost" onClick={() => setConfirm("ai_only")}>Stop using the AI assistant</button> : null}
                  <button type="button" className="rv-btn rv-btn-ghost" onClick={() => setConfirm("study")}>Leave the study</button>
                </div>
              )}
            </section>
          </>
        )}
        {error ? <p className="rv-error" role="alert">Could not save ({error}).</p> : null}
      </div>
    </div>
  );
}
