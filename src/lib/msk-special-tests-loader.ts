import "server-only";
import { readStaticJson } from "@/lib/static-json";
import type { GuidedMskSpecialTest } from "@/lib/msk-special-tests";

/** The MSK special tests, read from public/msk-tests-data/tests.json (written by `npm run build:offloaded-data`) so the ~150 KB of test text stays out of the Worker bundle. */
export async function loadMskSpecialTests(): Promise<GuidedMskSpecialTest[]> {
  const tests = await readStaticJson<GuidedMskSpecialTest[]>("/msk-tests-data/tests.json");
  if (!tests?.length) throw new Error("public/msk-tests-data/tests.json is missing or empty (run npm run build:offloaded-data)");
  return tests;
}
