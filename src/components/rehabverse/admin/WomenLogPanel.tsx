"use client";

import { useEffect, useState } from "react";
import { womenLogsAction } from "@/app/admin/(dashboard)/rehabverse/actions";
import { womenSuggestions, type WomenLogRow } from "@/lib/rehabverse/women-monitor";
import { WomenTrend } from "../WomenTrend";

/** Recovery monitoring for the therapist: the patient's own pelvic floor log as a trend. Hidden when she has logged nothing. */
export function WomenLogPanel({ patientId }: { patientId: string }) {
  const [rows, setRows] = useState<WomenLogRow[] | null>(null);
  useEffect(() => { womenLogsAction(patientId).then((r) => setRows(r.ok ? r.rows : null)); }, [patientId]);
  if (!rows || !rows.length) return null;
  return (
    <section id="women-log" className="rv-card p-5" aria-label="Pelvic floor log">
      <h3 className="mb-2 text-[15px] font-extrabold text-navy-800">Pelvic floor log (self-timed)</h3>
      <WomenTrend rows={rows} therapist />
      <ul className="mt-3 space-y-1.5" data-rv-women-suggestions>
        {womenSuggestions(rows).map((x) => <li key={x.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13.5px] leading-6"><span className="mr-2 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-bold uppercase text-navy-800">{x.suggests}</span>{x.en}</li>)}
      </ul>
      <p className="mt-2 text-[12px] text-slate-500">Rule-based suggestions from her own log, no AI. You decide; the next day&apos;s programme is always yours.</p>
    </section>
  );
}
