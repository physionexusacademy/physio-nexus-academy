/**
 * Writes the big, server-only data sets that pages read at build time to static files, so they stay out of the Cloudflare Worker bundle
 * (every KiB of data in the Worker counts against the 3 MiB gzip limit, see docs/worker-size.md).
 *
 *   npm run build:offloaded-data      writes public/<dir>/<file>.json from each source module below
 *   npm run validate:offloaded-data   fails the deploy if a file is stale, or if app code imports a source module again
 *
 * To offload another data set: keep its module as the source, add it to DATASETS, read the JSON in app code with readStaticJson
 * (src/lib/static-json.ts) and list the import that must never come back in `forbidden`.
 */
import fs from "node:fs";
import path from "node:path";
import { COURSES } from "../src/lib/courses/catalog-data.ts";
import { mskSpecialTests } from "../src/lib/msk-special-tests.ts";
import { worldManualApproaches } from "../src/lib/manual-therapy-world.ts";
import { manualTherapyTechniques } from "../src/lib/all-manual-therapy.ts";

type Dataset = {
  file: string;
  data: unknown;
  /** Imports of the source module that app code must not contain (type-only imports are fine; they are erased). */
  forbidden: RegExp;
  /** Files that may import the source (the generator itself and build-time tools). */
  allowed: string[];
};

const DATASETS: Dataset[] = [
  {
    file: "public/courses-data/catalog.json",
    data: COURSES,
    forbidden: /^import\s+(?!type\b)[^;]*from\s+["'](?:@\/lib\/courses|\.\/|\.\.\/courses\/)catalog-data["']/m,
    allowed: [],
  },
  {
    file: "public/msk-tests-data/tests.json",
    data: mskSpecialTests,
    forbidden: /^import\s+(?!type\b)[^;]*from\s+["']@\/lib\/msk-special-tests["']/m,
    allowed: ["src/lib/pna-ai/build-resources.ts"],
  },
  {
    file: "public/manual-therapy-data/world-approaches.json",
    data: worldManualApproaches,
    forbidden: /^import\s+(?!type\b)[^;]*from\s+["']@\/lib\/manual-therapy-world["']/m,
    allowed: ["src/lib/manual-therapy-chapter-build.ts", "src/lib/pna-ai/build-resources.ts"],
  },
  {
    file: "public/manual-therapy-data/techniques.json",
    data: manualTherapyTechniques,
    forbidden: /^import\s+(?!type\b)[^;]*from\s+["']@\/lib\/(?:all-manual-therapy|manual-therapy|manual-therapy-additions)["']/m,
    allowed: ["src/lib/manual-therapy-chapter-build.ts", "src/lib/pna-ai/build-resources.ts", "src/lib/manual-therapy-regional.ts", "src/lib/all-manual-therapy.ts"],
  },
];

const root = process.cwd();
const check = process.argv.includes("--check");
const sources: { rel: string; text: string }[] = [];
const walk = (dir: string) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) sources.push({ rel: path.relative(root, full), text: fs.readFileSync(full, "utf8") });
  }
};
if (check) walk(path.join(root, "src"));

let failed = false;
for (const set of DATASETS) {
  const file = path.join(root, set.file);
  const text = JSON.stringify(set.data) + "\n";
  if (!check) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    console.log(`${set.file}: written (${(Buffer.byteLength(text) / 1024).toFixed(0)} KiB)`);
    continue;
  }
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) {
    console.error(`${set.file} is stale: run npm run build:offloaded-data`);
    failed = true;
  }
  const bad = sources.filter((s) => !set.allowed.includes(s.rel) && set.forbidden.test(s.text)).map((s) => s.rel);
  if (bad.length) {
    console.error(`${set.file}: these files import the data source, which would put it back in the Worker: ${bad.join(", ")}`);
    failed = true;
  }
}
if (check) {
  if (failed) process.exit(1);
  console.log(`Offloaded data up to date (${DATASETS.length} data sets).`);
}
