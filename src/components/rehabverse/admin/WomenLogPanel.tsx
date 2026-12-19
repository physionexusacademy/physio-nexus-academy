"use client";

import { useEffect, useState } from "react";
import { womenLogsAction } from "@/app/admin/(dashboard)/rehabverse/actions";
import type { WomenLogRow } from "@/lib/rehabverse/women-monitor";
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
    </section>
  );
}
