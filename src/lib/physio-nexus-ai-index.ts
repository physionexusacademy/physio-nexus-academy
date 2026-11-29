import "server-only";
import { readStaticJson } from "@/lib/static-json";

export type PnaLearningResource = {
  id: string;
  title: string;
  href: string;
  category: string;
  summary: string;
  level?: string;
  keywords: string;
  /** PNA Teacher lessons: authored key points and Roman Urdu hook/goal for answers. */
  points?: string[];
  hookUr?: string;
  goalUr?: string;
  minutes?: number;
  /** Curated search names, weighted above body text (Skills Lab). */
  tags?: string;
  /** Roman Urdu version of `points` (site guide entries). */
  pointsUr?: string[];
};

let cached: Promise<PnaLearningResource[]> | null = null;

/**
 * Every page the assistant can point to. The list is built at build time (npm run build:ai-data, from src/lib/pna-ai/build-resources.ts) into
 * public/ai-data/resources.json, a static file that is not part of the worker; it is read on first use and kept for the life of the isolate.
 * validate:ai-data fails the deploy if that file is stale.
 */
export function getLearningResources(): Promise<PnaLearningResource[]> {
  if (!cached) {
    cached = readStaticJson<PnaLearningResource[]>("/ai-data/resources.json").then((list) => {
      if (!list?.length) throw new Error("The assistant resource index is missing.");
      return list;
    });
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}
