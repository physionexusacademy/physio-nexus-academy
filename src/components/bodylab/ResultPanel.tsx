"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, FilePlus2, RotateCcw } from "lucide-react";
import { useLang } from "@/lib/lang";
import type { AnalysisResult } from "@/lib/bodylab/analysis";
import { CAUSES } from "@/lib/bodylab/causes";
import { FINDING_TEXT, FLAG_TEXT, PROBLEM_TEXT, WARNING_TEXT, fmt, fmtMargin } from "@/lib/bodylab/findings-text";
import { REFERENCE_KIND, saveAccuracy } from "@/lib/bodylab/accuracy";
import { saveSection } from "@/lib/bodylab/store";
import type { LabSection } from "@/lib/bodylab/types";
import { downloadPdf } from "@/app/health-calculators/posture/scan/pdf-client";

/** The result of any Body Lab tool: numbers with margins, what looks different, the possible contributors (an idea to check), and the buttons to keep or download it. */
export default function ResultPanel({ result, section, faults, onAgain, coach }: { result: AnalysisResult; section: LabSection; faults: string[]; onAgain: () => void; coach?: { feedback: { en: string; ur: string }[]; teach: { en: string; ur: string }; lesson: string } }) {
  const [lang] = useLang();
  const ur = lang === "ur";
  const L = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);
  const tx = (en: string, u: string) => (ur ? u : en);
  const [added, setAdded] = useState(false);
  const [state, setState] = useState<"idle" | "making" | "failed">("idle");
  const [name, setName] = useState("");

  if (!result.ok) {
    return (
      <div className="bl-res">
        <p role="alert" className="bl-err"><AlertTriangle aria-hidden="true" /> {result.reason ? L(PROBLEM_TEXT[result.reason]) : tx("The clip could not be read.", "Clip parhi nahi ja saki.")}</p>
        <button type="button" className="bl-btn" onClick={onAgain}><RotateCcw aria-hidden="true" /> {tx("Try again", "Dobara koshish karein")}</button>
      </div>
    );
  }
  const download = async () => {
    setState("making");
    try {
      const { buildLabPdf, labFileName } = await import("@/lib/bodylab/pdf");
      const dateText = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      downloadPdf(buildLabPdf({ sections: [section], name: name.trim(), lang: ur ? "ur" : "en", dateText }), labFileName(name, [section]));
      setState("idle");
    } catch { setState("failed"); }
  };
  return (
    <div className="bl-res">
      <h2>{tx("Your result", "Aap ka nateeja")}</h2>
      <p className="bl-sub">{tx(`${result.frames} frames over ${result.seconds} seconds.`, `${result.seconds} second mein ${result.frames} frames.`)}</p>
      {result.quality && result.quality.warnings.length > 0 && (
        <div role="note" className="bl-warn">
          <strong><AlertTriangle aria-hidden="true" /> {tx("Check the recording", "Recording check karein")}</strong>
          <ul>{result.quality.warnings.map((w) => <li key={w}>{L(WARNING_TEXT[w])}</li>)}</ul>
        </div>
      )}
      <ul className="bl-find">
        {result.findings.map((f) => (
          <li key={f.id} data-flag={f.flag}>
            <div><strong>{L(FINDING_TEXT[f.id]?.label ?? { en: f.id, ur: f.id })}</strong><span>{fmt(f)} <em>{fmtMargin(f)}</em></span></div>
            <p>{L(FINDING_TEXT[f.id]?.what ?? { en: "", ur: "" })}</p>
            <b className={`bl-chip bl-${f.flag}`}>{L(FLAG_TEXT[f.flag])}</b>
          </li>
        ))}
      </ul>
      <AccuracyCheck result={result} tool={section.tool} at={section.at} L={L} tx={tx} />
      {coach ? (
        <div className="bl-why">
          <h3>{tx("Coach feedback", "Coach ki rehnumai")}</h3>
          <ul>{coach.feedback.map((f, i) => <li key={i}>{L(f)}</li>)}</ul>
          <h4>{tx("What this test is for", "Yeh test kis liye hai")}</h4>
          <p>{L(coach.teach)} <Link href={coach.lesson}>{tx("Read the PNA lesson", "PNA lesson parhein")}</Link></p>
        </div>
      ) : faults.length > 0 ? (
        <div className="bl-why">
          <h3>{tx("What could be contributing (an idea to check, not a diagnosis)", "Kya wajah ho sakti hai (check karne ka andaza, tashkhees nahi)")}</h3>
          {faults.map((id) => { const c = CAUSES[id]; if (!c) return null; return (
            <article key={id}>
              <h4>{L(c.fault)}</h4>
              <ul>{c.possible.map((p, i) => <li key={i}>{L(p)}</li>)}</ul>
              <p><strong>{tx("To confirm:", "Tasdeeq ke liye:")}</strong> {L(c.confirm)} <Link href={c.lesson}>{tx("Read the PNA lesson", "PNA lesson parhein")}</Link></p>
              <small>{tx("Confidence: ", "Bharosa: ")}{c.confidence === "moderate" ? tx("moderate", "darmiyana") : tx("low", "kam")}</small>
            </article>
          ); })}
        </div>
      ) : <p className="bl-ok">{tx("The camera found no clear difference in this clip. That does not rule out a problem; if you have pain or weakness, see a physiotherapist.", "Camera ko is clip mein koi wazeh farq nahi mila. Is ka matlab yeh nahi ke masla nahi; dard ya kamzori ho to physiotherapist ko dikhayein.")}</p>}
      <p className="bl-safe">{tx("A phone camera sees movement only, not muscles, nerves, fascia or bones. A clinician must confirm any idea above. See a doctor for pain that will not settle, numbness or weakness.", "Phone camera sirf harkat dekhta hai, muscles, nerves, fascia ya haddiyan nahi. Oopar ke kisi bhi andaze ki tasdeeq clinician kare. Na thamne wale dard, sunn hone ya kamzori par doctor ko dikhayein.")}</p>
      <div className="bl-form"><label>{tx("Name on the PDF (optional)", "PDF par naam (marzi)")}<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label></div>
      <div className="bl-actions">
        <button type="button" className="bl-btn" onClick={download} disabled={state === "making"}><Download aria-hidden="true" /> {state === "making" ? tx("Making PDF…", "PDF ban rahi hai…") : tx("Download PDF of this result", "Is nateeje ki PDF download karein")}</button>
        <button type="button" className="bl-btn bl-alt" onClick={() => setAdded(saveSection(section))}><FilePlus2 aria-hidden="true" /> {added ? tx("Added to Body Lab report", "Body Lab report mein shamil") : tx("Add to Body Lab report", "Body Lab report mein shamil karein")}</button>
        {added && <Link className="bl-btn bl-alt" href="/body-lab">{tx("Open Body Lab", "Body Lab kholein")}</Link>}
        <button type="button" className="bl-btn bl-alt" onClick={onAgain}><RotateCcw aria-hidden="true" /> {tx("Try again", "Dobara karein")}</button>
      </div>
      {state === "failed" && <p role="alert" className="bl-err">{tx("The PDF could not be made.", "PDF nahi ban saki.")}</p>}
    </div>
  );
}

/** Optional: type the reference measurement (goniometer, hand count, stopwatch) to see the camera's error; rows are kept in this browser and exported as CSV from Body Lab. */
function AccuracyCheck({ result, tool, at, L, tx }: { result: AnalysisResult; tool: string; at: string; L: (b: { en: string; ur: string }) => string; tx: (en: string, u: string) => string }) {
  const options = result.findings.filter((f) => REFERENCE_KIND[f.id]);
  const [open, setOpen] = useState(false);
  const [id, setId] = useState(options[0]?.id ?? "");
  const [val, setVal] = useState("");
  const [done, setDone] = useState<string | null>(null);
  if (!options.length) return null;
  const f = options.find((o) => o.id === id) ?? options[0];
  const kind = REFERENCE_KIND[f.id];
  const camera = f.id.startsWith("rom_") ? f.value : f.value;
  const submit = () => {
    const ref = Number(val.replace(",", "."));
    if (!Number.isFinite(ref) || ref <= 0) return;
    saveAccuracy({ at, tool, finding: f.id, camera, reference: ref, unit: kind.unit, note: f.note ?? "" });
    const err = Math.round((camera - ref) * 10) / 10;
    setDone(tx(`Camera ${camera}, your reading ${ref}: difference ${err > 0 ? "+" : ""}${err} ${kind.unit}. Saved in this browser.`, `Camera ${camera}, aap ki reading ${ref}: farq ${err > 0 ? "+" : ""}${err} ${kind.unit}. Is browser mein save ho gaya.`));
  };
  return (
    <div className="bl-acc">
      <button type="button" className="bl-btn bl-alt" aria-expanded={open} onClick={() => setOpen(!open)}>{tx("Check accuracy against your own measurement", "Apni measurement se accuracy check karein")}</button>
      {open && (
        <div className="bl-form">
          {options.length > 1 && (
            <label>{tx("Finding", "Finding")}<select value={f.id} onChange={(e) => { setId(e.target.value); setDone(null); }}>{options.map((o) => <option key={o.id} value={o.id}>{L(FINDING_TEXT[o.id]?.label ?? { en: o.id, ur: o.id })}</option>)}</select></label>
          )}
          <label>{L(kind)}<input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} /></label>
          <button type="button" className="bl-btn" onClick={submit}>{tx("Compare and save", "Compare karke save karein")}</button>
          {done && <p role="status">{done}</p>}
          <small>{tx("Many comparisons are needed before the camera can be trusted for a joint. The Body Lab page can export these as a CSV.", "Camera par bharosa karne ke liye bohat saari comparisons chahiye. Body Lab page se ye CSV mein export ho sakti hain.")}</small>
        </div>
      )}
    </div>
  );
}
