"use client";

import { useState, useTransition } from "react";
import { Download, KeyRound } from "lucide-react";
import { keyholderExportAction, type KeyholderExport } from "@/app/rehabverse/keyholder-actions";
import { EXPORT_COLUMNS, toCsv } from "@/lib/rehabverse/export-csv";

function save(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

/** The key holder's page: download the coded rows, the summary and the therapist usability scores; the key (which letter is which group) is a separate file. */
export function KeyholderRoom() {
  const [data, setData] = useState<KeyholderExport | null>(null);
  const [denied, setDenied] = useState(false);
  const [swap, setSwap] = useState(false);
  const [pending, start] = useTransition();
  const load = () => start(async () => { const r = await keyholderExportAction(swap); if (r.ok) { setData(r.data); setDenied(false); } else setDenied(true); });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rv-glass p-5">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold text-navy-800"><KeyRound className="h-6 w-6 text-teal-600" aria-hidden="true" /> Study key holder</h1>
        <p className="mt-2 text-[14px] leading-6 text-slate-700">The files here use the letters X and Y for the two groups. The key that says which letter is which group is a separate file: keep it away from the person who analyses the data until the analysis plan is locked.</p>
      </header>
      <section className="rv-glass space-y-3 p-5">
        <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={swap} onChange={(e) => setSwap(e.target.checked)} /> Swap the letters (X and Y trade places). Nothing is stored about this choice: only you know it.</label>
        <button type="button" className="rv-btn rv-btn-primary" disabled={pending} onClick={load}>{pending ? "Preparing…" : "Prepare the files"}</button>
        {denied ? <p className="rv-error" role="alert">This page is for the study's key holder. Sign in with the account that was named for it.</p> : null}
      </section>
      {data ? (
        <section className="rv-glass space-y-3 p-5" data-testid="keyholder-files">
          <p className="text-[14px] text-slate-700">{data.rows.length} rows for study {data.study}, prepared {new Date(data.generated_at).toLocaleString()}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rv-btn rv-btn-ghost" onClick={() => save(`${data.study}-rows.csv`, toCsv(data.rows, EXPORT_COLUMNS))}><Download className="h-4 w-4" aria-hidden="true" /> Rows (CSV)</button>
            <button type="button" className="rv-btn rv-btn-ghost" onClick={() => save(`${data.study}-summary.csv`, toCsv(data.summary, ["group", "timepoint", "n", "rmdq24_mean", "rmdq24_sd", "min_per_week_mean", "min_per_week_sd"]))}><Download className="h-4 w-4" aria-hidden="true" /> Summary (CSV)</button>
            <button type="button" className="rv-btn rv-btn-ghost" onClick={() => save(`${data.study}-therapist-sus.csv`, toCsv(data.therapist_sus, ["therapist", "sus"]))}><Download className="h-4 w-4" aria-hidden="true" /> Therapist usability (CSV)</button>
            <button type="button" className="rv-btn rv-btn-ghost" onClick={() => save(`${data.study}-KEY.txt`, `X = ${data.key.X === "ai" ? "AI assistant ON" : "AI assistant OFF"}\nY = ${data.key.Y === "ai" ? "AI assistant ON" : "AI assistant OFF"}\n`, "text/plain")}><Download className="h-4 w-4" aria-hidden="true" /> The key (separate file)</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
