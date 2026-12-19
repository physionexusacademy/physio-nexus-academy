#!/usr/bin/env node
// RehabVerse-only build (the standalone product). Used when REHABVERSE_ONLY=1.
//   apply    moves every page and API that is not RehabVerse out of src/app (into .rehabverse-only-backup/) and swaps in the lean root files
//            from scripts/rehabverse-only/ (layout without the PNA header/footer, robots, sitemap, 404, a small admin shell)
//   restore  puts everything back exactly as it was (always run after the build, even when it fails)
//   list     prints what stays
// Nothing is deleted from the repository: a normal PNA build never calls this script.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = path.join(root, "src", "app");
const backup = path.join(root, ".rehabverse-only-backup");
const templates = path.join(root, "scripts", "rehabverse-only");

/** Folders that stay, relative to src/app. Anything else at the same level is moved away. A listed folder with children listed below it is kept only for those children. */
export const KEEP = {
  "": ["rehabverse", "healthacon", "rehab-games", "health-calculators", "admin", "api", "legal", "fonts"],
  "health-calculators": ["posture"],
  admin: ["login", "(dashboard)"],
  "admin/(dashboard)": ["rehabverse"],
  api: ["rehabverse", "reminders", "whatsapp"],
};

/** Single files of a moved-out folder that a kept page still imports (the folder itself stays out); relative to src/app. */
export const KEEP_FILES = ["games/games.css"];

/** Files swapped for the lean version: [template, target relative to src/app] */
export const SWAPS = [
  ["layout.tsx.txt", "layout.tsx"],
  ["page.tsx.txt", "page.tsx"],
  ["not-found.tsx.txt", "not-found.tsx"],
  ["robots.ts.txt", "robots.ts"],
  ["sitemap.ts.txt", "sitemap.ts"],
  ["admin-layout.tsx.txt", "admin/(dashboard)/layout.tsx"],
  ["admin-page.tsx.txt", "admin/(dashboard)/page.tsx"],
];

const move = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(from, to); };

function apply() {
  if (fs.existsSync(backup)) throw new Error(".rehabverse-only-backup exists: run `node scripts/rehabverse-only.mjs restore` first");
  fs.mkdirSync(backup, { recursive: true });
  const manifest = { removed: [], swapped: [] };
  const save = () => fs.writeFileSync(path.join(backup, "manifest.json"), JSON.stringify(manifest, null, 2));
  try {
    for (const [rel, keep] of Object.entries(KEEP)) {
      const dir = path.join(app, rel);
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory() || keep.includes(entry.name)) continue;
        const key = path.posix.join(rel, entry.name);
        move(path.join(dir, entry.name), path.join(backup, "removed", key));
        manifest.removed.push(key);
        save();
      }
    }
    for (const file of KEEP_FILES) {
      fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
      fs.copyFileSync(path.join(backup, "removed", file), path.join(app, file));
    }
    for (const [template, target] of SWAPS) {
      const file = path.join(app, target);
      if (fs.existsSync(file)) { move(file, path.join(backup, "swapped", target)); manifest.swapped.push(target); save(); }
      fs.copyFileSync(path.join(templates, template), file);
    }
  } catch (error) {
    restore();
    throw error;
  }
  console.log(`rehabverse-only: ${manifest.removed.length} folders moved out, ${SWAPS.length} files swapped for this build`);
}

function restore() {
  const manifestFile = path.join(backup, "manifest.json");
  if (!fs.existsSync(manifestFile)) { fs.rmSync(backup, { recursive: true, force: true }); console.log("rehabverse-only: nothing to restore"); return; }
  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
  for (const [, target] of SWAPS) fs.rmSync(path.join(app, target), { force: true });
  for (const target of manifest.swapped) move(path.join(backup, "swapped", target), path.join(app, target));
  for (const key of manifest.removed) fs.rmSync(path.join(app, key), { recursive: true, force: true }); // only the copied single files can be there
  for (const key of manifest.removed) move(path.join(backup, "removed", key), path.join(app, key));
  fs.rmSync(backup, { recursive: true, force: true });
  console.log(`rehabverse-only: ${manifest.removed.length} folders and ${manifest.swapped.length} files restored`);
}

/** PNA-only static data folders (lessons, manual therapy, conditions, question banks ...): removed from the BUILT assets (.open-next/assets), never from the repository. */
export const PNA_ONLY_PUBLIC = [
  "teacher-data", "teacher-img", "teacher-anim", "ai-data", "manual-therapy-data", "skills-data", "conditions-data", "qbank", "exam-data",
  "university-data", "related-data", "daily-content", "msk-tests-data", "mystery-data", "games-data", "courses-data", "pdfjs", "anatomy-lens",
];

/** Run after `opennextjs-cloudflare build`, before deploy: keeps the standalone Worker's static files to RehabVerse only. */
function pruneAssets() {
  const assets = path.join(root, ".open-next", "assets");
  if (!fs.existsSync(assets)) throw new Error(".open-next/assets not found: build first");
  let count = 0;
  for (const name of PNA_ONLY_PUBLIC) {
    const dir = path.join(assets, name);
    if (fs.existsSync(dir)) { fs.rmSync(dir, { recursive: true, force: true }); count++; }
  }
  console.log(`rehabverse-only: ${count} PNA-only static folders removed from the built assets`);
}

const command = process.argv[2];
if (command === "apply") apply();
else if (command === "restore") restore();
else if (command === "prune-assets") pruneAssets();
else if (command === "list") console.log(JSON.stringify(KEEP, null, 2));
else if (process.argv[1] === fileURLToPath(import.meta.url)) { console.error("usage: rehabverse-only.mjs apply|restore|prune-assets|list"); process.exit(2); }
