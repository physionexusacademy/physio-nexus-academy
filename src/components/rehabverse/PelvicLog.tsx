"use client";

import { useEffect, useState } from "react";
import { readPelvic, writePelvic, type PelvicLogData } from "@/lib/rehabverse/pelvic-log";
import { useRvLang } from "./useLang";

const FIELDS: { k: keyof PelvicLogData; en: string; ru: string; max: number }[] = [
  { k: "hold", en: "Longest hold (seconds)", ru: "Sab se lamba hold (second)", max: 60 },
  { k: "reps", en: "Holds you finished", ru: "Kitne hold poore kiye", max: 30 },
  { k: "flicks", en: "Quick flicks you did", ru: "Kitne quick flick kiye", max: 60 },
  { k: "effort", en: "How hard was the squeeze? (0–10)", ru: "Squeeze kitna mushkil tha? (0–10)", max: 10 },
  { k: "leaks", en: "Leaks today (times)", ru: "Aaj peshab kitni baar nikla", max: 20 },
  { k: "pads", en: "Pads used today", ru: "Aaj kitne pad", max: 20 },
];

/** Self-timed log for the pelvic floor, because no camera can see the squeeze. It goes into the feedback note. */
export function PelvicLog({ sessionId }: { sessionId: string }) {
  const [lang] = useRvLang();
  const [d, setD] = useState<PelvicLogData>({});
  useEffect(() => setD(readPelvic(sessionId)), [sessionId]);
  const set = (k: keyof PelvicLogData, v: string) => {
    const n = v === "" ? undefined : Math.max(0, Math.min(FIELDS.find((f) => f.k === k)!.max, Math.round(Number(v))));
    const next = { ...d, [k]: Number.isFinite(n as number) ? n : undefined };
    setD(next); writePelvic(sessionId, next);
  };
  return (
    <section className="rv-glass p-4" aria-labelledby="pf-log">
      <h2 id="pf-log" className="font-heading text-lg font-bold text-navy-800">{lang === "ru" ? "Pelvic floor log (aap khud likhein)" : "Pelvic floor log (you note it)"}</h2>
      <p className="mt-1 text-[13px] leading-5 text-slate-600">{lang === "ru" ? "Camera squeeze ko dekh nahi sakta, is liye aap apna waqt aur ginti yahan likhein. Ye aap ke feedback mein physiotherapist tak jayega. Khali chhor sakti hain." : "A camera cannot see the squeeze, so note your own timing and counts here. It goes to your physiotherapist in your feedback. You can leave it empty."}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.k} className="grid gap-1 text-[13.5px] font-semibold text-slate-700">{lang === "ru" ? f.ru : f.en}
            <input type="number" inputMode="numeric" min={0} max={f.max} value={d[f.k] ?? ""} onChange={(e) => set(f.k, e.target.value)} className="rv-input !min-h-[44px]" />
          </label>
        ))}
      </div>
    </section>
  );
}
