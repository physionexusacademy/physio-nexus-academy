"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertTriangle, Download, Eye, EyeOff, FileText, Printer, RotateCcw, Share2, Trash2 } from "lucide-react";
import { useLang } from "@/lib/lang";
import { band, metricDef, type PostureMetricId } from "@/lib/posture/measures";
import { BEND_METRICS, REGIONS, bendNotes, IDEAL_VALUE, compareScans, isSaved, regionSeverity, skeletonPose, summarise, toSaved, type BendMetricId, type Captures, type SavedScan, type ScanView } from "@/lib/posture/scan";
import { BAND_TEXT, METRIC_TEXT, NEXT_STEPS, type Bi } from "@/lib/posture/text";
import { BEND_NOTE_TEXT, BEND_TEXT, COMPARE_TEXT, FACTORS, REGION_FACTORS, REGION_TEXT, REPORT_SAFE, SEVERITY_TEXT, VIEW_TEXT, type FactorId } from "@/lib/posture/scan-text";
import type { SkeletonApi, ViewerLabels } from "@/components/posture/SkeletonViewer";
import { PDF_TEXT, directionOf, glanceLines } from "@/lib/posture/report-text";
import { saveSection } from "@/lib/bodylab/store";
import { canSharePdf, downloadPdf, pdfFileName, sharePdf, toJpeg } from "./pdf-client";

const SkeletonViewer = dynamic(() => import("@/components/posture/SkeletonViewer"), { ssr: false, loading: () => <div className="sv-load" aria-busy="true" /> });

const STORE = "pna-posture-scan-v1";
const loadSaved = (): SavedScan[] => {
  try { const raw = JSON.parse(window.localStorage.getItem(STORE) ?? "[]"); return Array.isArray(raw) ? raw.filter(isSaved) : []; } catch { return []; }
};
const writeSaved = (list: SavedScan[]) => { try { window.localStorage.setItem(STORE, JSON.stringify(list.slice(-5))); return true; } catch { return false; } };

const ICON: Record<FactorId, string> = { phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm4 17h.01", desk: "M3 6h18v8H3zM8 18h8M12 14v4", bed: "M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6", bag: "M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2", driving: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3 12h5M16 12h5M12 14v6", oneleg: "M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 8v6l-3 7M12 14l3 3v4", shoes: "M3 16c0-3 2-4 4-4l3 2 4-3 5 3v4H3z" };

export default function ScanReport({ captures, photos, onAgain, onMore }: { captures: Captures; photos: Partial<Record<ScanView, string>>; onAgain: () => void; onMore: (v: ScanView) => void }) {
  const [lang] = useLang();
  const t = useCallback((b: Bi) => (lang === "ur" ? b.ur : b.en), [lang]);
  const summary = useMemo(() => summarise(captures), [captures]);
  const severities = useMemo(() => regionSeverity(summary), [summary]);
  const pose = useMemo(() => skeletonPose(summary), [summary]);
  const [showPhotos, setShowPhotos] = useState(true);
  const [earlier, setEarlier] = useState<SavedScan[] | null>(null);
  const [remember, setRemember] = useState(true);
  const [who, setWho] = useState("");
  const [at] = useState(() => new Date().toISOString());
  const [skel, setSkel] = useState<SkeletonApi | null>(null);
  const [pdfName, setPdfName] = useState("");
  const [pdfPhotos, setPdfPhotos] = useState(true);
  const [missing, setMissing] = useState(false);
  const [pdfLang, setPdfLang] = useState<"en" | "ur">(lang === "ur" ? "ur" : "en");
  const [pdfState, setPdfState] = useState<"idle" | "making" | "done" | "failed">("idle");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setPdfLang(lang === "ur" ? "ur" : "en"); }, [lang]);
  useEffect(() => { setEarlier(loadSaved()); }, []);
  // The numbers of this scan (never a picture) are kept on this device so that the next scan can be compared; turning "remember" off removes them again.
  useEffect(() => {
    if (earlier === null) return;
    writeSaved(remember ? [...earlier, toSaved(summary, at, who)] : earlier);
  }, [earlier, remember, who, summary, at]);

  const labels: ViewerLabels = {
    front: t({ en: "Front", ur: "Saamne" }), side: t({ en: "Side", ur: "Side" }), back: t({ en: "Back", ur: "Peeche" }),
    spin: t({ en: "Turn slowly", ur: "Aahista ghumayein" }), stop: t({ en: "Stop turning", ur: "Ghumana rokein" }),
    noGl: t({ en: "Your browser cannot show the 3D skeleton. Your numbers below are still complete.", ur: "Aap ka browser 3D skeleton nahi dikha sakta. Neeche aap ke numbers phir bhi mukammal hain." }),
    hint: t({ en: "An illustrative 3D skeleton. Drag to turn it, or use the arrow keys.", ur: "Tasveeri 3D skeleton. Ghumane ke liye drag karein, ya arrow keys istemal karein." }),
    loading: t({ en: "Loading the skeleton (1.3 MB, read on your device)…", ur: "Skeleton load ho raha hai (1.3 MB, aap ke device par)…" }),
    loadFailed: t({ en: "The skeleton could not be loaded (check your connection). Your numbers below are still complete.", ur: "Skeleton load nahi ho saka (apna connection dekhein). Neeche aap ke numbers phir bhi mukammal hain." }),
  };

  const metricIds = (Object.keys(summary) as (keyof typeof summary)[]).filter((k): k is PostureMetricId => k in METRIC_TEXT && !!summary[k as PostureMetricId]);
  const sameWho = (a?: string) => (a ?? "").trim().toLowerCase() === who.trim().toLowerCase();
  const last = [...(earlier ?? [])].reverse().find((e) => sameWho(e.who));
  const unsure = (id: PostureMetricId) => summary[id]?.steady === false || summary[id]?.disagree === true || last?.summary[id]?.steady === false || last?.summary[id]?.disagree === true;
  const changes = last ? metricIds.map((id) => ({ id, before: last.summary[id], after: summary[id], c: unsure(id) ? null : compareScans(last.summary[id], summary[id], IDEAL_VALUE[id] ?? 0), unsure: unsure(id) })).filter((x) => x.before && x.after) : [];
  const shaky = metricIds.filter((id) => summary[id]?.steady === false);
  const opposite = metricIds.filter((id) => summary[id]?.disagree === true);
  const num = (v: number, id: PostureMetricId) => `${v}${metricDef(id).unit === "deg" ? "°" : "%"}`;
  const concern = REGIONS.filter((r) => (severities[r] ?? 0) >= 1);
  const factors = Array.from(new Set(concern.flatMap((r) => REGION_FACTORS[r]))) as FactorId[];
  const skipped = (["front", "side", "back", "bend"] as ScanView[]).filter((v) => !captures[v]?.ok);
  const bend = captures.bend;
  const glance = useMemo(() => glanceLines({ severities, label: (r) => t(REGION_TEXT[r].label), lang: lang === "ur" ? "ur" : "en" }), [severities, t, lang]);

  const makePdf = async (): Promise<{ bytes: Uint8Array; name: string } | null> => {
    const L = (b: Bi) => (pdfLang === "ur" ? b.ur : b.en);
    const { buildReportPdf } = await import("@/lib/posture/report-pdf");
    const views: [string, number, Bi][] = [["front", 0, { en: "Front", ur: "Saamne" }], ["side", 90, { en: "Side", ur: "Side" }], ["back", 180, { en: "Back", ur: "Peeche" }]];
    const skeleton: { label: string; jpeg: NonNullable<Awaited<ReturnType<typeof toJpeg>>> }[] = [];
    for (const [, yaw, name] of views) {
      let url = skel?.snapshot(yaw);
      for (let tries = 0; !url && tries < 3; tries++) { // the 3D view may still be drawing its first frame
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 150)));
        url = skel?.snapshot(yaw);
      }
      const jpeg = url ? await toJpeg(url, 700, 0.88) : null;
      if (jpeg) skeleton.push({ label: L(name), jpeg });
    }
    const photoList: { label: string; jpeg: NonNullable<Awaited<ReturnType<typeof toJpeg>>> }[] = [];
    if (pdfPhotos) {
      for (const v of ["front", "side", "back", "bend"] as ScanView[]) {
        const url = photos[v];
        const jpeg = url ? await toJpeg(url, 900, 0.86) : null;
        if (jpeg) photoList.push({ label: L(VIEW_TEXT[v].name), jpeg });
      }
    }
    const wantedPhotos = pdfPhotos ? (["front", "side", "back", "bend"] as ScanView[]).filter((v) => photos[v]).length : 0;
    setMissing(skeleton.length < 3 || photoList.length < wantedPhotos);
    const unit = (id: PostureMetricId) => (metricDef(id).unit === "deg" ? "°" : "%");
    const metrics = metricIds.map((id) => {
      const c = summary[id]!;
      const b = band(id, c.value, c.plusMinus);
      const notes: string[] = [];
      if (c.sources.length > 1) notes.push(L({ en: "Averaged from the front and back views.", ur: "Saamne aur peeche ke views ka average." }));
      if (c.disagree) notes.push(L({ en: "The front and back views point in opposite directions, so treat this one as unclear and try again.", ur: "Saamne aur peeche ke views ulti taraf ishara karte hain, is liye isay wazeh na samjhein aur dobara try karein." }));
      if (c.steady === false) notes.push(L({ en: "The person moved during this capture, so this number is less certain. A repeat scan, standing still, is better.", ur: "Is capture ke dauran shakhs hila, is liye yeh number kam yaqeeni hai. Saakin khare ho kar dobara scan behtar hai." }));
      const dir = directionOf(id, c.value, c.plusMinus);
      return { label: L(METRIC_TEXT[id].label), value: `${c.value}${unit(id)}`, margin: `± ${c.plusMinus}${unit(id)}`, band: b, chip: L(BAND_TEXT[b].label), line: L(BAND_TEXT[b].line), direction: dir ? L(dir) : undefined, note: notes.join(" ") || undefined, what: L(METRIC_TEXT[id].what), whatLabel: L(PDF_TEXT.whatLabel) };
    });
    const bendRows = bend && bend.ok ? bend.results.map((r) => ({ label: L(BEND_TEXT[r.id as BendMetricId].label), value: `${r.value}${BEND_METRICS[r.id as BendMetricId].unit === "deg" ? "°" : "%"}`, margin: `± ${r.plusMinus}${BEND_METRICS[r.id as BendMetricId].unit === "deg" ? "°" : "%"}`, what: L(BEND_TEXT[r.id as BendMetricId].what) })) : [];
    const day = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const bytes = buildReportPdf({
      title: L(PDF_TEXT.title), subtitle: L(PDF_TEXT.subtitle), brand: "Physio Nexus Academy",
      patientLabel: L(PDF_TEXT.patient), patientName: pdfName.trim(), dateLabel: L(PDF_TEXT.date), dateText: day,
      glanceTitle: L(PDF_TEXT.glance), glance: glanceLines({ severities, label: (r) => L(REGION_TEXT[r].label), lang: pdfLang }),
      skeletonTitle: L(PDF_TEXT.skeleton), skeleton, skeletonNote: L(PDF_TEXT.skeletonNote), legend: [L(SEVERITY_TEXT.stops[0]), L(SEVERITY_TEXT.stops[1]), L(SEVERITY_TEXT.stops[2])],
      regionsTitle: L(PDF_TEXT.regions),
      regions: REGIONS.map((r) => { const sv = severities[r]; return { label: L(REGION_TEXT[r].label), sev: sv, chip: sv === null ? L({ en: "Not measured", ur: "Naapa nahi gaya" }) : L(SEVERITY_TEXT.stops[sv]), says: sv === null ? L(SEVERITY_TEXT.unknown) : L(REGION_TEXT[r].says) }; }),
      photosTitle: L(PDF_TEXT.photos), photos: photoList, photosNote: L(PDF_TEXT.photosNote),
      numbersTitle: L(PDF_TEXT.numbers), metrics,
      bendTitle: L(VIEW_TEXT.bend.name), bend: bendRows, bendNotes: bend && bend.ok ? bendNotes(bend).map((n) => L(BEND_NOTE_TEXT[n])) : [],
      factorsTitle: L(PDF_TEXT.factors), factors: factors.map((f) => ({ label: L(FACTORS[f].label), note: L(FACTORS[f].note) })),
      nextTitle: L(PDF_TEXT.next), next: NEXT_STEPS.map((n) => `${L(n.text)} physionexusacademy.com${n.href}`),
      safeTitle: L(PDF_TEXT.safe), safe: L(REPORT_SAFE),
      limitsTitle: L(PDF_TEXT.limits), limits: PDF_TEXT.limitsList.map(L),
      footer: L(PDF_TEXT.footer), pageWord: L(PDF_TEXT.page),
    });
    return { bytes, name: pdfFileName(pdfName) };
  };
  const [labSaved, setLabSaved] = useState<"idle" | "ok" | "no">("idle");
  const addToLab = () => {
    const unitOf = (id: PostureMetricId) => (metricDef(id).unit === "deg" ? "°" : "%");
    const ok = saveSection({
      id: `posture-${at}`, tool: "posture", at,
      title: { en: who.trim() ? `Scan for ${who.trim()}` : "Four-view scan", ur: who.trim() ? `${who.trim()} ka scan` : "Chaar view ka scan" },
      summary: glanceLines({ severities, label: (r) => REGION_TEXT[r].label.en, lang: "en" }).map((en, i) => ({ en, ur: glanceLines({ severities, label: (r) => REGION_TEXT[r].label.ur, lang: "ur" })[i] ?? en })),
      metrics: metricIds.map((id) => { const c = summary[id]!; return { label: METRIC_TEXT[id].label, value: `${c.value}${unitOf(id)}`, margin: `± ${c.plusMinus}${unitOf(id)}` }; }),
    });
    setLabSaved(ok ? "ok" : "no");
  };
  const onDownload = async () => {
    setPdfState("making");
    try {
      const made = await makePdf();
      if (!made) throw new Error("no file");
      downloadPdf(made.bytes, made.name);
      setCanShare(canSharePdf(made.bytes, made.name));
      setPdfState("done");
    } catch { setPdfState("failed"); }
  };
  const onShare = async () => {
    setPdfState("making");
    try {
      const made = await makePdf();
      if (!made) throw new Error("no file");
      await sharePdf(made.bytes, made.name, t(PDF_TEXT.title));
      setPdfState("done");
    } catch (error) { setPdfState((error as { name?: string })?.name === "AbortError" ? "idle" : "failed"); }
  };
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function"); }, []);

  const clear = () => { try { window.localStorage.removeItem(STORE); } catch { /* nothing to clear */ } setEarlier([]); setRemember(false); };

  return (
    <section className="ps-card sc-report" aria-labelledby="sc-report-h">
      <h2 id="sc-report-h">{t({ en: "Your posture scan", ur: "Aap ka posture scan" })}</h2>
      <p className="ps-prov">{t({ en: "A screen with limits. The skeleton is an illustration, not an X-ray, and it cannot see your spine. The ranges are provisional until the validation study is finished. Left and right are your own sides.", ur: "Hadood wali screen. Skeleton tasveeri misaal hai, X-ray nahi, aur yeh aap ki reedh nahi dekh sakta. Ranges tab tak aarzi hain jab tak validation study khatam na ho. Left aur right aap ke apne sides hain." })}</p>
      {skipped.length > 0 && (
        <p className="ps-note" role="status">
          {t({ en: "Not done or not readable: ", ur: "Nahi hua ya parha nahi ja saka: " })}{skipped.map((v) => t(VIEW_TEXT[v].name)).join(", ")}. {t({ en: "The matching parts of the picture are left plain.", ur: "Tasveer ke mutaliq hissay saade chhode gaye hain." })}{" "}
          {skipped.map((v) => (<button key={v} type="button" className="sc-link" data-print-hide onClick={() => onMore(v)}>{t({ en: `Do the ${VIEW_TEXT[v].name.en.toLowerCase()}`, ur: `${VIEW_TEXT[v].name.ur} karein` })}</button>))}
        </p>
      )}

      {(shaky.length > 0 || opposite.length > 0) && (
        <div className="sc-check" role="note">
          <strong>{t({ en: "Scan check: some numbers are less certain", ur: "Scan check: kuch numbers kam yaqeeni hain" })}</strong>
          <ul>
            {shaky.length > 0 && <li>{t({ en: "The person moved while this was measured: ", ur: "In ko naapte waqt shakhs hila: " })}{shaky.map((id) => t(METRIC_TEXT[id].label)).join(", ")}.</li>}
            {opposite.length > 0 && <li>{t({ en: "The front and back views disagree: ", ur: "Saamne aur peeche ke views mein ikhtilaf: " })}{opposite.map((id) => t(METRIC_TEXT[id].label)).join(", ")}.</li>}
          </ul>
          <p className="ps-note">{t({ en: "Tips for a better repeat: wear fitted clothes (loose clothes hide the shoulders and hips), stand still on a flat floor in good light, and keep the phone at hip height about 2.5 metres away.", ur: "Behtar dobara scan ke liye: fitted kapde pehnein (dhele kapde kandhe aur hips chhupa dete hain), saaf zameen par achhi roshni mein saakin khare hon, aur phone kamar ki oonchai par takreeban 2.5 meter door rakhein." })}</p>
          <button type="button" className="ps-btn ps-ghost" data-print-hide onClick={onAgain}><RotateCcw aria-hidden="true" /> {t({ en: "Scan again", ur: "Dobara scan karein" })}</button>
        </div>
      )}

      {glance.length > 0 && (
        <div className="sc-glance" role="note">
          <strong>{t(PDF_TEXT.glance)}</strong>
          <ul>{glance.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      )}

      <div className="sc-grid">
        <div className="sc-fig">
          <SkeletonViewer pose={pose} severities={severities} labels={labels} onApi={setSkel} />
          <ul className="sc-legend" aria-label={t({ en: "Colours", ur: "Rang" })}>
            <li><i data-k="0" /> {t(SEVERITY_TEXT.stops[0])}</li>
            <li><i data-k="1" /> {t(SEVERITY_TEXT.stops[1])}</li>
            <li><i data-k="2" /> {t(SEVERITY_TEXT.stops[2])}</li>
          </ul>
          <p className="ps-note">{t({ en: "Plain bones were either in the usual range or not measured. A tilt smaller than the tool's margin of error is drawn level. The bones are a standard adult male reference skeleton, moved to match your numbers: your own bones differ in size and shape (for example, the female pelvis is shaped differently).", ur: "Saade rang ki haddiyan ya aam range mein thin ya naapi nahi gayin. Jo jhukao tool ki ghalti ki hadd se chhota ho woh barabar dikhaya jata hai. Haddiyan aam baalig mard ka reference skeleton hain, jo aap ke numbers ke mutabiq hilayi gayi hain: aap ki apni haddiyon ka size aur shakal mukhtalif hai (masalan aurat ka pelvis alag shakal ka hota hai)." })}</p>

        </div>

        <ul className="sc-regions">
          {REGIONS.map((r) => {
            const s = severities[r];
            return (
              <li key={r} className="sc-region" data-sev={s === null ? "na" : s}>
                <div className="ps-result-head"><strong>{t(REGION_TEXT[r].label)}</strong><span className="ps-chip">{s === null ? t({ en: "Not measured", ur: "Naapa nahi gaya" }) : t(SEVERITY_TEXT.stops[s])}</span></div>
                <div className="sc-stops" role="img" aria-label={s === null ? t(SEVERITY_TEXT.unknown) : t(SEVERITY_TEXT.stops[s])}>
                  {[0, 1, 2].map((k) => <span key={k} data-on={s === k} data-k={k} />)}
                </div>
                <p className="ps-note">{s === null ? t(SEVERITY_TEXT.unknown) : t(REGION_TEXT[r].says)}</p>
              </li>
            );
          })}
        </ul>
      </div>

      {Object.keys(photos).length > 0 && (
        <div className="sc-photos" data-print-hide>
          <div className="ps-row">
            <button type="button" className="ps-btn ps-ghost" onClick={() => setShowPhotos((v) => !v)} aria-pressed={showPhotos}>{showPhotos ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {t({ en: showPhotos ? "Hide my pictures" : "Show my pictures", ur: showPhotos ? "Meri tasveerein chhupayein" : "Meri tasveerein dikhayein" })}</button>
          </div>
          {showPhotos && (
            <ul className="sc-pics">
              {(["front", "side", "back", "bend"] as ScanView[]).filter((v) => photos[v]).map((v) => (
                <li key={v}><img src={photos[v]} alt={t({ en: `Your ${VIEW_TEXT[v].name.en.toLowerCase()} picture with the lines used for the numbers`, ur: `Aap ki ${VIEW_TEXT[v].name.ur} tasveer un lakeeron ke saath jin se numbers liye gaye` })} /><span>{t(VIEW_TEXT[v].name)}</span></li>
              ))}
            </ul>
          )}
          <p className="ps-note">{t({ en: "Pictures are shown only on this screen. They are not saved or sent anywhere. Only if you download the PDF and choose to include them are they put into that file, on your device.", ur: "Tasveerein sirf is screen par dikhayi jati hain. Woh save ya kahin bheji nahi jatin. Sirf agar aap PDF download karein aur unhein shamil karna chunein to woh us file mein, aap ke device par, daali jati hain." })}</p>
        </div>
      )}

      {metricIds.length > 0 && <h3>{t({ en: "Your numbers", ur: "Aap ke numbers" })}</h3>}
      <ul className="ps-results">
        {metricIds.map((id) => {
          const c = summary[id]!;
          const b = band(id, c.value, c.plusMinus);
          const unit = metricDef(id).unit === "deg" ? "°" : "%";
          return (
            <li key={id} className="ps-result" data-band={b}>
              <div className="ps-result-head"><strong>{t(METRIC_TEXT[id].label)}</strong><span className="ps-chip">{t(BAND_TEXT[b].label)}</span></div>
              <p className="ps-value">{c.value}{unit} <span>± {c.plusMinus}{unit}</span></p>
              <p>{t(BAND_TEXT[b].line)}</p>
              {(() => { const d = directionOf(id, c.value, c.plusMinus); return d ? <p className="sc-dir">{t(d)}</p> : null; })()}
              {c.steady === false && <p className="ps-note" role="note">{t({ en: "The person moved during this capture, so this number is less certain. A repeat scan, standing still, is better.", ur: "Is capture ke dauran shakhs hila, is liye yeh number kam yaqeeni hai. Saakin khare ho kar dobara scan behtar hai." })}</p>}
              {c.sources.length > 1 && <p className="ps-note">{t({ en: "Averaged from the front and back views.", ur: "Saamne aur peeche ke views ka average." })}</p>}
              {c.disagree && <p className="ps-note" role="note">{t({ en: "The front and back views point in opposite directions, so treat this one as unclear and try again.", ur: "Saamne aur peeche ke views ulti taraf ishara karte hain, isliye ise ghair wazeh samjhein aur dobara koshish karein." })}</p>}
              <details><summary>{t({ en: "What this measures", ur: "Yeh kya naapta hai" })}</summary><p>{t(METRIC_TEXT[id].what)}</p></details>
            </li>
          );
        })}
      </ul>

      {bend && bend.ok && (
        <>
          <h3>{t(VIEW_TEXT.bend.name)}</h3>
          <ul className="ps-results">
            {bend.results.map((r) => {
              const id = r.id as BendMetricId;
              const unit = BEND_METRICS[id].unit === "deg" ? "°" : "%";
              return (
                <li key={id} className="ps-result" data-band="typical">
                  <div className="ps-result-head"><strong>{t(BEND_TEXT[id].label)}</strong></div>
                  <p className="ps-value">{r.value}{unit} <span>± {r.plusMinus}{unit}</span></p>
                  <details><summary>{t({ en: "What this measures", ur: "Yeh kya naapta hai" })}</summary><p>{t(BEND_TEXT[id].what)}</p></details>
                </li>
              );
            })}
          </ul>
          {bendNotes(bend).map((n) => <p key={n} className="ps-note">{t(BEND_NOTE_TEXT[n])}</p>)}
          <p className="ps-note">{t({ en: "The bend is described, not graded. It does not look for a rib hump and does not check for scoliosis.", ur: "Jhukne ko bayan kiya gaya hai, grade nahi. Yeh pasli ka ubhaar nahi dhoondta aur scoliosis ki jaanch nahi karta." })}</p>
        </>
      )}

      {factors.length > 0 && (
        <>
          <h3>{t({ en: "Everyday things that can load these areas", ur: "Roz ki cheezein jo in hissoon par bojh daal sakti hain" })}</h3>
          <ul className="sc-factors">
            {factors.map((f) => (
              <li key={f}>
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[f]} /></svg>
                <div><strong>{t(FACTORS[f].label)}</strong><span>{t(FACTORS[f].note)}</span></div>
              </li>
            ))}
          </ul>
          <p className="ps-note">{t({ en: "These are common habits, not a cause and not a diagnosis. Small changes, like moving more often, often help.", ur: "Yeh aam aadatein hain, wajah nahi aur tashkhees nahi. Chhoti tabdeeliyan, jaise zyada harkat karna, aksar madad karti hain." })}</p>
        </>
      )}

      <h3>{t({ en: "Compare with last time", ur: "Pichhli baar se muqabla" })}</h3>
      <div className="sc-remember" data-print-hide>
        <label>{t({ en: "First name (optional, so a shared phone does not mix up people)", ur: "Pehla naam (marzi, taake shared phone par logon ke scans mix na hon)" })}
          <input type="text" autoComplete="off" maxLength={40} value={who} onChange={(e) => setWho(e.target.value)} />
        </label>
        <label className="sc-pdf-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>{t({ en: "Remember these numbers on this device so the next scan can be compared", ur: "Yeh numbers is device par yaad rakhein taake agla scan muqabla kar sake" })}<small>{t({ en: "Only numbers are kept, never a picture. They stay in this browser on this phone. Clearing the browser's data or using another phone or browser removes them.", ur: "Sirf numbers rakhe jate hain, tasveer kabhi nahi. Woh is phone ke isi browser mein rehte hain. Browser ka data saaf karne ya doosra phone ya browser use karne se woh nahi milte." })}</small></span></label>
      </div>
      {last && changes.length > 0 ? (
        <>
          <p className="ps-note">{t({ en: `Compared with the scan saved on ${new Date(last.at).toLocaleDateString()}. A change smaller than the margin of error of both scans is not called a change. If the clothes, room or camera distance were different, differences can be larger than shown here.`, ur: `${new Date(last.at).toLocaleDateString()} ke save shuda scan se muqabla. Jo tabdeeli dono scans ki ghalti ki hadd se chhoti ho use tabdeeli nahi kaha jata. Agar kapde, kamra ya camera ki doori alag thi to farq yahan dikhaye se zyada ho sakta hai.` })}</p>
          <ul className="sc-changes">{changes.map(({ id, before, after, c, unsure: u }) => (
            <li key={id} data-c={c ?? "na"}>
              <span>{t(METRIC_TEXT[id].label)}</span>
              <span className="sc-vals">{num(before!.value, id)} → {num(after!.value, id)}</span>
              <strong>{c ? t(COMPARE_TEXT[c]) : u ? t({ en: "Not compared: one of the scans is unsure", ur: "Muqabla nahi: ek scan kam yaqeeni hai" }) : ""}</strong>
            </li>))}</ul>
        </>
      ) : <p className="ps-note">{t({ en: "No earlier scan is saved on this device for this name. This scan has been remembered, so next time it will be compared.", ur: "Is device par is naam ka koi purana scan save nahi. Yeh scan yaad rakha gaya hai, agli baar is se muqabla hoga." })}</p>}
      {(earlier?.length ?? 0) > 0 && (
        <div className="ps-row" data-print-hide>
          <button type="button" className="ps-btn ps-ghost" onClick={clear}><Trash2 aria-hidden="true" /> {t({ en: "Delete saved scans", ur: "Save shuda scans mita dein" })}</button>
        </div>
      )}

      <section className="sc-pdf" aria-labelledby="sc-pdf-h">
        <h3 id="sc-pdf-h"><FileText aria-hidden="true" /> {t(PDF_TEXT.panelTitle)}</h3>
        <p className="ps-note">{t(PDF_TEXT.panelLead)}</p>
        <div className="sc-pdf-fields" data-print-hide>
          <label>{t(PDF_TEXT.nameLabel)}<input id="sc-pdf-name" type="text" inputMode="text" autoComplete="off" maxLength={60} value={pdfName} placeholder={t(PDF_TEXT.namePlace)} onChange={(e) => setPdfName(e.target.value)} /></label>
          <label>{t(PDF_TEXT.languageLabel)}
            <select id="sc-pdf-lang" value={pdfLang} onChange={(e) => setPdfLang(e.target.value === "ur" ? "ur" : "en")}>
              <option value="en">English</option>
              <option value="ur">Roman Urdu</option>
            </select>
          </label>
          {Object.keys(photos).length > 0 && (
            <label className="sc-pdf-check"><input id="sc-pdf-photos" type="checkbox" checked={pdfPhotos} onChange={(e) => setPdfPhotos(e.target.checked)} /> <span>{t(PDF_TEXT.includePhotos)}<small>{t(PDF_TEXT.includeHint)}</small></span></label>
          )}
        </div>
        <div className="ps-row" data-print-hide>
          <button type="button" className="ps-btn ps-ghost" onClick={addToLab}><FileText aria-hidden="true" /> {labSaved === "ok" ? t({ en: "Added to Body Lab", ur: "Body Lab mein shamil" }) : t({ en: "Add to Body Lab report", ur: "Body Lab report mein shamil karein" })}</button>
          {labSaved === "ok" && <Link className="ps-btn ps-ghost" href="/body-lab">{t({ en: "Open Body Lab", ur: "Body Lab kholein" })}</Link>}
          <button type="button" className="ps-btn" onClick={onDownload} disabled={pdfState === "making"}><Download aria-hidden="true" /> {t(pdfState === "making" ? PDF_TEXT.making : PDF_TEXT.download)}</button>
          {canShare && <button type="button" className="ps-btn ps-ghost" onClick={onShare} disabled={pdfState === "making"}><Share2 aria-hidden="true" /> {t(PDF_TEXT.share)}</button>}
        </div>
        <p className="ps-note" role="status">{pdfState === "done" ? t(PDF_TEXT.done) + (missing ? " " + t(PDF_TEXT.partial) : "") : pdfState === "failed" ? t(PDF_TEXT.failed) : ""}</p>
      </section>

      <div className="ps-safe"><AlertTriangle aria-hidden="true" /> <span>{t(REPORT_SAFE)}</span></div>
      <h3>{t({ en: "What next", ur: "Ab aage" })}</h3>
      <ul className="ps-next">{NEXT_STEPS.map((n) => (<li key={n.href}>{t(n.text)} <Link href={n.href}>{t(n.label)}</Link></li>))}</ul>
      <div className="ps-row" data-print-hide>
        <button type="button" className="ps-btn" onClick={onAgain}><RotateCcw aria-hidden="true" /> {t({ en: "Scan again", ur: "Dobara scan karein" })}</button>
        <button type="button" className="ps-btn ps-ghost" onClick={() => window.print()}><Printer aria-hidden="true" /> {t({ en: "Print", ur: "Print" })}</button>
      </div>
    </section>
  );
}
