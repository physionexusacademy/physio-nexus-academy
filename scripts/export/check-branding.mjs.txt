#!/usr/bin/env node
// Fails if the name of the product this was made from appears anywhere in the repository.
import fs from "node:fs";
import path from "node:path";
const banned = [/physio ?nexus/i, /physionexus/i, /\bpna\b/i, /sajjad/i, /oabckudgmzbbbbhkeolk/i, /pna[-_]/i];
const skip = new Set(["node_modules", ".git", ".next", ".open-next", ".wrangler"]);
const textFile = /\.(ts|tsx|js|mjs|cjs|css|json|md|html|txt|jsonc|yml|yaml|webmanifest|sql|svg|bin)$|(^|\/)_headers$/;
const hits = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else {
      if (e.name === "check-branding.mjs" || e.name === "package-lock.json") continue;
      if (!textFile.test(e.name) || e.name.endsWith(".bin") || fs.statSync(full).size > 3_000_000) continue;
      const t = fs.readFileSync(full, "utf8");
      for (const re of banned) { const m = re.exec(t); if (m) { hits.push(`${full}: ${m[0]}`); break; } }
    }
  }
})(".");
if (hits.length) { console.error("The old product's name is still present:\n" + hits.slice(0, 50).join("\n")); process.exit(1); }
console.log("No trace of the source product's name.");
