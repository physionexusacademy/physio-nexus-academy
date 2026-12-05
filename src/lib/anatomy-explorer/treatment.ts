/**
 * What the Body Explorer shows for a condition guide of the site (public/conditions-data/<slug>.json): a short summary, what it feels like, the usual first steps, self-care,
 * and the warning signs. Only text the clinic has already written is used; nothing is made up here. Plain function, tested in node with a sample guide.
 */
export type TreatmentCard = { slug: string; name: string; summary: string; looksLike: string[]; firstSteps: string[]; selfCare: string[]; redFlags: string[]; href: string };

const strings = (v: unknown, max: number): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, max) : []);

/** the first one or two sentences of a paragraph */
export function lead(text: unknown, sentences = 2): string {
  if (typeof text !== "string") return "";
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+(\s|$)/g);
  return (parts ? parts.slice(0, sentences).join("").trim() : text.trim());
}

export function cardFromGuide(guide: unknown): TreatmentCard | null {
  if (!guide || typeof guide !== "object") return null;
  const g = guide as { slug?: unknown; name?: unknown; summary?: unknown; quick?: Record<string, unknown> };
  if (typeof g.slug !== "string" || typeof g.name !== "string") return null;
  const q = g.quick ?? {};
  return { slug: g.slug, name: g.name, summary: lead(g.summary), looksLike: strings(q.looksLike, 3), firstSteps: strings(q.firstSteps, 4), selfCare: strings(q.selfCare, 4), redFlags: strings(q.redFlags, 4), href: `/conditions/${g.slug}` };
}

const cache = new Map<string, Promise<TreatmentCard | null>>();
/** fetches a guide once and keeps it */
export function loadCard(slug: string, base = "/conditions-data/"): Promise<TreatmentCard | null> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`${base}${slug}.json`).then((r) => (r.ok ? r.json() : null)).then(cardFromGuide).catch(() => null);
    cache.set(slug, p);
  }
  return p;
}
