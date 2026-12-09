"use client";

import { useEffect, useState } from "react";

/** Ticks the lessons already finished on this device, from the same PNA Teacher progress the Academia pages read, and shows what to do next. */
export function CourseProgress({ firstHref, courseSlug }: { firstHref: string; courseSlug: string }) {
  const [state, setState] = useState<{ done: number; total: number; nextHref: string | null } | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("pna-teacher-progress-v1") ?? "null") as { lessons?: Record<string, { completedAt?: unknown }> } | null;
      const lessons = saved?.lessons ?? {};
      const items = Array.from(document.querySelectorAll<HTMLElement>("[data-cc-lesson]:not([data-cc-lesson=''])"));
      let done = 0;
      let nextHref: string | null = null;
      items.forEach((el) => {
        const rec = lessons[el.dataset.ccLesson ?? ""];
        if (rec && typeof rec.completedAt === "string") { el.dataset.done = "1"; done += 1; }
        else if (!nextHref) nextHref = el.querySelector("a")?.getAttribute("href") ?? null;
      });
      setState({ done, total: items.length, nextHref });
    } catch { /* progress is optional */ }
  }, []);
  const total = state?.total ?? 0;
  const done = state?.done ?? 0;
  const allDone = state !== null && total > 0 && done >= total;
  return (
    <div className="cc-rules" id="cc-progress" data-course={courseSlug}>
      {state && total > 0 && (
        <>
          <b>{done} of {total} lessons finished on this device</b>
          <div className="cc-bar"><i style={{ width: `${(done / total) * 100}%`, transition: "none" }} /></div>
        </>
      )}
      <span>
        {allDone
          ? "All lessons finished. Go to Step 2 and take the exam."
          : done > 0
            ? "Keep going: open the next lesson, finish it, and it is ticked here."
            : "Start with module 1. Open it, finish the lesson, and it is ticked here. (Guide modules are read-only and are not ticked.)"}
      </span>
      <p style={{ margin: 0, display: "flex", gap: 10, flexWrap: "wrap" }}>
        {allDone
          ? <a className="cc-btn" href="#exam">Go to the exam</a>
          : <a className="cc-btn" href={done > 0 && state?.nextHref ? state.nextHref : firstHref}>{done > 0 ? "Continue the course" : "Start module 1"}</a>}
        {!allDone && <a className="cc-btn alt" href="#exam">Already learned? Jump to the exam</a>}
      </p>
    </div>
  );
}
