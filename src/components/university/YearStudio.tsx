"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid } from "lucide-react";

export type StudioCourse = { slug: string; code: string; title: string; node: ReactNode };

/**
 * A year page used to print every course (up to twelve) one under the other. Now it shows ONE thing at a time: the course cards, or the one
 * course the student opened (cards link to #dpt-101; the back button, the previous/next buttons and the browser's back button all work).
 * Every course section stays in the page's HTML (the others are only hidden), so search engines still read all of it.
 */
export function YearStudio({ grid, courses }: { grid: ReactNode; courses: StudioCourse[] }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.replace("#", "");
      setActive(courses.some((c) => c.slug === h) ? h : null);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [courses]);
  useEffect(() => {
    if (active !== null) window.scrollTo({ top: 0, behavior: "auto" });
  }, [active]);
  const go = useCallback((slug: string | null) => {
    const url = window.location.pathname + window.location.search + (slug ? `#${slug}` : "");
    window.history.pushState(null, "", url);
    setActive(slug);
  }, []);
  const i = active ? courses.findIndex((c) => c.slug === active) : -1;
  const prev = i > 0 ? courses[i - 1] : null;
  const next = i >= 0 && i < courses.length - 1 ? courses[i + 1] : null;
  return (
    <div className="uni-studio" data-view={active ? "course" : "grid"}>
      {active && (
        <div className="uni-studio-bar">
          <div className="uni-wrap uni-studio-bar-in">
            <button type="button" className="uni-studio-back" onClick={() => go(null)}><LayoutGrid size={16} aria-hidden="true" /> All courses</button>
            <span className="uni-studio-pos">Course {i + 1} of {courses.length}</span>
            <span className="uni-studio-step">
              <button type="button" aria-label={prev ? `Previous course: ${prev.title}` : "No previous course"} disabled={!prev} onClick={() => prev && go(prev.slug)}><ArrowLeft size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={next ? `Next course: ${next.title}` : "No next course"} disabled={!next} onClick={() => next && go(next.slug)}><ArrowRight size={16} aria-hidden="true" /></button>
            </span>
          </div>
        </div>
      )}
      <div hidden={active !== null}>{grid}</div>
      {courses.map((c) => <div key={c.slug} hidden={active !== c.slug}>{c.node}</div>)}
    </div>
  );
}
