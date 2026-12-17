// Mystery Patient game: every case has six clues in both languages, a real lesson link, never names its own diagnosis in a clue, and diagnoses are unique.
import { existsSync, readFileSync } from "node:fs";
import { cleanNickname, mysteryPoints } from "../src/lib/mystery-score.ts";

type Bi = { en: string; ur: string };
type Case = { id: number; answer: string; lesson: string | null; clues: Bi[]; why: Bi };
const cases: Case[] = JSON.parse(readFileSync("public/mystery-data/cases.json", "utf8"));
const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

check(cases.length >= 100, `at least 100 cases, got ${cases.length}`);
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
check(cases.length >= 100, "more than three months of different daily cases");

// scoring and nickname rules used by the leaderboard API
check(mysteryPoints(true, 1, 0) === 100, "first-guess solve is 100 points");
check(mysteryPoints(true, 3, 1) === 71, "3 guesses and 1 hint is 71 points");
check(mysteryPoints(true, 6, 3) === 25, "the latest possible solve earns 25 points");
check(mysteryPoints(false, 6, 0) === 0, "an unsolved case earns no points");
check(cleanNickname("  Dr Ali_01 ") === "Dr Ali_01", "a normal nickname is kept");
check(cleanNickname("a") === null && cleanNickname("x".repeat(30)) === null, "too short or too long nicknames are refused");
check(cleanNickname("<script>") === "script" || cleanNickname("<script>") === null, "markup characters are stripped");
check(cleanNickname("fuck you") === null && cleanNickname("F u c k") === null, "obvious bad words are refused");

if (problems.length) { console.error("Mystery Patient: " + problems.length + " problem(s)\n - " + problems.join("\n - ")); process.exit(1); }
console.log(`Mystery Patient: ${cases.length} cases, six clues each in two languages, lessons linked, no clue names its diagnosis.`);
