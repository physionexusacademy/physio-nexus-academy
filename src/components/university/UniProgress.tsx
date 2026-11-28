"use client";

import { useEffect } from "react";

/**
 * Marks what the student has finished, from the PNA Teacher progress kept on this device (nothing is sent anywhere). It reads the same storage key
 * as src/lib/teacher/progress.ts directly, so the progress library is not pulled into the page (and the worker):
 * [data-uni-lesson="slug"] gets data-done, and every [data-uni-lessons="a,b"] box fills its .uni-prog-n text and .uni-prog-bar width.
 */
export function UniProgress() {
  useEffect(() => {
    let done: Record<string, unknown> = {};
    try {
      const saved = JSON.parse(localStorage.getItem("pna-teacher-progress-v1") ?? "null") as { lessons?: Record<string, { completedAt?: unknown }> } | null;
      for (const [slug, rec] of Object.entries(saved?.lessons ?? {})) if (rec && typeof rec.completedAt === "string") done[slug] = true;
    } catch {
      return;
    }
    document.querySelectorAll<HTMLElement>("[data-uni-lesson]").forEach((el) => {
      if (done[el.dataset.uniLesson ?? ""]) el.dataset.done = "1";
    });
    document.querySelectorAll<HTMLElement>("[data-uni-lessons]").forEach((el) => {
      const list = (el.dataset.uniLessons ?? "").split(",").filter(Boolean);
      const n = list.filter((slug) => done[slug]).length;
      const text = el.querySelector<HTMLElement>(".uni-prog-n");
      if (text) text.textContent = list.length ? `${n} of ${list.length} lectures completed` : "Lectures in preparation";
      const bar = el.querySelector<HTMLElement>(".uni-prog-bar > i");
      if (bar) bar.style.width = list.length ? `${Math.round((n / list.length) * 100)}%` : "0%";
    });
  }, []);
  return null;
}
