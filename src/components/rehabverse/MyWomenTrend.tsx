"use client";

import { useEffect, useState } from "react";
import { myWomenLogsAction } from "@/app/rehabverse/actions";
import type { WomenLogRow } from "@/lib/rehabverse/women-monitor";
import { WomenTrend } from "./WomenTrend";

/** Shown after her feedback is sent: her own saved pelvic floor log. Loaded after a short wait so today's log is already saved. */
export function MyWomenTrend() {
  const [rows, setRows] = useState<WomenLogRow[]>([]);
  useEffect(() => { const t = setTimeout(() => { myWomenLogsAction().then((r) => setRows(r.ok ? r.rows : [])); }, 1500); return () => clearTimeout(t); }, []);
  return <WomenTrend rows={rows} />;
}
