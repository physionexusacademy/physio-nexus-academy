// Body Lab: the PDF holds exactly the results chosen (one, several or all), and a saved result is read back correctly.
import { buildLabPdf, labFileName } from "../src/lib/bodylab/pdf.ts";
import { isSection, type LabSection } from "../src/lib/bodylab/types.ts";

const mk = (id: string, tool: LabSection["tool"], word: string): LabSection => ({
  id, tool, at: "2026-12-17T10:00:00.000Z", title: { en: `Title ${word}`, ur: `Unwaan ${word}` },
  summary: [{ en: `Summary ${word}`, ur: `Khulasa ${word}` }],
  metrics: [{ label: { en: `Metric ${word}`, ur: `Paimana ${word}` }, value: "12°", margin: "± 3°" }],
  causes: [{ fault: { en: `Fault ${word}`, ur: `Kharabi ${word}` }, possible: [{ en: "weak gluteus medius", ur: "kamzor gluteus medius" }], confirm: { en: "single-leg stance", ur: "ek taang par khade hona" } }],
});
const all = [mk("a", "posture", "ALPHA"), mk("b", "gait", "BRAVO"), mk("c", "rom", "CHARLIE")];
const text = (b: Uint8Array) => new TextDecoder("latin1").decode(b);
const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

all.forEach((s) => check(isSection(s), `section ${s.id} should be valid`));
check(!isSection({ id: "x" }), "a broken section must be rejected");

for (const pick of [[all[0]], [all[0], all[2]], all]) {
  const t = text(buildLabPdf({ sections: pick, name: "Test", lang: "en", dateText: "17 December 2026" }));
  check(t.startsWith("%PDF-1.4"), "output is a PDF");
  for (const s of all) {
    const word = s.title.en.replace("Title ", "");
    check(t.includes(word) === pick.some((p) => p.id === s.id), `PDF for ${pick.length} picked results must ${pick.includes(s) ? "" : "not "}contain ${word}`);
  }
}
check(text(buildLabPdf({ sections: [all[1]], name: "", lang: "ur", dateText: "x" })).includes("Unwaan BRAVO"), "Roman Urdu text used when asked");
check(labFileName("", [all[0]], new Date("2026-12-17")).includes("posture"), "single tool named in the file");
check(labFileName("", all, new Date("2026-12-17")).includes("multi"), "several tools named multi");
if (problems.length) { console.error("Body Lab validation failed:\n - " + problems.join("\n - ")); process.exit(1); }
console.log("Body Lab OK: single, several and all results each produce a PDF with only the chosen results.");
