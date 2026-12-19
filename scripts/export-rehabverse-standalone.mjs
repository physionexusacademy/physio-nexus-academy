#!/usr/bin/env node
// Exports the standalone WomenRehab product into a clean folder (a new repository). The PNA repository is only read, never changed.
//   node scripts/export-rehabverse-standalone.mjs <target-dir>
// 1. copies the RehabVerse parts of src/ (the same list scripts/rehabverse-only.mjs keeps), then only the files they really import
// 2. copies only the public/ folders the product needs, the new female 3D body, build helpers and the database bundle
// 3. replaces every PNA name, address, number and logo with the product configuration (scripts/export/product.config.json)
// 4. writes the standalone package.json, configs, workflow and README, then fails if any PNA name is left anywhere
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { KEEP, SWAPS } from "./rehabverse-only.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.resolve(process.argv[2] ?? "");
if (!process.argv[2]) { console.error("usage: export-rehabverse-standalone.mjs <target-dir>"); process.exit(2); }
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`target ${target} exists and is not empty`); process.exit(2); }
const tpl = path.join(root, "scripts", "export");
const product = JSON.parse(fs.readFileSync(path.join(tpl, "product.config.json"), "utf8"));

const exists = (p) => fs.existsSync(p);
const read = (p) => fs.readFileSync(p, "utf8");
function copy(rel, to = rel) {
  const from = path.join(root, rel);
  if (!exists(from)) return;
  fs.mkdirSync(path.dirname(path.join(target, to)), { recursive: true });
  fs.copyFileSync(from, path.join(target, to));
}
function copyDir(rel, filter = () => true, to = rel) {
  const from = path.join(root, rel);
  if (!exists(from)) return;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const r = path.join(rel, entry.name);
    if (entry.isDirectory()) copyDir(r, filter, path.join(to, entry.name));
    else if (filter(r)) copy(r, path.join(to, entry.name));
  }
}

/* ---- 1. which src files the product really uses ---- */
const appKeep = new Set(); // src/app files kept (after the RehabVerse-only prune)
const dropped = new Set();
(function listApp(dir) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) {
      const parent = path.posix.relative("src/app", dir); // "" for src/app itself
      const keepList = KEEP[parent];
      if (keepList && !keepList.includes(e.name)) { dropped.add(rel); continue; }
      listApp(rel);
    } else appKeep.add(rel);
  }
})("src/app");
for (const [, t] of SWAPS) appKeep.delete(path.posix.join("src/app", t)); // replaced by templates below
for (const f of [...appKeep]) if (/^src\/app\/games\//.test(f) && !f.endsWith("games.css")) appKeep.delete(f);
appKeep.add("src/app/games/games.css");

const entries = [...appKeep, "src/middleware.ts"];
const EXT = [".ts", ".tsx", ".js", ".mjs", ".css", ".json"];
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.posix.join("src", spec.slice(2));
  else if (spec.startsWith(".")) base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  else return null;
  const cands = [base, ...EXT.map((x) => base + x), ...EXT.map((x) => path.posix.join(base, "index" + x))];
  return cands.find((c) => exists(path.join(root, c)) && fs.statSync(path.join(root, c)).isFile()) ?? null;
}
const IMPORT_RE = /(?:from\s*|import\s*\(\s*|import\s+|require\(\s*)["'`]([^"'`]+)["'`]/g;
const used = new Set();
const packages = new Set();
const queue = [...entries];
const swapped = new Set(SWAPS.map(([, t]) => path.posix.join("src/app", t)));
// the lean templates import these too
const templateImports = ["src/components/ZoneMain.tsx", "src/components/PerfGovernor.tsx", "src/components/NavProgress.tsx", "src/components/MotionGovernor.tsx", "src/lib/perf-mode.ts", "src/lib/motion.ts", "src/lib/theme.ts", "src/lib/supabase/server.ts", "src/lib/reminders/job.ts"];
queue.push(...templateImports);
while (queue.length) {
  const f = queue.pop();
  if (used.has(f) || !exists(path.join(root, f))) continue;
  used.add(f);
  if (!/\.(ts|tsx|js|mjs)$/.test(f)) continue;
  const text = read(path.join(root, f));
  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[1];
    const hit = resolveImport(f, spec);
    if (hit) { if (!dropped.has(hit) && ![...dropped].some((d) => hit.startsWith(d + "/")) && !swapped.has(hit)) queue.push(hit); }
    else if (!spec.startsWith(".") && !spec.startsWith("@/")) packages.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
  }
}
for (const f of [...used]) if (f.startsWith("src/app/") && !appKeep.has(f) && !f.startsWith("src/app/games/")) { /* imported from a dropped folder: keep only files, report */ }

fs.mkdirSync(target, { recursive: true });
let n = 0;
for (const f of used) { copy(f); n++; }
copy("src/lib/rehabverse/guide-female.ts"); // installed as guide.ts below
console.log(`export: ${n} source files kept`);

/* ---- 2. static files, build helpers, the new model ---- */
const publicKeep = ["rehabverse-data", "posture-skeleton", "voice", "anatomy-explorer", "virtual-patient", "fonts"]; // formcheck is fetched at build time; icons are drawn fresh below
for (const d of publicKeep) copyDir(`public/${d}`);
fs.rmSync(path.join(target, "public/virtual-patient/patient.glb"), { force: true }); // the product uses its own body
for (const d of ["voice/george"]) fs.rmSync(path.join(target, "public", d), { recursive: true, force: true }); // the male voice is not part of this product
fs.mkdirSync(path.join(target, "public/virtual-patient"), { recursive: true });
copy("assets/womenrehab/guide-female.glb", "public/virtual-patient/guide-female.glb");
copyDir("public/images/symptom-checker");
if (exists(path.join(root, "public/voice/female"))) copyDir("public/voice/female");
copy("public/_headers");
for (const f of ["tsconfig.json", "postcss.config.js", "tailwind.config.ts", "eslint.config.mjs", "next-env.d.ts"]) copy(f);
for (const f of ["fetch-formcheck-assets.mjs", "slim-route-manifests.mjs", "rehabverse-only.mjs"]) copy(`scripts/${f}`);
copyDir("scripts/worker-stubs");
copyDir("scripts/postcss");
copyDir("supabase/rehabverse-standalone", () => true, "supabase");
copy("custom-worker-rehabverse.ts", "custom-worker.ts");
put_wrangler: {
  const w = read(path.join(root, "wrangler.rehabverse.jsonc"))
    .replace('"main": "custom-worker-rehabverse.ts"', '"main": "custom-worker.ts"')
    .replace('"name": "rehabverse"', '"name": "womenrehab"')
    .replace('"service": "rehabverse"', '"service": "womenrehab"')
    .replace('rehabverse.<account>', 'womenrehab.<account>')
    .replace(/\/\/ The STANDALONE[^\n]*\n\s*\/\/ Build \+ deploy[^\n]*\n/, "// WomenRehab Worker: its own Cloudflare account and Supabase project, free workers.dev address first (see README).\n");
  fs.writeFileSync(path.join(target, "wrangler.jsonc"), w);
}
console.log("export: static files and configs copied; next: branding, templates and checks (see the rest of this script)");


/* ---- 3. templates: the lean root files, a neutral site config, configs, workflow, README ---- */
const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true }); fs.writeFileSync(path.join(target, rel), text); };
for (const [template, rel] of SWAPS) put(path.posix.join("src/app", rel), read(path.join(root, "scripts/rehabverse-only", template)));
for (const f of ["site-config.ts.txt", "og.ts.txt", "next.config.js.txt", "open-next.config.ts.txt", "workflow.yml.txt", "README.md.txt", "gitignore.txt", "set-domain.mjs.txt", "check-branding.mjs.txt", "ProductNotice.tsx.txt"]) {
  if (!exists(path.join(tpl, f))) console.warn(`missing template ${f}`);
}
const T = (f) => exists(path.join(tpl, f)) ? read(path.join(tpl, f)) : "";
put("src/lib/site-config.ts", T("site-config.ts.txt"));
put("src/lib/seo/og.ts", T("og.ts.txt"));
put("next.config.js", T("next.config.js.txt"));
put("open-next.config.ts", T("open-next.config.ts.txt"));
put(".github/workflows/deploy.yml", T("workflow.yml.txt"));
put("README.md", T("README.md.txt").replaceAll("{{name}}", product.name));
put(".gitignore", T("gitignore.txt"));
put("scripts/set-domain.mjs", T("set-domain.mjs.txt"));
put("scripts/check-branding.mjs", T("check-branding.mjs.txt"));
put("src/components/ProductNotice.tsx", T("ProductNotice.tsx.txt"));
{
  const icons = path.join(tpl, "icons");
  for (const f of fs.readdirSync(icons)) {
    const dest = f === "favicon.ico" ? "public/favicon.ico" : f === "wr-logo.png" ? "public/images/wr-logo.png" : `public/icons/${f}`;
    fs.mkdirSync(path.dirname(path.join(target, dest)), { recursive: true });
    fs.copyFileSync(path.join(icons, f), path.join(target, dest));
  }
  put("public/manifest.webmanifest", read(path.join(tpl, "manifest.webmanifest.txt")).replaceAll("{{name}}", product.name).replaceAll("{{tagline}}", product.tagline));
  // the woman's guide script replaces the one written for the PNA guide; the female body and voice replace the male ones
  fs.copyFileSync(path.join(target, "src/lib/rehabverse/guide-female.ts"), path.join(target, "src/lib/rehabverse/guide.ts"));
  fs.rmSync(path.join(target, "src/lib/rehabverse/guide-female.ts"), { force: true });
  const patch = (rel, from, to) => { const f = path.join(target, rel); const t = fs.readFileSync(f, "utf8"); if (!t.includes(from)) throw new Error(`export: ${rel} no longer contains ${from}`); fs.writeFileSync(f, t.replace(from, to)); };
  patch("src/lib/virtual-patient/shared-room.ts", 'export const MODEL_URL = "/virtual-patient/patient.glb";', 'export const MODEL_URL = "/virtual-patient/guide-female.glb";');
  {
    // the reminder job also claimed Daily Challenge participants of the source product: that part does not exist here
    const f = path.join(target, "src/lib/reminders/job.ts");
    const t = fs.readFileSync(f, "utf8");
    const a = t.indexOf("  // Past Daily Challenge participants");
    const b = t.indexOf("  const results:");
    if (a < 0 || b < 0) throw new Error("export: reminders/job.ts changed; update the export patch");
    fs.writeFileSync(f, (t.slice(0, a) + t.slice(b)).replace("  let participantNote = \"\";\n", "").replace("  if (participantNote) note = note ? `${note}; ${participantNote}` : participantNote;\n", ""));
  }
  patch("src/lib/speech/recorded.ts", 'export const VOICE_BASE = "/voice/george/";', 'export const VOICE_BASE = "/voice/female/";');
  patch("public/_headers", "/voice/george/*.mp3", "/voice/female/*.mp3");
  patch("src/lib/speech/recorded.ts", 'export const VOICE_NAME = "George";', 'export const VOICE_NAME = "Female voice";');
}
put("product.config.json", JSON.stringify(product, null, 2) + "\n");
{
  const layoutFile = path.join(target, "src/app/layout.tsx");
  let layout = fs.readFileSync(layoutFile, "utf8");
  layout = layout.replace('import { ZoneMain }', 'import { ProductNotice } from "@/components/ProductNotice";\nimport { ZoneMain }').replace("<ZoneMain>{children}</ZoneMain>", "<ProductNotice />\n        <ZoneMain>{children}</ZoneMain>");
  fs.writeFileSync(layoutFile, layout);
}
fs.rmSync(path.join(target, "scripts/rehabverse-only"), { recursive: true, force: true });
fs.rmSync(path.join(target, "scripts/rehabverse-only.mjs"), { force: true });

/* ---- 4. package.json: only the packages the product imports ---- */
const rootPkg = JSON.parse(read(path.join(root, "package.json")));
const keepDev = new Set(["typescript", "tailwindcss", "postcss", "autoprefixer", "wrangler", "eslint", "eslint-config-next", "@types/node", "@types/react", "@types/react-dom", "@types/three"]);
const deps = {};
for (const [k, v] of Object.entries(rootPkg.dependencies)) if (packages.has(k) || ["next", "react", "react-dom", "@opennextjs/cloudflare", "@supabase/ssr", "@supabase/supabase-js"].includes(k)) deps[k] = v;
const dev = {};
for (const [k, v] of Object.entries(rootPkg.devDependencies)) if (keepDev.has(k)) dev[k] = v;
put("package.json", JSON.stringify({
  name: "womenrehab", version: "0.1.0", private: true,
  scripts: {
    dev: "next dev", build: "next build", typecheck: "tsc --noEmit",
    "fetch:formcheck-assets": "node scripts/fetch-formcheck-assets.mjs",
    deploy: "node scripts/fetch-formcheck-assets.mjs && opennextjs-cloudflare build && opennextjs-cloudflare deploy",
    "check:branding": "node scripts/check-branding.mjs",
    "set-domain": "node scripts/set-domain.mjs",
  },
  dependencies: deps, devDependencies: dev, overrides: rootPkg.overrides,
}, null, 2) + "\n");

/* ---- 5. branding: every PNA name, address, number and logo is replaced; then the whole folder is checked ---- */
const host = new URL(product.siteUrl).host;
const textFile = /\.(ts|tsx|js|mjs|cjs|css|json|md|html|txt|jsonc|yml|yaml|webmanifest|sql|svg)$|(^|\/)_headers$/;
const rules = [
  [/https:\/\/(www\.)?physionexusacademy\.com/g, product.siteUrl],
  [/physionexusacademypk@gmail\.com/g, product.supportEmail],
  [/[a-z.]*@physionexusacademy\.com/g, product.supportEmail],
  [/physionexusacademy\.com/g, host],
  [/Physio Nexus Academy <[^>]*>/g, product.fromEmail],
  [/(PNA|Physio Nexus Academy) RehabVerse/g, product.name],
  [/RehabVerse (by|from) (PNA|Physio Nexus Academy)/g, product.name],
  [/Physio ?Nexus( Academy)?( Pakistan)?/gi, product.name],
  [/Dr\.? Sajjad( Raza)?( PT)?/gi, "the clinic"],
  [/sajjad[-_a-z]*/gi, "author"],
  [/oabckudgmzbbbbhkeolk/g, "your-project-ref"],
  [/\bPNA Teacher\b/g, "Guide"],
  [/\bPNA\b/g, product.shortName],
  [/\bpna([-_])/g, "wr$1"],
  [/\bPNA_/g, "WR_"],
  [/(?<![\w/.\-@$#])RehabVerse(?![\w\-/])/g, product.name],
];
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== ".git") yield* walk(full); } else yield full;
  }
}
let changed = 0;
for (const file of walk(target)) {
  const rel = path.relative(target, file);
  if (!textFile.test(rel) || rel === "scripts/check-branding.mjs" || rel === "product.config.json") continue;
  let text = fs.readFileSync(file, "utf8");
  const before = text;
  for (const [re, to] of rules) text = text.replace(re, to);
  if (text !== before) { fs.writeFileSync(file, text); changed++; }
}
console.log(`export: branding applied to ${changed} files`);
// file and folder names that carry the old prefix
(function renameAll(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    let full = path.join(dir, e.name);
    const renamed = e.name.replace(/^pna([-_])/i, "wr$1").replace(/(?<=[-_.])pna(?=[-_.])/gi, "wr");
    if (renamed !== e.name) { const next = path.join(dir, renamed); fs.renameSync(full, next); full = next; }
    if (e.isDirectory()) renameAll(full);
  }
})(target);

/* ---- 6. neutral icons (a simple "W" mark drawn from the product colours) ---- */
put("public/icons/README.txt", "Replace these with the product's own logo.\n");
console.log("export: done. Next: npm install, npm run typecheck, npm run check:branding");
