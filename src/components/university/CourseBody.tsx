"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * The body of a course section (outline, outcomes, textbooks) as one dropdown, closed until it is opened by the button or by a link to the course
 * (/academia/year/1#dpt-101 opens DPT-101). A year page lists up to nine courses, so this keeps it short; the text stays in the page's HTML.
 */
export function CourseBody({ id, units, topics, children }: { id: string; units: number; topics: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  useEffect(() => {
    const sync = () => { if (window.location.hash === `#${id}`) setOpen(true); };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [id]);
  return (
    <div className="uni-cbody" data-open={open ? "true" : "false"}>
      <button type="button" className="uni-cbody-btn" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
        <span>{open ? "Hide topics" : `Show all ${topics} topics (${units} units)`}</span>
        <ChevronDown className="uni-cbody-chev" size={20} aria-hidden="true" />
      </button>
      <div id={bodyId} className="uni-cbody-panel" {...(open ? {} : { inert: true })}>
        <div className="uni-cbody-inner">{children}</div>
      </div>
    </div>
  );
}
