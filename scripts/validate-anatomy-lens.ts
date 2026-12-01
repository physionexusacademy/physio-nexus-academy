import fs from "node:fs";
import { PLATE_CREDITS } from "../src/lib/anatomy-lens/credits.ts";
import { REGIONS } from "../src/lib/anatomy-lens/regions.ts";
import { CONDITION_TITLES } from "../src/lib/anatomy-lens/condition-titles.ts";
import { LAYERS } from "../src/lib/anatomy-lens/types.ts";

/**
 * The Anatomy Lens: every plate is a public-domain drawing with a credit record and a file, every region has all four layers in both languages, every condition link exists,
 * the photo never leaves the phone, and the heavy files stay out of the Worker.
 */
const read = (f: string) => fs.readFileSync(f, "utf8");
let checks = 0;
const failures: string[] = [];
const ok = (c: unknown, m: string) => { checks++; if (!c) failures.push(m); };

ok(REGIONS.length === 10, "ten regions");
const used = new Set<number>();
for (const r of REGIONS) {
  ok(r.name.en && r.name.ur && r.blurb.en && r.blurb.ur, `${r.id}: names in both languages`);
  ok(r.spots.length >= 1 && r.spots.length <= 2 && r.spots.every((s) => s.x > 0 && s.x < 100 && s.y > 0 && s.y < 100), `${r.id}: one or two tap spots on the body map`);
  for (const layer of LAYERS) {
    const l = r.layers[layer];
    ok(l && l.intro.en.length > 80 && l.intro.ur.length > 80, `${r.id}/${layer}: an introduction in both languages`);
    ok(l.plates.length >= 2, `${r.id}/${layer}: at least two plates`);
    const seen = new Set<number>();
    for (const p of l.plates) {
      used.add(p.n);
      ok(!seen.has(p.n), `${r.id}/${layer}: plate ${p.n} is listed twice`);
      seen.add(p.n);
      ok(p.title.en && p.title.ur, `${r.id}/${layer}/${p.n}: a title in both languages`);
      ok(p.labels.length >= 3 && p.labels.every((x) => x.trim().length > 2), `${r.id}/${layer}/${p.n}: at least three named structures`);
      ok(fs.existsSync(`public/anatomy-lens/plate-${p.n}.webp`), `${r.id}/${layer}/${p.n}: the picture file exists`);
      ok(p.w >= 150 && p.h >= 150, `${r.id}/${layer}/${p.n}: the picture has a size`);
    }
  }
  ok(r.problems.length >= 3, `${r.id}: at least three condition links`);
  ok(new Set(r.spots.map((s) => `${s.x},${s.y}`)).size === r.spots.length, `${r.id}: its tap spots are different`);
  for (const slug of r.problems) {
    ok(fs.existsSync(`public/conditions-data/${slug}.json`), `${r.id}: condition guide ${slug} exists`);
    ok(!!CONDITION_TITLES[slug], `${r.id}: a name for ${slug}`);
  }
}
// plates that show the genitals or pelvic organs are never used: this is a tool for everyone, children included
for (const n of [821, 823, 824, 828, 829, 580, 586, 539]) ok(!used.has(n), `plate ${n} shows the pelvic organs and must not be used`);
// credits: only the plates in use, all public domain, all with a file and an author
for (const [n, c] of Object.entries(PLATE_CREDITS)) {
  ok(used.has(Number(n)), `plate ${n} has a credit but is not used`);
  ok(c.licence === "Public domain", `plate ${n}: licence is ${c.licence}, not public domain`);
  ok(/^Gray\d+\.(png|jpg|gif)$/.test(c.file) && c.artist.length > 3, `plate ${n}: a file name and an author`);
}
for (const n of used) ok(!!PLATE_CREDITS[n], `plate ${n} has no credit record`);
// files: nothing in public/anatomy-lens that is not a credited plate, and each is a reasonable size
const files = fs.readdirSync("public/anatomy-lens");
ok(files.every((f) => /^plate-\d+\.webp$/.test(f) && used.has(Number(f.match(/\d+/)![0]))), "only credited plates are in public/anatomy-lens");
ok(files.every((f) => fs.statSync(`public/anatomy-lens/${f}`).size < 400_000), "every plate file is under 400 KB");

// the page: the photo stays on the phone, three.js and the Worker are not involved
const ui = read("src/app/anatomy-lens/AnatomyLens.tsx");
ok(!/\bfetch\(|sendBeacon|XMLHttpRequest|FormData|WebSocket|localStorage|sessionStorage/.test(ui), "the page sends and stores nothing");
ok(/URL\.createObjectURL/.test(ui) && /URL\.revokeObjectURL/.test(ui), "the photo is only an in-memory object URL and is let go");
ok(!/from "three"|PoseRuntime|mediapipe/i.test(ui), "no 3D or pose model is loaded for this page");
ok(/loading="lazy"/.test(ui), "plates are loaded lazily");
ok(/role="tablist"/.test(ui) && /aria-selected/.test(ui), "the layers are real tabs");
ok(/standard teaching diagrams/.test(ui) && /not a picture of your own body/.test(ui), "the page says they are standard diagrams, not the person's own body");
ok(/commons\.wikimedia\.org\/wiki\/File:/.test(ui) && /public domain/i.test(ui), "the plates are credited on the page");
const page = read("src/app/anatomy-lens/page.tsx");
ok(!/"use client"/.test(page) && /export const metadata/.test(page), "the page is a server page with metadata");
ok(read("src/app/sitemap.ts").includes('"/anatomy-lens"'), "the page is in the sitemap");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Anatomy Lens: ${checks} checks passed (public-domain plates with credits, all layers in both languages, links exist, photo stays on the phone).`);
