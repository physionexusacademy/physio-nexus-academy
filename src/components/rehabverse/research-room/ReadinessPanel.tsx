"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Circle, ListChecks } from "lucide-react";
import { addValidationAction, readinessAction, type AiAuditSummary, type FeatureValidations, type Readiness } from "@/app/admin/(dashboard)/rehabverse/research-room/actions";

/**
 * Go-live checklist and the two features that stay OFF until a validation record is written. Everything marked "needed" is a decision or a document only the researcher can supply;
 * nothing here is filled in by the developer. `codeProblems` are what the code itself says is still missing (for example the exact AI model id).
 */
export function ReadinessPanel({ codeProblems }: { codeProblems: string[] }) {
  const [data, setData] = useState<{ readiness: Readiness; features: FeatureValidations; audit: AiAuditSummary } | null>(null);
  const [feature, setFeature] = useState<"camera" | "roman_urdu_ai">("camera");
  const [record, setRecord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const load = () => readinessAction().then((r) => { if (r.ok) setData(r); });
  useEffect(() => { void load(); }, []);
  if (!data) return null;
  const { readiness: r, features, audit } = data;
  const rows: [boolean, string][] = [
    [codeProblems.length === 0, codeProblems.length ? `AI configuration in the code: ${codeProblems[0]}` : "AI configuration in the code is valid"],
    [r.ai_config_registered, "A frozen AI configuration is registered"],
    [r.primary === "therapist_minutes_per_week", "Primary outcome is the therapist's time per patient per week"],
    [r.stop_rules_total > 0 && r.stop_rules_set === r.stop_rules_total, `Stop rules have wording and thresholds (${r.stop_rules_set} of ${r.stop_rules_total})`],
    [r.auto_release_off === true, "Automatic release of the next day is off (the physiotherapist opens every day)"],
    [r.english_only_rule === true, "Enrolment rule: English readers only until the Roman Urdu AI is validated"],
    [r.retention_years !== null && r.retention_years !== undefined, "Data retention period decided"],
    [!!r.consent_version, "Consent version recorded"],
    [!!r.ethics_ref, "Ethics approval recorded"],
    [r.assessor_named, "A blinded outcome assessor is named"],
    [r.keyholder_named, "A key holder (outside the clinic) is named"],
  ];
  const add = () => start(async () => {
    setError(null);
    const res = await addValidationAction(feature, record);
    if (!res.ok) return setError(res.error);
    setRecord("");
    await load();
  });
  return (
    <section className="rv-glass p-5" aria-labelledby="ready-h" data-testid="readiness">
      <h2 id="ready-h" className="flex items-center gap-2 font-heading text-lg font-bold text-navy-800"><ListChecks className="h-5 w-5 text-teal-600" aria-hidden="true" /> Go-live checklist</h2>
      <ul className="mt-2 space-y-1 text-[14px]">
        {rows.map(([done, text]) => <li key={text} className="flex items-start gap-2">{done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-label="done" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label="needed" />}<span>{text}</span></li>)}
      </ul>
      <h3 className="mt-4 font-heading text-[15px] font-bold text-navy-800">Features that stay off for participants until validated</h3>
      <p className="mt-1 text-[13px] text-slate-600">Camera form check: <b>{features.on.camera ? "on" : "off"}</b> (needs a validation record and the study&apos;s camera switch). Roman Urdu AI: <b>{features.on.roman_urdu_ai ? "on" : "off"}</b>{features.on.roman_urdu_ai ? "" : " (until then Roman Urdu readers cannot be enrolled, so both groups are treated alike)"}.</p>
      {features.records.length ? <ul className="mt-1 list-disc pl-5 text-[12.5px] text-slate-600">{features.records.map((x) => <li key={x.created_at + x.feature}>{x.feature.replace(/_/g, " ")}: {x.record}</li>)}</ul> : null}
      <div className="mt-2 grid gap-2 sm:grid-cols-[10rem_1fr_auto]">
        <select className="rv-input" aria-label="Feature" value={feature} onChange={(e) => setFeature(e.target.value as "camera" | "roman_urdu_ai")}><option value="camera">Camera form check</option><option value="roman_urdu_ai">Roman Urdu AI</option></select>
        <input className="rv-input" aria-label="Validation record" placeholder="What was validated, by whom, and where the report is (10+ characters)" value={record} maxLength={500} onChange={(e) => setRecord(e.target.value)} />
        <button type="button" className="rv-btn rv-btn-ghost" disabled={pending || record.trim().length < 10} onClick={add}>Record validation</button>
      </div>
      {error ? <p className="rv-error mt-1" role="alert">{error}</p> : null}
      <h3 className="mt-4 font-heading text-[15px] font-bold text-navy-800">AI accuracy audit (AI group only)</h3>
      <p className="mt-1 text-[13px] text-slate-600">{audit.audited} audited, {audit.waiting} waiting. Left out {audit.omissions}, wrong {audit.errors}, made up {audit.fabrications}. Done from each patient&apos;s record, separately from the timed review.</p>
    </section>
  );
}
