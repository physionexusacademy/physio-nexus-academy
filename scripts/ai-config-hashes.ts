/**
 * Prints (or with --write rewrites) the SHA-256 of every file listed in the frozen AI configuration:
 *   node --experimental-strip-types scripts/ai-config-hashes.ts [--write]
 * Run it after a deliberate prompt change, then bump `version` in src/lib/rehabverse/ai/trial-config.ts and register the new version.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { TRIAL_AI_CONFIG } from "../src/lib/rehabverse/ai/trial-config.ts";

const hash = (f: string) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const write = process.argv.includes("--write");
const file = "src/lib/rehabverse/ai/trial-config.ts";
let text = fs.readFileSync(file, "utf8");
for (const ref of [...TRIAL_AI_CONFIG.prompts, ...TRIAL_AI_CONFIG.guards]) {
  const now = hash(ref.file);
  console.log(`${ref.sha256 === now ? "same   " : "CHANGED"} ${now}  ${ref.file}`);
  if (write) text = text.replace(`{ file: "${ref.file}", sha256: "${ref.sha256}" }`, `{ file: "${ref.file}", sha256: "${now}" }`);
}
if (write) { fs.writeFileSync(file, text); console.log("hashes written"); }
