"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileText, Trash2 } from "lucide-react";
import { useLang } from "@/lib/lang";
import { loadSections, removeSection } from "@/lib/bodylab/store";
import { accuracyCsv, accuracySummary, clearAccuracy, loadAccuracy, type AccuracyRow } from "@/lib/bodylab/accuracy";
import { TOOL_NAMES, type LabSection, type LabToolId } from "@/lib/bodylab/types";
import { downloadPdf } from "../health-calculators/posture/scan/pdf-client";

export const TOOLS: { id: LabToolId; href?: string; en: string; ur: string }[] = [
  { id: "posture", href: "/health-calculators/posture/scan", en: "Four-view 3D posture scan with your phone.", ur: "Phone se chaar view ka 3D posture scan." },
  { id: "gait", href: "/body-lab/gait", en: "Walk past the camera: step, hip drop, arm swing.", ur: "Camera ke samne chalein: qadam, hip ka girna, bazoo ka jhoolna." },
  { id: "movement", href: "/body-lab/movement", en: "Squat and single-leg screen with likely contributing factors.", ur: "Squat aur single-leg screen, mumkina wajoohaat ke sath." },
  { id: "rom", href: "/body-lab/rom", en: "Joint range of motion measured by the camera.", ur: "Camera se joint ki range ki napai." },
  { id: "tests", href: "/body-lab/tests", en: "Practise special tests and palpation with live feedback.", ur: "Special tests aur palpation live feedback ke sath practice karein." },
  { id: "manual", href: "/body-lab/manual", en: "Manual therapy practice: your posture, set-up position and mobilisation rhythm.", ur: "Manual therapy practice: aap ki posture, set-up position aur mobilisation ki rhythm." },
];

export default function BodyLabClient() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const [list, setList] = useState<LabSection[]>([]);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [name, setName] = useState("");
  const [pdfLang, setPdfLang] = useState<"en" | "ur">("en");
  const [state, setState] = useState<"idle" | "making" | "failed">("idle");
  const [acc, setAcc] = useState<AccuracyRow[]>([]);
  useEffect(() => { const r = () => setAcc(loadAccuracy()); r(); window.addEventListener("pna-bodylab-accuracy", r); return () => window.removeEventListener("pna-bodylab-accuracy", r); }, []);
  const downloadCsv = () => { const url = URL.createObjectURL(new Blob([accuracyCsv(acc)], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = "body-lab-accuracy-check.csv"; a.click(); URL.revokeObjectURL(url); };

  const refresh = useCallback(() => {
    const l = loadSections();
    setList(l);
    setPicked((p) => { const n: Record<string, boolean> = {}; for (const s of l) n[s.id] = p[s.id] ?? true; return n; });
  }, []);
  useEffect(() => { refresh(); window.addEventListener("pna-bodylab", refresh); window.addEventListener("storage", refresh); return () => { window.removeEventListener("pna-bodylab", refresh); window.removeEventListener("storage", refresh); }; }, [refresh]);
  useEffect(() => { setPdfLang(lang === "ur" ? "ur" : "en"); }, [lang]);

  const chosen = list.filter((s) => picked[s.id]);
  const download = async (sections: LabSection[]) => {
    setState("making");
    try {
      const { buildLabPdf, labFileName } = await import("@/lib/bodylab/pdf");
      const dateText = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      downloadPdf(buildLabPdf({ sections, name: name.trim(), lang: pdfLang, dateText }), labFileName(name, sections));
      setState("idle");
    } catch { setState("failed"); }
  };
  const L = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);

  return (
    <div className="bl-wrap">
      <section aria-labelledby="bl-tools">
        <h2 id="bl-tools">{tx("Choose a tool", "Tool chunein")}</h2>
        <ul className="bl-grid">
          {TOOLS.map((t) => (
            <li key={t.id} className={`bl-card${t.href ? "" : " is-soon"}`}>
              <h3>{L(TOOL_NAMES[t.id])}</h3>
              <p>{ur ? t.ur : t.en}</p>
              {t.href ? <Link className="bl-btn" href={t.href}>{tx("Open tool", "Tool kholein")}</Link> : <span className="bl-soon">{tx("Coming soon", "Jald aa raha hai")}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="bl-route" className="bl-route">
        <h2 id="bl-route">{tx("A full-body check in four steps", "Poore jism ka jaiza chaar qadam mein")}</h2>
        <ol>
          <li>{tx("Posture scan: four phone views.", "Posture scan: phone ke chaar view.")}</li>
          <li>{tx("Gait check: walk toward and past the camera.", "Chaal ka jaiza: camera ki taraf aur samne se chalein.")}</li>
          <li>{tx("Movement screen: squat and one-leg stance.", "Harkat ka jaiza: squat aur ek taang par khade hona.")}</li>
          <li>{tx("Range of motion: any joint that feels stiff, both sides.", "Joint ki range: jo joint akra lage, dono taraf.")}</li>
        </ol>
        <p>{tx("After each step press “Add to Body Lab report”, then tick what you want below and download one PDF. You can also use just one tool and download only that result.", "Har qadam ke baad “Body Lab report mein shamil karein” dabayein, phir neeche jo chahiye tick karke aik PDF download karein. Aap sirf aik tool bhi use kar ke sirf wohi nateeja download kar sakte hain.")}</p>
      </section>

      <section aria-labelledby="bl-res" className="bl-results">
        <h2 id="bl-res"><FileText aria-hidden="true" /> {tx("My results and PDF", "Mere nateeje aur PDF")}</h2>
        {list.length === 0 ? (
          <p className="bl-empty">{tx("No results yet. Use a tool, then press “Add to Body Lab report” on its result page. Results stay in this browser only.", "Abhi koi nateeja nahi. Koi tool use karein, phir uske result par “Add to Body Lab report” dabayein. Nateeje sirf isi browser mein rehte hain.")}</p>
        ) : (
          <>
            <p>{tx("Tick the results you want. The PDF will contain only those.", "Jo nateeje chahiye un par tick karein. PDF mein sirf wahi hongay.")}</p>
            <ul className="bl-list">
              {list.map((s) => (
                <li key={s.id}>
                  <label>
                    <input type="checkbox" checked={!!picked[s.id]} onChange={(e) => setPicked((p) => ({ ...p, [s.id]: e.target.checked }))} />
                    <span><strong>{L(TOOL_NAMES[s.tool])}</strong> — {L(s.title)} <em>{new Date(s.at).toLocaleDateString("en-GB")}</em></span>
                  </label>
                  <button type="button" className="bl-ico" onClick={() => download([s])} aria-label={tx("Download this result only", "Sirf yeh nateeja download karein")}><Download aria-hidden="true" /></button>
                  <button type="button" className="bl-ico" onClick={() => { removeSection(s.id); }} aria-label={tx("Delete this result", "Yeh nateeja hata dein")}><Trash2 aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <div className="bl-form">
              <label>{tx("Name on the report (optional)", "Report par naam (marzi)")}<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
              <label>{tx("Language", "Zaban")}<select value={pdfLang} onChange={(e) => setPdfLang(e.target.value as "en" | "ur")}><option value="en">English</option><option value="ur">Roman Urdu</option></select></label>
            </div>
            <button type="button" className="bl-btn bl-main" disabled={!chosen.length || state === "making"} onClick={() => download(chosen)}>
              <Download aria-hidden="true" /> {state === "making" ? tx("Making PDF…", "PDF ban rahi hai…") : tx(`Download PDF (${chosen.length} selected)`, `PDF download karein (${chosen.length} chune)`)}
            </button>
            {state === "failed" ? <p role="alert" className="bl-err">{tx("The PDF could not be made. Please try again.", "PDF nahi ban saki. Dobara koshish karein.")}</p> : null}
          </>
        )}
      </section>
      {acc.length > 0 && (
        <section className="bl-card" aria-labelledby="bl-acc-h">
          <h2 id="bl-acc-h">{tx("Accuracy check log", "Accuracy check ka record")}</h2>
          <p className="bl-sub">{tx("Your own measurements compared with the camera. Stored only in this browser.", "Aap ki apni measurements camera ke muqable mein. Sirf is browser mein.")}</p>
          <ul>{accuracySummary(acc).map((r) => <li key={r.finding}>{r.finding}: {tx(`${r.n} comparison(s), average error ${r.mae}, bias ${r.bias > 0 ? "+" : ""}${r.bias}`, `${r.n} muqable, ausat ghalti ${r.mae}, jhukao ${r.bias > 0 ? "+" : ""}${r.bias}`)}</li>)}</ul>
          <div className="bl-actions">
            <button type="button" className="bl-btn" onClick={downloadCsv}><Download aria-hidden="true" /> {tx("Download CSV", "CSV download karein")}</button>
            <button type="button" className="bl-btn bl-alt" onClick={() => clearAccuracy()}><Trash2 aria-hidden="true" /> {tx("Clear log", "Record saaf karein")}</button>
          </div>
        </section>
      )}
    </div>
  );
}
