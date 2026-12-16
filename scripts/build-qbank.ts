/**
 * Builds the licensing-exam question bank: public/qbank/<section>.json (what the page loads) and public/qbank/manifest.json.
 * Authoring: src/lib/qbank/questions/<section>.ts (append only, ids come from the position). The build rotates the options so the right answer is spread over A-D
 * (deterministic, from the id), and links every question to the PNA Teacher lessons that teach it (public/teacher-data/index.json): an explicit `lesson` list wins,
 * otherwise the best word-overlap match among the lessons of the section's areas. `--check` fails when a file is missing or its questions are stale
 * (links are ignored in the check, so adding a lesson never breaks the deploy). Keep the bank OUT of the Worker: only the page's small client code is bundled.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SECTIONS } from "../src/lib/qbank/blueprint.ts";
import type { QDraft, QItem, SectionId } from "../src/lib/qbank/types.ts";
import { kin } from "../src/lib/qbank/questions/kin.ts";
import { kin2 } from "../src/lib/qbank/questions2/kin.ts";
import { anat } from "../src/lib/qbank/questions/anat.ts";
import { anat2 } from "../src/lib/qbank/questions2/anat.ts";
import { cdm } from "../src/lib/qbank/questions/cdm.ts";
import { cdm2 } from "../src/lib/qbank/questions2/cdm.ts";
import { agents } from "../src/lib/qbank/questions/agents.ts";
import { agents2 } from "../src/lib/qbank/questions2/agents.ts";
import { ther } from "../src/lib/qbank/questions/ther.ts";
import { ther2 } from "../src/lib/qbank/questions2/ther.ts";
import { special } from "../src/lib/qbank/questions/special.ts";
import { special2 } from "../src/lib/qbank/questions2/special.ts";
import { cardio } from "../src/lib/qbank/questions/cardio.ts";
import { cardio2 } from "../src/lib/qbank/questions2/cardio.ts";
import { sports } from "../src/lib/qbank/questions/sports.ts";
import { sports2 } from "../src/lib/qbank/questions2/sports.ts";
import { neuro } from "../src/lib/qbank/questions/neuro.ts";
import { neuro2 } from "../src/lib/qbank/questions2/neuro.ts";
import { msk } from "../src/lib/qbank/questions/msk.ts";
import { msk2 } from "../src/lib/qbank/questions2/msk.ts";

const BANK: Record<SectionId, readonly QDraft[]> = {
  kin: [...kin, ...kin2], anat: [...anat, ...anat2], cdm: [...cdm, ...cdm2], agents: [...agents, ...agents2], ther: [...ther, ...ther2],
  special: [...special, ...special2], cardio: [...cardio, ...cardio2], sports: [...sports, ...sports2], neuro: [...neuro, ...neuro2], msk: [...msk, ...msk2],
};
// Later batches (questions3, questions4, ...) are picked up automatically: export const <sec><n> from src/lib/qbank/questions<n>/<sec>.ts
for (let n = 3; n < 20; n++) {
  for (const sec of Object.keys(BANK) as SectionId[]) {
    const file = path.join(process.cwd(), "src", "lib", "qbank", `questions${n}`, `${sec}.ts`);
    if (!fs.existsSync(file)) continue;
    const mod = (await import(pathToFileURL(file).href)) as Record<string, readonly QDraft[]>;
    const extra = mod[`${sec}${n}`];
    if (!extra) throw new Error(`${file} must export ${sec}${n}`);
    BANK[sec] = [...BANK[sec], ...extra];
  }
}
const OUT = path.join(process.cwd(), "public", "qbank");
const check = process.argv.includes("--check");

type Lesson = { slug: string; title: string; area: string; keywords?: string };
const lessons: Lesson[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/teacher-data/index.json"), "utf8"));
const STOP = new Set("which what that this with from have been were will when then than into your their there about after before during most more only also such each other both patient patients should would could does following correct best most likely used uses using test".split(" "));
const words = (s: string) => [...new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w)))];
const lessonWords = lessons.map((l) => new Set(words(`${l.title} ${l.title} ${l.keywords ?? ""}`)));
const df = new Map<string, number>();
for (const set of lessonWords) for (const w of set) df.set(w, (df.get(w) ?? 0) + 1);
const idf = (w: string) => Math.log(1 + lessons.length / (df.get(w) ?? 1));

function link(sec: (typeof SECTIONS)[number], d: QDraft): Array<[string, string]> {
  if (d.lesson) return d.lesson.map((slug) => { const l = lessons.find((x) => x.slug === slug); if (!l) throw new Error(`unknown lesson ${slug}`); return [l.slug, l.title] as [string, string]; });
  const q = words(`${d.topic} ${d.q} ${d.right} ${d.why}`);
  const score = (i: number) => q.reduce((s, w) => s + (lessonWords[i].has(w) ? idf(w) : 0), 0);
  const pick = (inArea: boolean) =>
    lessons.map((l, i) => ({ l, s: inArea && !sec.areas.includes(l.area) ? 0 : score(i) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 2);
  let top = pick(true);
  if (!top.length || top[0].s < 6) top = pick(false);
  return top.filter((x, i) => x.s >= 9 && x.s >= top[0].s * 0.6 && i < 2).map((x) => [x.l.slug, x.l.title] as [string, string]);
}

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const problems: string[] = [];
const seen = new Set<string>();
const files: Record<string, QItem[]> = {};
const manifest: Record<string, { name: string; weight: number; count: number; topics: Record<string, number> }> = {};
let unlinked = 0;

for (const sec of SECTIONS) {
  const list = BANK[sec.id];
  const items: QItem[] = list.map((d, n) => {
    const id = `${sec.id}-${n + 1}`;
    const opts = [d.right, ...d.wrong];
    if (new Set(opts.map((o) => o.trim().toLowerCase())).size !== 4) problems.push(`${id}: the four options must differ`);
    if (opts.some((o) => !o.trim())) problems.push(`${id}: empty option`);
    if (d.q.length < 15 || !d.q.trim().endsWith("?")) problems.push(`${id}: the question must be a full sentence ending with ?`);
    if (d.why.length < 40) problems.push(`${id}: the explanation is too short`);
    const key = d.q.trim().toLowerCase();
    if (seen.has(key)) problems.push(`${id}: duplicate question`);
    seen.add(key);
    const at = hash(id) % 4; // where the right answer goes
    const rest = [...d.wrong];
    const o = [...rest.slice(0, at), d.right, ...rest.slice(at)] as [string, string, string, string];
    const l = link(sec, d);
    if (!l.length) unlinked++;
    return { id, t: d.topic, q: d.q, o, a: at as 0 | 1 | 2 | 3, w: d.why, l };
  });
  files[sec.id] = items;
  const topics: Record<string, number> = {};
  for (const i of items) topics[i.t] = (topics[i.t] ?? 0) + 1;
  manifest[sec.id] = { name: sec.name, weight: sec.weight, count: items.length, topics };
}

const total = Object.values(files).reduce((s, f) => s + f.length, 0);
const out: Record<string, string> = { "manifest.json": JSON.stringify({ total, sections: manifest }) };
for (const [id, items] of Object.entries(files)) out[`${id}.json`] = JSON.stringify(items);

const stripLinks = (text: string) => { try { const v = JSON.parse(text); return JSON.stringify(Array.isArray(v) ? v.map((x: QItem) => ({ ...x, l: undefined })) : v); } catch { return text; } };
if (check) {
  for (const [name, text] of Object.entries(out)) {
    const file = path.join(OUT, name);
    if (!fs.existsSync(file)) { problems.push(`${name} is missing: run npm run build:qbank`); continue; }
    if (stripLinks(fs.readFileSync(file, "utf8")) !== stripLinks(text)) problems.push(`${name} is stale: run npm run build:qbank`);
  }
} else {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, text] of Object.entries(out)) fs.writeFileSync(path.join(OUT, name), text);
}
if (problems.length) { console.error(`Question bank: ${problems.length} problem(s)\n - ${problems.join("\n - ")}`); process.exit(1); }
console.log(`Question bank OK: ${total} questions in ${SECTIONS.length} sections${check ? "" : " (written to public/qbank)"}; ${total - unlinked} linked to PNA Teacher lessons.`);
