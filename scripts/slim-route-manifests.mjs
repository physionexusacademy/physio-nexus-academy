/**
 * Worker size: API route handlers never render client components, but Next still writes a
 * ~55 KB `route_client-reference-manifest.js` for each of them, and OpenNext bundles every one
 * into the Worker (about 117 KiB gzip for 21 routes). This empties the module maps of those
 * route-handler manifests (the global assignment and key stay, so loading still works).
 * Page manifests (`page_client-reference-manifest.js`) are never touched.
 * Runs from open-next.config.ts buildCommand, right after `next build` and before bundling.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), ".next", "server", "app");
const EMPTY = ["ssrModuleMapping", "edgeSSRModuleMapping", "rscModuleMapping", "edgeRscModuleMapping", "clientModules", "entryCSSFiles", "entryJSFiles"];
const PREFIX = 'globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST[';

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name === "route_client-reference-manifest.js") yield p;
  }
}

if (!fs.existsSync(root)) {
  console.log("slim-route-manifests: no .next/server/app, nothing to do");
  process.exit(0);
}
let files = 0, before = 0, after = 0;
for (const file of walk(root)) {
  const text = fs.readFileSync(file, "utf8");
  if (!text.startsWith(PREFIX)) throw new Error(`slim-route-manifests: unexpected manifest format in ${file}`);
  const m = text.match(/^globalThis\.__RSC_MANIFEST=\(globalThis\.__RSC_MANIFEST\|\|\{\}\);globalThis\.__RSC_MANIFEST\[("(?:[^"\\]|\\.)*")\]=(\{.*\});?\s*$/s);
  if (!m) throw new Error(`slim-route-manifests: could not parse ${file}`);
  const data = JSON.parse(m[2]);
  for (const k of EMPTY) if (k in data) data[k] = {};
  const out = `${PREFIX}${m[1]}]=${JSON.stringify(data)};\n`;
  before += text.length;
  after += out.length;
  files++;
  fs.writeFileSync(file, out);
}
console.log(`slim-route-manifests: ${files} route-handler manifests, ${(before / 1024).toFixed(0)} KiB -> ${(after / 1024).toFixed(0)} KiB`);
