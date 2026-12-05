"use client";

import { useEffect, useState, useTransition } from "react";
import { getDpAssessmentAction, saveDpAssessmentAction, type DpInput, type DpRecord } from "@/app/admin/(dashboard)/rehabverse/research-room/actions";

/**
 * DRAFT for Dr. Raza's review. Baseline McKenzie-based assessment of a study participant: repeated movements, directional preference, centralization, peripheralization,
 * and how the assessing therapist is qualified. The wording of every option is a proposal; the database stores the answers and works out the pathway (the page never decides it).
 * The record shows no group. Corrections are saved as a new revision; nothing is edited or deleted.
 */
const MOVEMENTS: [string, string][] = [
  ["repeated_flexion_standing", "Repeated flexion in standing"], ["repeated_extension_standing", "Repeated extension in standing"],
  ["repeated_flexion_lying", "Repeated flexion in lying"], ["repeated_extension_lying", "Repeated extension in lying"],
  ["sustained_extension_lying", "Sustained extension in lying"], ["side_glide_left", "Side glide to the left"], ["side_glide_right", "Side glide to the right"],
];
const EFFECTS: [string, string][] = [["better", "Better"], ["worse", "Worse"], ["no_change", "No change"], ["centralizing", "Centralizing"], ["peripheralizing", "Peripheralizing"]];
const DP: [string, string][] = [["extension", "Extension"], ["flexion", "Flexion"], ["lateral_left", "Lateral (left)"], ["lateral_right", "Lateral (right)"], ["none", "No directional preference"]];
const YNN: [string, string][] = [["yes", "Yes"], ["no", "No"], ["not_assessed", "Not assessed"]];
const DISTAL: [string, string][] = [["central_back", "Central back"], ["buttock", "Buttock"], ["thigh", "Thigh"], ["below_knee", "Below the knee"], ["no_leg_symptoms", "No leg symptoms"]];
const CRED: [string, string][] = [["mckenzie_credentialed", "McKenzie credentialed"], ["mckenzie_diploma", "McKenzie diploma"], ["mckenzie_trained_not_credentialed", "McKenzie trained, not credentialed"], ["not_mckenzie_trained", "Not McKenzie trained"]];
const label = (list: [string, string][], v: string) => list.find(([k]) => k === v)?.[1] ?? v;

type Row = { on: boolean; before: string; after: string; effect: string };
const emptyRows = (): Record<string, Row> => Object.fromEntries(MOVEMENTS.map(([k]) => [k, { on: false, before: "", after: "", effect: "" }]));

export function DpAssessmentForm({ patientId }: { patientId: string }) {
  const [rec, setRec] = useState<DpRecord | null | undefined>(undefined);
  const [rows, setRows] = useState(emptyRows);
  const [f, setF] = useState({ dp: "", cent: "", peri: "", d0: "", d1: "", cred: "", note: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => { let alive = true; getDpAssessmentAction(patientId).then((r) => { if (alive) setRec(r); }); return () => { alive = false; }; }, [patientId]);
  if (rec === undefined || rec === null) return null; // not live yet, or not allowed: nothing is shown

  const chosen = MOVEMENTS.filter(([k]) => rows[k].on);
  const numOk = (v: string) => /^([0-9]|10)$/.test(v);
  const complete = chosen.length > 0 && chosen.every(([k]) => numOk(rows[k].before) && numOk(rows[k].after) && rows[k].effect) && f.dp && f.cent && f.peri && f.d0 && f.d1 && f.cred;
  const set = (k: string, patch: Partial<Row>) => setRows((r) => ({ ...r, [k]: { ...r[k], ...patch } }));

  const save = () => start(async () => {
    const input: DpInput = {
      movements: chosen.map(([k]) => ({ movement: k, pain_before: Number(rows[k].before), pain_after: Number(rows[k].after), effect: rows[k].effect })),
      directional_preference: f.dp, centralization: f.cent, peripheralization: f.peri, most_distal_before: f.d0, most_distal_after: f.d1, assessor_credential: f.cred, assessor_note: f.note.trim(),
    };
    const r = await saveDpAssessmentAction(patientId, input);
    if (r.ok) { setMsg(`Saved (revision ${r.revision}). Pathway: ${r.pathway === "dp_positive" ? "directional exercises" : "standardized alternative programme"}.`); setRec(await getDpAssessmentAction(patientId)); }
    else setMsg(r.error);
  });

  return (
    <details className="mt-2 rounded-xl border border-amber-300 bg-amber-50/40 p-3 text-[13px]">
      <summary className="cursor-pointer font-bold text-navy-800">Baseline McKenzie-based assessment <span className="ml-1 rounded bg-amber-200 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900">DRAFT for review</span></summary>
      <div className="mt-2 space-y-3">
        <p className="text-slate-700">Draft form for Dr. Raza&apos;s review: the options below are proposals. The record holds no group. A correction is saved as a new revision.</p>
        {rec.recorded ? (
          <p className="rounded-lg bg-white p-2 font-semibold text-slate-800" role="status">
            Latest (revision {rec.revision} of {rec.revisions}): directional preference {label(DP, rec.directional_preference).toLowerCase()}; centralization {label(YNN, rec.centralization).toLowerCase()}; peripheralization {label(YNN, rec.peripheralization).toLowerCase()}; therapist: {label(CRED, rec.assessor_credential).toLowerCase()}.
            {" "}Pathway: <b>{rec.pathway === "dp_positive" ? "directional exercises (DP-positive)" : "standardized alternative active programme (no directional preference)"}</b>.
            {rec.assessor_credential !== "mckenzie_credentialed" ? <span className="mt-1 block text-amber-900">This therapist is not McKenzie credentialed: describe the intervention as &quot;McKenzie-informed&quot;.</span> : null}
          </p>
        ) : <p className="font-semibold text-slate-600">No assessment recorded yet.</p>}

        <fieldset className="space-y-1"><legend className="font-bold">Repeated movements tested (tick those tested)</legend>
          {MOVEMENTS.map(([k, l]) => (
            <div key={k} className="grid grid-cols-[auto,1fr] items-center gap-x-2 gap-y-1 rounded-lg bg-white p-2 sm:grid-cols-[auto,1.4fr,64px,64px,1fr]">
              <input type="checkbox" checked={rows[k].on} onChange={(e) => set(k, { on: e.target.checked })} aria-label={l} />
              <span className="font-semibold">{l}</span>
              {rows[k].on ? <>
                <input className="rv-input" inputMode="numeric" placeholder="Pain before (0–10)" aria-label={`${l}: pain before, 0 to 10`} value={rows[k].before} onChange={(e) => set(k, { before: e.target.value })} />
                <input className="rv-input" inputMode="numeric" placeholder="Pain after (0–10)" aria-label={`${l}: pain after, 0 to 10`} value={rows[k].after} onChange={(e) => set(k, { after: e.target.value })} />
                <select className="rv-input" aria-label={`${l}: effect`} value={rows[k].effect} onChange={(e) => set(k, { effect: e.target.value })}><option value="">Effect…</option>{EFFECTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
              </> : null}
            </div>
          ))}
        </fieldset>

        <div className="grid gap-2 sm:grid-cols-2">
          <label>Directional preference<select className="rv-input mt-1" value={f.dp} onChange={(e) => setF({ ...f, dp: e.target.value })}><option value="">Choose…</option>{DP.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Assessing therapist&apos;s qualification<select className="rv-input mt-1" value={f.cred} onChange={(e) => setF({ ...f, cred: e.target.value })}><option value="">Choose…</option>{CRED.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Centralization<select className="rv-input mt-1" value={f.cent} onChange={(e) => setF({ ...f, cent: e.target.value })}><option value="">Choose…</option>{YNN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Peripheralization<select className="rv-input mt-1" value={f.peri} onChange={(e) => setF({ ...f, peri: e.target.value })}><option value="">Choose…</option>{YNN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Most distal symptom before<select className="rv-input mt-1" value={f.d0} onChange={(e) => setF({ ...f, d0: e.target.value })}><option value="">Choose…</option>{DISTAL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Most distal symptom after<select className="rv-input mt-1" value={f.d1} onChange={(e) => setF({ ...f, d1: e.target.value })}><option value="">Choose…</option>{DISTAL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        </div>
        <label className="block">Note (optional, up to 500 characters)<textarea className="rv-input mt-1" rows={2} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        {msg ? <p className="font-semibold text-slate-700" role="status">{msg}</p> : null}
        <button type="button" className="rv-btn rv-btn-primary !min-h-[38px] !text-[13px]" disabled={pending || !complete} onClick={save}>{rec.recorded ? "Save as a new revision" : "Save assessment"}</button>
      </div>
    </details>
  );
}
