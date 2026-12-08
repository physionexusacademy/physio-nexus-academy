"use client";

import { useEffect } from "react";

/** Ticks the lessons already finished on this device, from the same PNA Teacher progress the Academia pages read. */
export function CourseProgress() {
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("pna-teacher-progress-v1") ?? "null") as { lessons?: Record<string, { completedAt?: unknown }> } | null;
      const lessons = saved?.lessons ?? {};
      const items = document.querySelectorAll<HTMLElement>("[data-cc-lesson]:not([data-cc-lesson=''])");
      let n = 0;
      items.forEach((el) => {
        const rec = lessons[el.dataset.ccLesson ?? ""];
        if (rec && typeof rec.completedAt === "string") { el.dataset.done = "1"; n += 1; }
      });
      const p = document.getElementById("cc-progress");
      if (p) p.textContent = `${n} of ${items.length} lessons finished on this device (guides are not tracked).`;
    } catch { /* progress is optional */ }
  }, []);
  return null;
}
