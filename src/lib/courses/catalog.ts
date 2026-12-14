import "server-only";
import { readStaticJson } from "@/lib/static-json";
import type { Course, CourseModule } from "./catalog-data";

export type { Course, CourseModule };

/** The PNA Certified Courses, read from public/courses-data/catalog.json (written by `npm run build:offloaded-data`) so the list stays out of the Worker bundle. */
export async function loadCourses(): Promise<Course[]> {
  const courses = await readStaticJson<Course[]>("/courses-data/catalog.json");
  if (!courses?.length) throw new Error("public/courses-data/catalog.json is missing or empty (run npm run build:offloaded-data)");
  return courses;
}

export const moduleHref = (m: CourseModule) => m.href ?? `/learn/${m.lesson}`;

export async function courseBySlug(slug: string): Promise<Course | undefined> {
  return (await loadCourses()).find((c) => c.slug === slug);
}

/** Which courses a PNA Teacher lesson belongs to, and its place in each, so the lesson page can say so. */
export async function coursesForLesson(lessonSlug: string) {
  const out: { course: Course; index: number }[] = [];
  for (const course of await loadCourses()) {
    const index = course.modules.findIndex((m) => m.lesson === lessonSlug);
    if (index >= 0) out.push({ course, index });
  }
  return out;
}
