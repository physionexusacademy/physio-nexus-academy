import { ArrowRight } from "lucide-react";
import type { RelatedLesson } from "@/lib/teacher/related-lessons";

/** "Keep learning": plain server-rendered links to the closest lessons (they are in the HTML, so search engines follow them). */
export function RelatedLessons({ lessons, area }: { lessons: RelatedLesson[]; area: string }) {
  if (!lessons.length) return null;
  return (
    <nav aria-labelledby="pna-keep-learning" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" data-pna-related-lessons>
      <h2 id="pna-keep-learning" className="text-base font-extrabold text-navy-800">Keep learning: related {area} lessons</h2>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {lessons.map((l) => (
          <li key={l.href}>
            <a href={l.href} className="group flex items-start gap-1.5 rounded-lg px-1.5 py-1 text-sm font-semibold text-teal-800 hover:bg-teal-50 hover:underline">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
              <span>{l.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
