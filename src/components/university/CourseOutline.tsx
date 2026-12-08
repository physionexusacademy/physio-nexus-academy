"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export type OutlineUnit = { title: string; ready: number; total: number; preview: string[]; body: ReactNode };

/**
 * A course outline as a set of dropdowns: every unit is closed until it is clicked, and opens with a smooth slide. The topic lists are sent
 * in the page's HTML (closed units are only visually collapsed and made inert), so search engines and "find in page" still see every topic.
 * "Open all" / "Close all" are for people who want the whole outline at once.
 */
export function CourseOutline({ units }: { units: OutlineUnit[] }) {
  const base = useId();
  const [open, setOpen] = useState<boolean[]>(() => units.map((_, i) => i === 0));
  const allOpen = open.every(Boolean);
  const toggle = (i: number) => setOpen((o) => o.map((v, k) => (k === i ? !v : v)));
  return (
    <div className="uni-outline">
      <div className="uni-outline-bar">
        <span>{units.length} units</span>
        <button type="button" className="uni-outline-all" onClick={() => setOpen(units.map(() => !allOpen))}>
          {allOpen ? "Close all" : "Open all"}
        </button>
      </div>
      <ol className="uni-units">
        {units.map((u, i) => {
          const id = `${base}-${i}`;
          const isOpen = open[i];
          return (
            <li key={u.title} className="uni-unit" data-open={isOpen ? "true" : "false"}>
              <button type="button" className="uni-unit-btn" aria-expanded={isOpen} aria-controls={id} onClick={() => toggle(i)}>
                <span className="uni-unit-n">Unit {i + 1}</span>
                <strong className="uni-unit-title">{u.title}</strong>
                <span className="uni-unit-count">{u.total} topics</span>
                <ChevronDown className="uni-unit-chev" size={20} aria-hidden="true" />
                {!isOpen && (
                  <span className="uni-unit-peek">
                    {u.preview.join(" · ")}{u.total > u.preview.length ? ` · +${u.total - u.preview.length} more` : ""}
                    <em>Tap to see all {u.total} topics</em>
                  </span>
                )}
              </button>
              <div id={id} className="uni-unit-body" role="region" aria-label={u.title} {...(isOpen ? {} : { inert: true })}>
                <div className="uni-unit-inner">{u.body}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
