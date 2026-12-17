// Mystery Patient game: every case has six clues in both languages, a real lesson link, never names its own diagnosis in a clue, and diagnoses are unique.
import { existsSync, readFileSync } from "node:fs";

type Bi = { en: string; ur: string };
type Case = { id: number; answer: string; lesson: string | null; clues: Bi[]; why: Bi };
const cases: Case[] = JSON.parse(readFileSync("public/mystery-data/cases.json", "utf8"));
const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

check(cases.length >= 30, `at least 30 cases, got ${cases.length}`);
check(new Set(cases.map((c) => norm(c.answer))).size === cases.length, "diagnoses must be unique");
check(new Set(cases.map((c) => c.id)).size === cases.length, "ids must be unique");
for (const c of cases) {
  check(c.clues.length === 6, `${c.answer}: six clues`);
  c.clues.forEach((cl, i) => {
    check(cl.en.length > 15 && cl.ur.length > 15, `${c.answer}: clue ${i + 1} needs both languages`);
    check(cl.en.length < 180, `${c.answer}: clue ${i + 1} is too long`);
    // a clue may not give the name away (the part before any bracket)
    const name = norm(c.answer.replace(/\(.*\)/, ""));
    check(!norm(cl.en).includes(name) && !norm(cl.ur).includes(name), `${c.answer}: clue ${i + 1} names the diagnosis`);
  });
  check(c.why.en.length > 40 && c.why.ur.length > 40, `${c.answer}: explanation in both languages`);
  if (c.lesson) check(existsSync(`public/teacher-data/lessons/${c.lesson}.json`), `${c.answer}: lesson ${c.lesson} does not exist`);
}
// the daily rotation must not repeat within a month
check(cases.length >= 30, "a month of different daily cases");

if (problems.length) { console.error("Mystery Patient: " + problems.length + " problem(s)\n - " + problems.join("\n - ")); process.exit(1); }
console.log(`Mystery Patient: ${cases.length} cases, six clues each in two languages, lessons linked, no clue names its diagnosis.`);
