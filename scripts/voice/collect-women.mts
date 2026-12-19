/**
 * Lists the sentences of the women's content (women-intake.ts and the /healthacon learn cards) for the female recordings, in the same
 * format as collect.mts. Groups: women-intake, women-learn (English) and ur-women-intake, ur-women-learn (Roman Urdu).
 *   node --experimental-strip-types scripts/voice/collect-women.mts <out.json>
 */
import fs from "node:fs";
import path from "node:path";
import { toSpoken } from "../../src/lib/speech/spoken.ts";
import { sentenceKey, splitSentences } from "../../src/lib/speech/clip-key.ts";
import { loadUrdu, prepareUrdu } from "./urdu.mts";
import { WOMEN_STAGES, SURGERY_TYPES, SURGERY_SINCE, WOMEN_SIGNS, WOMEN_ADVICE } from "../../src/lib/rehabverse/women-intake.ts";
import { EDU_CARDS } from "../../src/lib/healthacon/education.ts";

const root = path.resolve(import.meta.dirname, "../..");
const urdu = loadUrdu(root);
const seen = new Set<string>();
const groups: any[] = [];
const add = (name: string, lines: string[], lang: "en" | "ur") => {
  const g: any = { name, lang, sentences: [], keys: [], ...(lang === "ur" ? { segments: [] } : {}) };
  for (const line of lines) for (const s of splitSentences(toSpoken(line, lang === "ur" ? "ur" : "en"))) {
    const key = sentenceKey(s, lang);
    if (seen.has(key)) continue;
    seen.add(key); g.sentences.push(s); g.keys.push(key);
    if (lang === "ur") g.segments.push(prepareUrdu(s, urdu));
  }
  groups.push(g);
};
const items = [...WOMEN_STAGES, ...SURGERY_TYPES, ...SURGERY_SINCE, ...WOMEN_SIGNS].map((x) => x.label);
const withStop = (t: string) => (/[.!?]$/.test(t) ? t : t + ".");
add("women-intake", [...items.map((b) => withStop(b.en)), WOMEN_ADVICE.en], "en");
add("women-learn", EDU_CARDS.flatMap((c) => [withStop(c.en.title), ...c.en.body]), "en");
add("ur-women-intake", [...items.map((b) => withStop(b.ru)), WOMEN_ADVICE.ru], "ur");
add("ur-women-learn", EDU_CARDS.flatMap((c) => [withStop(c.ur.title), ...c.ur.body]), "ur");
fs.writeFileSync(process.argv[2], JSON.stringify({ groups }));
console.log(groups.map((g) => `${g.name}:${g.sentences.length}`).join(" "));
