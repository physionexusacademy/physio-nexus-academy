import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { relatedLessons } from "../src/lib/teacher/related-lessons.ts";

/**
 * SEO round 2 guards (2026-11-29): retired Knowledge Hub addresses go to a real, closest page; hand-written titles stay within search limits;
 * every page has a social preview image; the www host redirects; every lesson gets "Keep learning" links and every lesson is linked from others.
 */
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f: string) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f: string) => fs.existsSync(path.join(root, f));
let n = 0;
const ok = (c: boolean, m: string) => { n++; assert.ok(c, m); };

// 1. Knowledge Hub redirects: every destination is a real page
const kh = JSON.parse(read("content/seo/knowledge-hub-redirects.json")) as Record<string, string>;
const lessons = JSON.parse(read("public/teacher-data/index.json")) as { slug: string; kind: string; title: string; area: string; keywords: string; href: string }[];
const lessonSlugs = new Set(lessons.filter((l) => l.kind === "concept").map((l) => l.slug));
ok(Object.keys(kh).length >= 120, "the retired Knowledge Hub articles that Google knew all have a redirect");
for (const [from, to] of Object.entries(kh)) {
  ok(from.startsWith("/knowledge-hub/"), `${from} is a Knowledge Hub address`);
  const [, section, slug] = to.split("/");
  const real =
    to === "/conditions" ||
    (section === "learn" && lessonSlugs.has(slug)) ||
    (section === "conditions" && exists(`public/conditions-data/${slug}.json`)) ||
    (section === "manual-therapy" && exists(`public/manual-therapy-data/chapters/${slug}.json`));
  ok(real, `${from} redirects to ${to}, which is not a real page`);
}
const cfg = read("next.config.js");
ok(cfg.includes("content/seo/knowledge-hub-redirects.json") && cfg.indexOf("knowledge-hub-redirects.json") < cfg.indexOf("source: '/knowledge-hub/:path*'"), "the specific redirects come before the catch-all /knowledge-hub/:path*");
ok(/value: 'www\.physionexusacademy\.com'/.test(cfg) && /destination: 'https:\/\/physionexusacademy\.com\/:path\*'/.test(cfg), "the www host redirects to the main address");

// 2. hand-written titles and descriptions
const ov = JSON.parse(read("content/seo/overrides.json")) as Record<string, { title?: string; description?: string }>;
for (const [p, o] of Object.entries(ov)) {
  if (o.title) ok(o.title.length >= 30 && o.title.length <= 60, `${p}: title is ${o.title.length} characters`);
  if (o.description) ok(o.description.length >= 110 && o.description.length <= 158, `${p}: description is ${o.description.length} characters`);
  const [, section, slug] = p.split("/");
  if (section === "learn") ok(lessonSlugs.has(slug), `${p} is a real lesson`);
}
const titles = Object.values(ov).map((o) => o.title).filter(Boolean);
ok(new Set(titles).size === titles.length, "no two overrides share a title");

// 3. social preview image: one public file, never a file in src/app (a PNG there is bundled into the worker as base64, about 160 KiB gzip each)
for (const f of ["src/app/opengraph-image.png", "src/app/twitter-image.png"]) ok(!fs.existsSync(path.join(root, f)), `${f} must not exist (it would be bundled into the worker)`);
{
  const b = fs.readFileSync(path.join(root, "public/images/pna-og-card.png"));
  ok(b.subarray(1, 4).toString() === "PNG" && b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630, "public/images/pna-og-card.png is a 1200 x 630 PNG");
  ok(b.length < 400 * 1024, "public/images/pna-og-card.png is under 400 KB");
}

ok(fs.existsSync(path.join(root, "public/images/pna-og-card.png")) && read("src/lib/seo/og.ts").includes("/images/pna-og-card.png"), "the default preview image is a public file");
// every page that sets its own openGraph or twitter block lists images (Next replaces the site's block, it does not merge it)
function walk(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(tsx|ts)$/.test(e.name) ? [`${dir}/${e.name}`] : []));
}
for (const f of walk("src/app")) {
  const src = read(f);
  for (const key of ["openGraph", "twitter"]) {
    const m = new RegExp(`\\b${key}\\s*:\\s*\\{`).exec(src);
    if (!m) continue;
    let depth = 0, i = m.index + m[0].length - 1, end = -1;
    for (; i < src.length; i++) { if (src[i] === "{") depth++; else if (src[i] === "}" && --depth === 0) { end = i; break; } }
    ok(end > 0 && /\bimages\s*:/.test(src.slice(m.index, end)), `${f}: its ${key} block lists images`);
  }
}

// 4. internal links between lessons
const concept = lessons.filter((l) => l.kind === "concept");
const inbound = new Map<string, number>();
for (const l of concept) {
  const rel = relatedLessons(l as never, lessons as never);
  ok(rel.length >= 4, `${l.slug} gets at least 4 related lessons (got ${rel.length})`);
  ok(!rel.some((r) => r.href === l.href), `${l.slug} does not link to itself`);
  for (const r of rel) inbound.set(r.href, (inbound.get(r.href) ?? 0) + 1);
}
for (const l of concept) ok((inbound.get(l.href) ?? 0) >= 2, `${l.slug} is linked from at least 2 other lessons`);
const page = read("src/app/learn/[slug]/page.tsx");
ok(page.includes("<RelatedLessons") && page.includes("BreadcrumbList"), "the lesson page renders Keep learning links and breadcrumb data");

// 5. descriptions are not cut at a short first sentence any more
const { fitDescription } = await import("../src/lib/seo/text.ts");
const d = fitDescription("Break one step into 8 pieces — and suddenly every limp starts making sense. You'll name the 8 phases of gait, know which muscles work in each and link common gait deviations to their cause.");
ok(d.length >= 110 && d.length <= 158, `a short first sentence no longer leaves a thin snippet (${d.length} characters)`);

console.log(`SEO round 2: ${n} checks passed (redirect targets, titles, preview image, www, lesson links).`);
