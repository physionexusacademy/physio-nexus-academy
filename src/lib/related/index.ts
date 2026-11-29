import "server-only";
import { readStaticJson } from "@/lib/static-json";

/**
 * Links that join the site's sections (built by scripts/build-related-data.ts; see that file for how they are chosen).
 * Stored as the static file public/related-data/related.json, so it is not part of the worker; the pages that use it are prerendered.
 * relatedForCondition: what a condition guide points to. conditionsLinkingTo: the condition guides that point at a page, so that page can link back.
 */
export type RelLink = { href: string; title: string };
export type RelatedFor = { handouts: RelLink[]; atlas: RelLink[]; lessons: RelLink[]; skills: RelLink[]; techniques: RelLink[] };

type RelatedData = { conditions: Record<string, string>; byCondition: Record<string, RelatedFor>; back: Record<string, string[]> };

let cached: Promise<RelatedData> | null = null;

function loadRelated(): Promise<RelatedData> {
  if (!cached) {
    cached = readStaticJson<RelatedData>("/related-data/related.json").then((data) => {
      if (!data) throw new Error("The related links file (public/related-data/related.json) is missing.");
      return data;
    });
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

export async function relatedForCondition(slug: string): Promise<RelatedFor | undefined> {
  return (await loadRelated()).byCondition[slug];
}

/** Condition guides that link to this page (href like "/handouts/neck-pain"), as links. */
export async function conditionsLinkingTo(href: string, limit = 12): Promise<RelLink[]> {
  const rel = await loadRelated();
  return (rel.back[href] ?? []).slice(0, limit).map((slug) => ({ href: `/conditions/${slug}`, title: rel.conditions[slug] ?? slug }));
}
