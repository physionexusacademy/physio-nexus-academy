"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck } from "lucide-react";
import { aiAuditForAction, aiAuditSaveAction, type AiAudit } from "@/app/admin/(dashboard)/rehabverse/research-room/actions";
import type { AdminAiConversation, AdminAssessment } from "@/lib/rehabverse/api-types";

const FIELDS: [keyof AdminAssessment, string][] = [
  ["onset", "How it started"], ["possible_cause", "Possible cause"], ["aggravating", "Makes it worse"], ["relieving", "Eases it"], ["functional_limitations", "What it limits"],
  ["previous_treatment", "Earlier treatment"], ["medical_conditions", "Medical conditions"], ["medications", "Medicines"], ["other_symptoms", "Other symptoms"], ["own_words", "In their own words"],
];

/**
 * A second look at an AI-organised history, for the AI group only: the patient's own words on the left, what the AI organised on the right, and three counts (left out, wrong,
 * made up). It is a separate step, NOT part of the timed review: it never adds to the therapist's minutes. Saved once; cannot be edited.
 */
export function AiAccuracyAudit({ assessment, conversation }: { assessment: AdminAssessment; conversation: AdminAiConversation }) {
  const router = useRouter();
  const [audit, setAudit] = useState<AiAudit | undefined>(undefined);
  const [counts, setCounts] = useState({ omissions: 0, errors: 0, fabrications: 0 });
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => { aiAuditForAction(assessment.id).then((r) => setAudit(r.ok ? r.audit : undefined)); }, [assessment.id]);
  if (audit === undefined) return null;   // not loaded, or the audit tables are not set up yet
  const save = () => start(async () => {
    setError(null);
    const r = await aiAuditSaveAction(assessment.id, counts, note);
    if (!r.ok) return setError(r.error);
    router.refresh();
    const again = await aiAuditForAction(assessment.id);
    if (again.ok) setAudit(again.audit);
  });
  const field = (key: keyof typeof counts, label: string, help: string) => (
    <label className="block text-[13px]"><span className="font-bold text-navy-800">{label}</span> <span className="text-slate-500">{help}</span>
      <input type="number" min={0} max={50} inputMode="numeric" className="rv-input mt-1 w-24" disabled={!!audit} value={audit ? audit[key] : counts[key]} onChange={(e) => setCounts((c) => ({ ...c, [key]: Math.max(0, Math.min(50, Number(e.target.value) || 0)) }))} /></label>
  );
  return (
    <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3" aria-label="AI accuracy audit" data-testid="ai-audit">
      <p className="flex items-center gap-2 text-[13.5px] font-bold text-navy-800"><ClipboardCheck className="h-4 w-4 text-teal-600" aria-hidden="true" /> AI accuracy audit {audit ? <span className="rv-chip rv-chip-teal">done</span> : null}</p>
      <p className="mt-1 text-[12.5px] leading-5 text-slate-600">Compare what the patient said with what the AI organised. This is a separate check: it is not timed and is not part of your review of the history.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div><h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-500">The patient&apos;s words</h3>
          <ol className="mt-1 space-y-1.5 text-[13px] leading-5">{conversation.messages.filter((m) => m.role === "patient").map((m, i) => <li key={i} className="rounded-lg bg-white px-2.5 py-1.5">{m.text}</li>)}</ol></div>
        <div><h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-500">What the AI organised</h3>
          <dl className="mt-1 space-y-1.5 text-[13px] leading-5">
            <div className="rounded-lg bg-white px-2.5 py-1.5"><dt className="font-bold text-navy-800">Pain (0 to 10)</dt><dd>now {assessment.pain_now}{assessment.pain_worst !== null ? `, worst ${assessment.pain_worst}` : ""}{assessment.pain_best !== null ? `, best ${assessment.pain_best}` : ""}</dd></div>
            {FIELDS.map(([key, label]) => (assessment[key] ? <div key={key} className="rounded-lg bg-white px-2.5 py-1.5"><dt className="font-bold text-navy-800">{label}</dt><dd>{String(assessment[key])}</dd></div> : null))}
          </dl></div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {field("omissions", "Left out", "something the patient said that is missing")}
        {field("errors", "Wrong", "something in the summary that is incorrect")}
        {field("fabrications", "Made up", "something the patient never said")}
      </div>
      {audit ? (audit.note ? <p className="mt-2 text-[12.5px] text-slate-600">Note: {audit.note}</p> : null) : (
        <>
          <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={2} className="rv-input mt-3 w-full" placeholder="Note (optional)" aria-label="Audit note" />
          {error ? <p className="rv-error mt-2" role="alert">{error}</p> : null}
          <button type="button" className="rv-btn rv-btn-primary mt-2" disabled={pending} onClick={save}>Save the audit</button>
        </>
      )}
    </section>
  );
}
