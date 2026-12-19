#!/usr/bin/env node
// Replaces the placeholder address (https://womenrehab.example) everywhere with the real one: node scripts/set-domain.mjs https://your-domain
import fs from "node:fs";
import path from "node:path";
const next = process.argv[2];
if (!next || !/^https:\/\/[a-z0-9.-]+$/i.test(next)) { console.error("usage: set-domain.mjs https://your-domain"); process.exit(2); }
const old = JSON.parse(fs.readFileSync("product.config.json", "utf8")).siteUrl;
const oldHost = new URL(old).host, newHost = new URL(next).host;
let n = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".next", ".open-next"].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|mjs|json|md|html|txt|jsonc|yml|webmanifest)$/.test(e.name)) {
      const t = fs.readFileSync(full, "utf8");
      const u = t.replaceAll(old, next).replaceAll(oldHost, newHost);
      if (u !== t) { fs.writeFileSync(full, u); n++; }
    }
  }
})(".");
console.log(`set-domain: ${n} files updated to ${next}. Also set the repository variable SITE_URL and the Supabase Auth Site URL.`);
