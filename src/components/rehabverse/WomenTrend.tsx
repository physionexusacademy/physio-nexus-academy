"use client";

import { womenTrend, type WomenLogRow } from "@/lib/rehabverse/women-monitor";
import { T } from "./useLang";

/** The patient's own pelvic floor log as a small line and one plain sentence. Used by the patient (after her feedback) and by the therapist. */
export function WomenTrend({ rows, therapist = false }: { rows: WomenLogRow[]; therapist?: boolean }) {
  if (!rows.length) return null;
  const t = womenTrend(rows);
  const w = 160, h = 40, max = Math.max(10, ...t.hold);
  const pts = t.hold.map((v, i) => `${t.hold.length === 1 ? w / 2 : (i / (t.hold.length - 1)) * w},${h - (v / max) * (h - 6) - 3}`).join(" ");
  return (
    <div data-rv-women-trend className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-[14px] leading-6 text-slate-800">
      <p className="font-bold text-rose-950"><T en="Your pelvic floor log" ru="Aap ka pelvic floor log" /> · {t.days}</p>
      {t.hold.length ? (
        <svg viewBox={`0 0 ${w} ${h}`} className="my-2 h-10 w-40" role="img" aria-label="Longest hold per day, in seconds">
          <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" className="text-rose-600" />
        </svg>
      ) : null}
      <p><T en={t.summary.en} ru={t.summary.ur} /></p>
      {t.effortHigh ? <p className="mt-1"><T en={therapist ? "Effort 8+ twice: she may be working too hard." : "You rated the effort very high twice. Try a little gentler and tell your physiotherapist."} ru={therapist ? "Do dafa effort 8+: zyada zor lag raha hai." : "Aap ne do dafa effort bohat zyada bataya. Thora halka karein aur physiotherapist ko batayein."} /></p> : null}
      {therapist ? <p className="mt-1 text-[12px] text-slate-500">Self-timed by the patient. Not a measurement of pelvic floor strength: use it with your hands-on assessment.</p> : null}
    </div>
  );
}
