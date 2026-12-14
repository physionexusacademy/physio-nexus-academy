import Link from "next/link";
import { Award, ArrowRight } from "lucide-react";
import { coursesForLesson, moduleHref } from "@/lib/courses/catalog";

/** Shown on a PNA Teacher lesson that is a module of a PNA Certified Course: where you are, what is next and how the certificate is earned. */
export async function CourseBanner({ lessonSlug }: { lessonSlug: string }) {
  const found = await coursesForLesson(lessonSlug);
  if (found.length === 0) return null;
  return (
    <div className="mx-auto mt-6 max-w-3xl space-y-3" data-course-banner="v1">
      {found.map(({ course, index }) => {
        const next = course.modules[index + 1];
        return (
          <div key={course.slug} className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800">
            <p className="flex items-center gap-2 font-extrabold text-amber-900">
              <Award className="h-4 w-4" aria-hidden="true" /> Part of a PNA Certified Course
            </p>
            <p className="mt-1.5 leading-6">
              <b>{course.title}</b> · Module {index + 1} of {course.modules.length}. Finish all modules, then take the timed exam ({course.passPercent}% to pass) and earn a certificate you can verify online.
            </p>
            <p className="mt-3 flex flex-wrap gap-2">
              {next ? (
                <Link href={moduleHref(next)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800">
                  Next module: {next.title} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <Link href={`/courses/${course.slug}#exam`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800">
                  Last module done? Take the exam <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              <Link href={`/courses/${course.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-amber-400 bg-white px-4 py-2 font-bold text-amber-900 hover:bg-amber-100">
                See the whole course
              </Link>
            </p>
          </div>
        );
      })}
    </div>
  );
}
