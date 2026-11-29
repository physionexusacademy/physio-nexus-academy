import type { TeacherLessonMeta } from "./types";

/**
 * Related lessons for the "Keep learning" block under every lesson (internal links Google can crawl).
 * Pure and deterministic, computed at build time from the lesson index; nothing here is bundled with lesson text.
 *
 * Each lesson gets: the previous and the next lesson of its own area and of the whole list (two rings, so every lesson is linked from at least two others and none is left
 * without an inbound link), then the lessons whose titles and key words are closest to it (IDF-weighted word overlap, same area counts extra).
 */
const STOP = new Set(
  "about after again also and are because been before being between both can could does each for from have into more most only other over same some such than that their them then there these they this those through under what when where which while will with without your you its the how why not use used using made make".split(" "),
);
const words = (text: string): string[] => [...new Set((text.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, "")))];

type Prepared = { lessons: TeacherLessonMeta[]; title: Map<string, Set<string>>; key: Map<string, Set<string>>; idf: Map<string, number>; ring: Map<string, { prev: TeacherLessonMeta; next: TeacherLessonMeta }>; globalRing: Map<string, { prev: TeacherLessonMeta; next: TeacherLessonMeta }> };
const cache = new WeakMap<TeacherLessonMeta[], Prepared>();

function prepare(all: TeacherLessonMeta[]): Prepared {
  const hit = cache.get(all);
  if (hit) return hit;
  const lessons = all.filter((l) => l.kind === "concept").sort((a, b) => a.slug.localeCompare(b.slug));
  const title = new Map<string, Set<string>>();
  const key = new Map<string, Set<string>>();
  const df = new Map<string, number>();
  for (const l of lessons) {
    const t = new Set(words(l.title));
    const k = new Set(words(l.keywords.slice(0, 600)));
    title.set(l.slug, t);
    key.set(l.slug, k);
    for (const w of new Set([...t, ...k])) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const idf = new Map<string, number>();
  for (const [w, n] of df) idf.set(w, Math.log((lessons.length + 1) / (n + 1)) + 0.3);
  const byArea = new Map<string, TeacherLessonMeta[]>();
  for (const l of lessons) byArea.set(l.area, [...(byArea.get(l.area) ?? []), l]);
  const ring = new Map<string, { prev: TeacherLessonMeta; next: TeacherLessonMeta }>();
  for (const list of byArea.values()) list.forEach((l, i) => ring.set(l.slug, { prev: list[(i + list.length - 1) % list.length], next: list[(i + 1) % list.length] }));
  // A second ring over every lesson (area, then slug) so a lesson alone in a small area is still linked from two others.
  const ordered = [...lessons].sort((a, b) => a.area.localeCompare(b.area) || a.slug.localeCompare(b.slug));
  const globalRing = new Map<string, { prev: TeacherLessonMeta; next: TeacherLessonMeta }>();
  ordered.forEach((l, i) => globalRing.set(l.slug, { prev: ordered[(i + ordered.length - 1) % ordered.length], next: ordered[(i + 1) % ordered.length] }));
  const made = { lessons, title, key, idf, ring, globalRing };
  cache.set(all, made);
  return made;
}

export type RelatedLesson = { href: string; title: string; area: string };

export function relatedLessons(lesson: TeacherLessonMeta, all: TeacherLessonMeta[], limit = 6): RelatedLesson[] {
  const p = prepare(all);
  const out: TeacherLessonMeta[] = [];
  const add = (l: TeacherLessonMeta | undefined) => {
    if (l && l.slug !== lesson.slug && !out.some((x) => x.slug === l.slug)) out.push(l);
  };
  const ring = p.ring.get(lesson.slug);
  if (ring) { add(ring.next); add(ring.prev); }
  const global = p.globalRing.get(lesson.slug);
  if (global) { add(global.next); add(global.prev); }
  const mt = p.title.get(lesson.slug) ?? new Set<string>();
  const mk = p.key.get(lesson.slug) ?? new Set<string>();
  const scored = p.lessons
    .filter((l) => l.slug !== lesson.slug)
    .map((l) => {
      const t = p.title.get(l.slug)!;
      const k = p.key.get(l.slug)!;
      let s = l.area === lesson.area ? 1.5 : 0;
      for (const w of mt) { if (t.has(w)) s += 3 * (p.idf.get(w) ?? 1); else if (k.has(w)) s += 1.2 * (p.idf.get(w) ?? 1); }
      for (const w of mk) if (t.has(w) || k.has(w)) s += 0.35 * (p.idf.get(w) ?? 1);
      return { l, s };
    })
    .filter((x) => x.s > 3)
    .sort((a, b) => b.s - a.s || a.l.slug.localeCompare(b.l.slug));
  for (const { l } of scored) { if (out.length >= limit) break; add(l); }
  return out.slice(0, limit).map((l) => ({ href: l.href, title: l.title, area: l.area }));
}
