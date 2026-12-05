"use client";

import { useEffect, useRef } from "react";
import { closeClockAction, openClockAction, pingClockAction } from "@/app/admin/(dashboard)/rehabverse/actions";

/**
 * Starts the server's review clock when a review is opened and keeps it alive. The browser sends no time at all: it only says "still here" every 30 seconds, and only
 * while the page is visible and the clinician has moved, clicked, typed or scrolled in the last minute. The server decides what counts as working time.
 * Identical for both study groups. `enabled=false` (a review that is already finished) starts nothing.
 */
export function useReviewClock(kind: "history_review" | "daily_review", refId: string, enabled: boolean) {
  const id = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let gone = false;
    let lastActive = Date.now();
    const touch = () => { lastActive = Date.now(); };
    const events = ["pointermove", "keydown", "click", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    openClockAction(kind, refId).then((r) => { if (gone) { if (r.id) closeClockAction(r.id, "close"); } else id.current = r.id; });
    const timer = window.setInterval(() => {
      if (id.current && document.visibilityState === "visible" && Date.now() - lastActive < 60_000) pingClockAction(id.current);
    }, 30_000);
    return () => {
      gone = true;
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch));
      if (id.current) { closeClockAction(id.current, "close"); id.current = null; }
    };
  }, [kind, refId, enabled]);
  return id;
}
