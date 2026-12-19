/**
 * Lists the sentences of a guide script file (default cues included) as groups rehab-guide / ur-rehab-guide, for the female recordings.
 *   node --experimental-strip-types scripts/voice/collect-guide.mts <guide.ts> <out.json>
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { toSpoken } from "../../src/lib/speech/spoken.ts";
import { sentenceKey, splitSentences } from "../../src/lib/speech/clip-key.ts";
import { loadUrdu, prepareUrdu } from "./urdu.mts";
import { DEFAULT_LINES } from "../../src/lib/rehabverse/lines.ts";

const guide = await import(pathToFileURL(path.resolve(process.argv[2])).href);
const urdu = loadUrdu(path.resolve(import.meta.dirname, "../.."));
const walk = (v: any, f: (k: string, n: any) => void, k = "") => {
  if (Array.isArray(v)) v.forEach((i) => walk(i, f, k));
  else if (v && typeof v === "object") { f(k, v); for (const [kk, vv] of Object.entries(v)) walk(vv, f, kk); }
};
const en: string[] = [], ru: string[] = [];
walk(guide, (k, n) => { if (k === "say" && typeof n.en === "string") { en.push(n.en); if (typeof n.ru === "string") ru.push(n.ru); } });
for (const l of Object.values(DEFAULT_LINES)) { en.push(l.en); ru.push(l.ru); }
const groups: any[] = [];
for (const lang of ["en", "ur"] as const) {
  const g: any = { name: lang === "en" ? "rehab-guide" : "ur-rehab-guide", lang, sentences: [], keys: [], ...(lang === "ur" ? { segments: [] } : {}) };
  const seen = new Set<string>();
  for (const line of lang === "en" ? en : ru) for (const s of splitSentences(toSpoken(line, lang === "ur" ? "ur" : "en"))) {
    const key = sentenceKey(s, lang);
    if (seen.has(key)) continue;
    seen.add(key); g.sentences.push(s); g.keys.push(key);
    if (lang === "ur") g.segments.push(prepareUrdu(s, urdu));
  }
  groups.push(g);
}
fs.writeFileSync(process.argv[3], JSON.stringify({ groups }));
console.log(groups.map((g) => `${g.name}:${g.sentences.length}`).join(" "));
