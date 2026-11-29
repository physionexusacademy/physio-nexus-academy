import "server-only";
import { readStaticJson } from "@/lib/static-json";
import type { CatalogItem } from "./types";

let cached: Promise<CatalogItem[]> | null = null;

/**
 * The small catalogue (names, summaries, first lines), written by npm run build:conditions-data to public/conditions-data/catalog.json.
 * It is a static file, not part of the worker (docs/worker-size.md); the pages that use it are prerendered. Full guides are static JSON in /conditions-data/ too.
 */
export function loadConditionCatalog(): Promise<CatalogItem[]> {
  if (!cached) {
    cached = readStaticJson<CatalogItem[]>("/conditions-data/catalog.json").then((list) => {
      if (!list?.length) throw new Error("The conditions catalogue (public/conditions-data/catalog.json) is missing.");
      return list;
    });
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

export const getCondition = async (slug: string) => (await loadConditionCatalog()).find((c) => c.slug === slug);

export const conditionUrl = (slug: string) => `https://physionexusacademy.com/conditions/${slug}`;
