"use client";

import { useId, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Clock3, PlayCircle, Search } from "lucide-react";

export type OutlineTopic = { t: string; href?: string; lesson?: string };
export type OutlineUnit = { title: string; topics: OutlineTopic[] };

/**
 * A course outline, one unit open at a time (the first by default) so a new student sees a short list, not 80 topics. A search box filters
 * topics across the whole course and opens the units that match. Closed units stay in the HTML (only collapsed and made inert).
 */
export function CourseOutline({ units }: { units: OutlineUnit[] }) {
  const base = useId();
  const [open, setOpen] = useState<number | "all" | null>(0);
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const shown = useMemo(() => units.map((u) => (!query || u.title.toLowerCase().includes(query) ? u.topics : u.topics.filter((t) => t.t.toLowerCase().includes(query)))), [units, query]);
  const matches = shown.reduce((a, s) => a + s.length, 0);
  const isOpen = (i: number) => (query ? shown[i].length > 0 : open === "all" || open === i);
  const starts = units.reduce<number[]>((a, u, i) => (a.push(i === 0 ? 1 : a[i - 1] + units[i - 1].topics.length), a), []);
  const first = units.flatMap((u) => u.topics).find((t) => t.href);
  return (
    <div className="uni-outline">
      <div className="uni-outline-tools">
        <label className="uni-find">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this book…" aria-label="Search this book" />
        </label>
        {!query && (
          <button type="button" className="uni-outline-all" onClick={() => setOpen(open === "all" ? 0 : "all")}>{open === "all" ? "Collapse" : "Expand all"}</button>
        )}
      </div>
      {first && !query && (
        <a href={first.href} className="uni-start"><span>Start reading</span> <ArrowRight size={16} aria-hidden="true" /></a>
      )}
      {query && <p className="uni-find-n" role="status">{matches ? `${matches} topic${matches === 1 ? "" : "s"} found` : "Nothing found. Try a shorter word."}</p>}
      <ol className="uni-units">
        {units.map((u, i) => {
          const id = `${base}-${i}`;
          const o = isOpen(i);
          const ready = u.topics.filter((t) => t.href).length;
          if (query && shown[i].length === 0) return null;
          return (
            <li key={u.title} className="uni-unit" data-open={o ? "true" : "false"}>
              <button type="button" className="uni-unit-btn" aria-expanded={o} aria-controls={id} onClick={() => setOpen(open === i ? null : i)}>
                <span className="uni-unit-n">Chapter {i + 1}</span>
                <strong className="uni-unit-title">{u.title}</strong>
                <span className="uni-unit-count">{ready === u.topics.length ? `${u.topics.length} topics` : `${ready}/${u.topics.length}`}</span>
                <ChevronDown className="uni-unit-chev" size={20} aria-hidden="true" />
              </button>
              <div id={id} className="uni-unit-body" role="region" aria-label={u.title} {...(o ? {} : { inert: true })}>
                <div className="uni-unit-inner">
                  <ul className="uni-topics">
                    {shown[i].map((t) => {
                      const ti = u.topics.indexOf(t);
                      const row = (
                        <>
                          <span className="uni-sec-n">{i + 1}.{ti + 1}</span>
                          <span className="uni-topic-t">{t.t}</span>
                          <span className="uni-leader" aria-hidden="true" />
                          <span className="uni-page">{t.href ? `p. ${starts[i] + ti}` : "soon"}</span>
                          <span className="uni-topic-icon" aria-hidden="true">{t.href ? <><PlayCircle size={16} className="uni-ic-play" /><CheckCircle2 size={16} className="uni-ic-done" /></> : <Clock3 size={16} />}</span>
                        </>
                      );
                      return (
                        <li key={t.t} className="uni-topic" {...(t.lesson ? { "data-uni-lesson": t.lesson } : {})}>
                          {t.href ? <a href={t.href} className="uni-topic-link">{row}</a> : <span className="uni-topic-link is-soon">{row}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
