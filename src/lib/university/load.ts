/**
 * Reads the PNA University curriculum at build time (the pages are prebuilt and served from static assets), so none of it is bundled into the
 * Cloudflare worker. Each lesson link gets its real address from the PNA Teacher index (some lessons live under /manual-therapy).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Curriculum, UniCourse, UniYear } from "./types";

let cache: Curriculum | null = null;

export async function loadCurriculum(): Promise<Curriculum> {
  if (cache) return cache;
  const root = process.cwd();
  const data = JSON.parse(await readFile(path.join(root, "content", "university", "curriculum.json"), "utf8")) as Curriculum;
  const index = JSON.parse(await readFile(path.join(root, "public", "teacher-data", "index.json"), "utf8")) as { slug: string; href: string }[];
  const hrefOf = new Map(index.map((l) => [l.slug, l.href]));
  for (const y of data.years) for (const c of y.courses) for (const u of c.units) for (const t of u.topics) if (t.lesson) t.href = hrefOf.get(t.lesson) ?? `/learn/${t.lesson}`;
  cache = data;
  return data;
}

export const courseStats = (c: UniCourse) => {
  const topics = c.units.flatMap((u) => u.topics);
  return { topics: topics.length, ready: topics.filter((t) => t.lesson).length, lessons: [...new Set(topics.flatMap((t) => (t.lesson ? [t.lesson] : [])))] };
};

export const yearStats = (y: UniYear) => {
  const s = y.courses.map(courseStats);
  return { courses: y.courses.length, topics: s.reduce((a, b) => a + b.topics, 0), ready: s.reduce((a, b) => a + b.ready, 0) };
};

export async function findCourse(slug: string): Promise<{ year: UniYear; course: UniCourse } | null> {
  const data = await loadCurriculum();
  for (const year of data.years) for (const course of year.courses) if (course.code.toLowerCase() === slug) return { year, course };
  return null;
}
