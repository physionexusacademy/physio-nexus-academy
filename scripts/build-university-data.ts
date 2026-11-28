/**
 * PNA University: checks the curriculum (content/university/curriculum.json) and writes the tiny route list the sitemap needs
 * (src/lib/university/generated/routes.json: the year numbers, the only part that reaches the worker). Each course is a section of its year's page.
 *
 *   npm run build:university-data         write the route list
 *   npm run validate:university           check everything, and that the route list is fresh (the deploy runs this)
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");
type Topic = { t: string; lesson?: string };
type Course = { code: string; title: string; sem: number; cr: string; kind: string; summary: string; outcomes: string[]; texts: string[]; units: { title: string; topics: Topic[] }[] };
type Year = { n: number; name: string; tagline: string; colour: string; courses: Course[] };
const data = JSON.parse(read("content/university/curriculum.json")) as { years: Year[] };
const lessons = new Set((JSON.parse(read("public/teacher-data/index.json")) as { slug: string }[]).map((l) => l.slug));
const errors: string[] = [];
const fail = (m: string) => errors.push(m);
let checks = 0;
const ok = (cond: unknown, m: string) => { checks++; if (!cond) fail(m); };

ok(data.years.map((y) => y.n).join(",") === "1,2,3,4,5", "the five years, numbered 1 to 5");
const codes = new Set<string>();
for (const y of data.years) {
  ok(y.name && y.tagline && /^#[0-9a-f]{6}$/i.test(y.colour), `year ${y.n}: name, tagline and colour`);
  ok(y.courses.length >= 5, `year ${y.n}: at least five courses`);
  for (const c of y.courses) {
    ok(/^DPT-\d{3}$/.test(c.code) && c.code[4] === String(y.n), `${c.code}: code DPT-${y.n}xx`);
    ok(!codes.has(c.code), `${c.code}: unique code`);
    codes.add(c.code);
    ok(c.sem === 2 * y.n - 1 || c.sem === 2 * y.n, `${c.code}: semester ${c.sem} belongs to year ${y.n}`);
    ok(/^\d\(\d-\d\)$/.test(c.cr), `${c.code}: credit hours like 3(2-1)`);
    ok(c.title && c.summary && c.kind, `${c.code}: title, summary and kind`);
    ok(c.outcomes.length >= 3 && c.texts.length >= 1, `${c.code}: outcomes and textbooks`);
    ok(c.units.length >= 2, `${c.code}: at least two units`);
    const seen = new Set<string>();
    for (const u of c.units) {
      ok(u.title && u.topics.length >= 2, `${c.code} / ${u.title}: a title and at least two topics`);
      for (const t of u.topics) {
        ok(t.t && !seen.has(t.t), `${c.code}: topic "${t.t}" named once`);
        seen.add(t.t);
        if (t.lesson) ok(lessons.has(t.lesson), `${c.code}: "${t.t}" links to a lesson that does not exist (${t.lesson})`);
      }
    }
  }
}
// none of the curriculum is bundled into the worker: only load.ts reads it, at build time, and no file imports it
const srcFiles = (dir: string): string[] => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? srcFiles(path.join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []));
for (const f of srcFiles("src")) ok(!/from\s+["'][^"']*content\/university/.test(read(f)) && !/import\(["'][^"']*curriculum\.json/.test(read(f)), `${f} must not import the curriculum (it would go into the worker)`);
ok(/readFile\(path\.join\(root, "content", "university", "curriculum\.json"\)/.test(read("src/lib/university/load.ts")), "load.ts reads the curriculum from disk at build time");
{
  // one prebuilt route, six pages (campus and five years): every extra route or prebuilt page adds code or manifest entries to the worker
  const page = "src/app/university/[[...slug]]/page.tsx";
  ok(/export const dynamic = "force-static"/.test(read(page)) && /export const dynamicParams = false/.test(read(page)), `${page} is prebuilt, with no pages made on request`);
  const routes = fs.readdirSync(path.join(root, "src/app/university"), { recursive: true }).map(String).filter((f) => f.endsWith("page.tsx"));
  ok(routes.length === 1, `PNA University stays one route (found ${routes.join(", ")})`);
  ok(/return \[\{ slug: \[\] \}, \.\.\.data\.years\.map/.test(read(page)), "only the campus and the five years are prebuilt (each course is a section of its year)");
}
ok(/university\\\.css\$/.test(read("scripts/build-dark-zone-sections.mjs")), "the dark-zone generator leaves university.css alone (it has its own dark and light colours)");

ok(read("src/components/university/UniProgress.tsx").includes('"pna-teacher-progress-v1"') && read("src/lib/teacher/progress.ts").includes('PROGRESS_KEY = "pna-teacher-progress-v1"'), "UniProgress reads the same progress key the PNA Teacher writes");

const routes = JSON.stringify({ years: data.years.map((y) => y.n) }) + "\n";
const target = path.join(root, "src/lib/university/generated/routes.json");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
if (process.argv.includes("--check")) {
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== routes) {
    console.error("src/lib/university/generated/routes.json is stale: run npm run build:university-data");
    process.exit(1);
  }
} else {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, routes);
}
const topics = data.years.flatMap((y) => y.courses.flatMap((c) => c.units.flatMap((u) => u.topics)));
console.log(`PNA University: ${checks} checks passed (${data.years.length} years, ${codes.size} courses, ${topics.length} topics, ${topics.filter((t) => t.lesson).length} with a lecture).`);
