import "server-only";
import { readStaticJson } from "@/lib/static-json";
import type { WorldManualApproach } from "@/lib/manual-therapy-world";
import type { ManualTherapyTechnique } from "@/lib/manual-therapy";

/** The worldwide manual-therapy approaches, read from public/manual-therapy-data/world-approaches.json (written by `npm run build:offloaded-data`) so the text stays out of the Worker bundle. */
export async function loadWorldApproaches(): Promise<WorldManualApproach[]> {
  const list = await readStaticJson<WorldManualApproach[]>("/manual-therapy-data/world-approaches.json");
  if (!list?.length) throw new Error("public/manual-therapy-data/world-approaches.json is missing or empty (run npm run build:offloaded-data)");
  return list;
}

/** The classic manual-therapy techniques, read from public/manual-therapy-data/techniques.json (written by `npm run build:offloaded-data`). */
export async function loadTechniques(): Promise<ManualTherapyTechnique[]> {
  const list = await readStaticJson<ManualTherapyTechnique[]>("/manual-therapy-data/techniques.json");
  if (!list?.length) throw new Error("public/manual-therapy-data/techniques.json is missing or empty (run npm run build:offloaded-data)");
  return list;
}
