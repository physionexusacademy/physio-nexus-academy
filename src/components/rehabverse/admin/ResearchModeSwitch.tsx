"use client";

import { useState, useTransition } from "react";
import { FlaskConical, Pause, Play } from "lucide-react";
import { setResearchModeAction } from "@/app/admin/(dashboard)/rehabverse/actions";
import type { ResearchMode } from "@/lib/rehabverse/api";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Research mode switch (admin only; the database refuses anyone else). OFF pauses the study: no new enrolment or randomisation, new accounts are approved as
 * ordinary patients, and the camera and AI follow the normal rules for everyone NOT enrolled. People already enrolled keep the study rules at all times.
 * Every change needs a reason and is written to the log.
 */
export function ResearchModeSwitch({ value }: { value: ResearchMode }) {
  const [on, setOn] = useState(value.on);
  const [log, setLog] = useState(value.log);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const next = !on;
  const submit = () => {
    start(async () => {
      const r = await setResearchModeAction(next, reason.trim());
      if (r.ok) {
        setLog([{ on: r.on, reason: reason.trim(), at: new Date().toISOString() }, ...log].slice(0, 10));
        setOn(r.on); setAsking(false); setReason("");
        setNote(r.on ? "Research mode is ON. Enrolment is open again." : "Research mode is OFF. The study is paused; normal use and demos are fine.");
      } else setNote(r.error === "give a short reason" ? "Please give a short reason (at least 5 characters)." : "Could not change research mode.");
    });
  };
  return (
    <section className={"rounded-2xl border bg-white p-4 shadow-sm " + (on ? "border-teal-300" : "border-amber-300")} aria-labelledby="research-mode" data-testid="research-mode">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="research-mode" className="flex items-center gap-2 font-heading text-base font-bold text-navy-800"><FlaskConical className="h-4 w-4 text-teal-600" aria-hidden="true" /> Research mode: <span className={on ? "text-teal-700" : "text-amber-700"} data-testid="research-mode-state">{on ? "ON" : "OFF (paused)"}</span></h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-slate-600">
            {on
              ? "The study runs as set up. Turn it off for normal use or a demo: enrolment stops, new accounts are approved as ordinary patients. People already enrolled keep their study rules, so the trial is not affected."
              : "The study is paused. No one is enrolled or randomised; new accounts are approved normally and the camera and AI work as usual for people who are not enrolled. Enrolled participants still follow the study rules (Group B never gets an AI). Turn it back on before you enrol anyone."}
            {value.recruiting ? ` ${value.enrolled} enrolled so far.` : " No study is recruiting right now."}
          </p>
        </div>
        {!asking ? (
          <button type="button" className={"rv-btn !min-h-[40px] " + (on ? "rv-btn-ghost" : "rv-btn-primary")} onClick={() => { setAsking(true); setNote(null); }} data-testid="research-mode-toggle">
            {on ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />} {on ? "Turn OFF (pause study)" : "Turn ON (resume study)"}
          </button>
        ) : null}
      </div>
      {asking ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <label className="block text-[13px] font-semibold text-navy-800" htmlFor="research-mode-reason">Reason (kept in the log)</label>
          <input id="research-mode-reason" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px]" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder={next ? "e.g. Ethics approved, recruitment starts" : "e.g. Demo for supervisors"} />
          <div className="mt-2 flex gap-2">
            <button type="button" className="rv-btn rv-btn-primary !min-h-[38px]" disabled={pending || reason.trim().length < 5} onClick={submit} data-testid="research-mode-confirm">{pending ? "Saving…" : next ? "Confirm: turn ON" : "Confirm: turn OFF"}</button>
            <button type="button" className="rv-btn rv-btn-ghost !min-h-[38px]" disabled={pending} onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      ) : null}
      {note ? <p className="mt-2 text-[12.5px] font-semibold text-slate-700" role="status">{note}</p> : null}
      {log.length ? (
        <details className="mt-2 text-[12.5px] text-slate-600">
          <summary className="cursor-pointer font-semibold">Recent changes</summary>
          <ul className="mt-1 space-y-0.5">{log.map((l, i) => <li key={i}>{when(l.at)} · {l.on ? "ON" : "OFF"} · {l.reason}</li>)}</ul>
        </details>
      ) : null}
    </section>
  );
}
