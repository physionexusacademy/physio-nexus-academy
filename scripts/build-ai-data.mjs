/**
 * Builds the site assistant's resource list (every page /api/physio-nexus-ai can point to) into public/ai-data/resources.json.
 * The worker reads that file as a static asset, so the builder (src/lib/pna-ai/build-resources.ts) and the data it imports stay out of the worker bundle.
 *   npm run build:ai-data          write the file
 *   npm run validate:ai-data       fail if the file is stale (run build:ai-data after changing lessons, conditions, skills, manual therapy or the site guide)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = process.cwd();
const check = process.argv.includes("--check");
const out = path.join(root, "public/ai-data/resources.json");
const result = await build({
  stdin: { contents: 'export { buildLearningResources } from "@/lib/pna-ai/build-resources";', resolveDir: root, loader: "ts" },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  logLevel: "error",
  tsconfig: path.join(root, "tsconfig.json"),
  // Outside the worker there is no Cloudflare context: static JSON is read from public/, and "server-only" is a no-op.
  plugins: [{
    name: "outside-the-worker",
    setup(b) {
      b.onResolve({ filter: /^(server-only|@opennextjs\/cloudflare)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
        contents: a.path === "server-only" ? "" : "export const getCloudflareContext = () => { throw new Error('no Cloudflare context'); };",
        loader: "js",
      }));
    },
  }],
});
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pna-ai-data-"));
const file = path.join(dir, "builder.mjs");
fs.writeFileSync(file, result.outputFiles[0].text);
const { buildLearningResources } = await import(pathToFileURL(file).href);
const resources = await buildLearningResources();
fs.rmSync(dir, { recursive: true, force: true });
if (!resources.length) throw new Error("build-ai-data: the resource list is empty");
const text = `${JSON.stringify(resources)}\n`;

if (check) {
  const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (current !== text) {
    console.error("public/ai-data/resources.json is stale. Run: npm run build:ai-data");
    process.exit(1);
  }
  console.log(`validate:ai-data OK (${resources.length} resources)`);
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`build-ai-data: wrote ${resources.length} resources to public/ai-data/resources.json`);
}
