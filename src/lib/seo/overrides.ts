import type { Metadata } from "next";
import overrides from "../../../content/seo/overrides.json";

/**
 * Hand-written search titles and descriptions for pages where the generated ones were weak: a few pages that rank in the top 10 but get almost
 * no clicks, and lessons whose generated titles collide. Keep this list short (it is bundled): the rule is one entry per page that has a reason.
 * Titles must be about 60 characters or fewer, descriptions 110 to 158.
 */
export type SeoOverride = { title?: string; description?: string };
const table = overrides as Record<string, SeoOverride>;

export const seoOverrideFor = (path: string): SeoOverride | undefined => table[path];
export const seoOverridePaths = (): string[] => Object.keys(table);

/** Applies the hand-written title and description (when the page has one) to a page's metadata, including its Open Graph and Twitter text. */
export function withSeoOverride(path: string, meta: Metadata): Metadata {
  const o = table[path];
  if (!o) return meta;
  const next: Metadata = { ...meta };
  if (o.title) {
    next.title = { absolute: o.title };
    if (next.openGraph) next.openGraph = { ...next.openGraph, title: o.title };
    if (next.twitter) next.twitter = { ...next.twitter, title: o.title };
  }
  if (o.description) {
    next.description = o.description;
    if (next.openGraph) next.openGraph = { ...next.openGraph, description: o.description };
    if (next.twitter) next.twitter = { ...next.twitter, description: o.description };
  }
  return next;
}
