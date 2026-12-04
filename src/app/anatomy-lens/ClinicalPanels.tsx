"use client";

import { Download, X } from "lucide-react";
import { Ur } from "@/components/Ur";
import { CONF_TEXT, errorCm, errorStats, type ConfLevel, type Near, type ValRow } from "@/components/anatomy-lens/clinical";

export type Pain = { x: number; y: number; R: number; cm: number; under: Near[]; near: Near[] };
const TYPE: Record<string, { en: string; ur: string }> = {
  bone: { en: "Bone", ur: "Haddi" }, muscle: { en: "Muscle", ur: "Muscle" }, ligament: { en: "Ligament", ur: "Ligament" }, tendon: { en: "Tendon", ur: "Tendon" },
  joint: { en: "Disc", ur: "Disc" }, nerve: { en: "Nerve (approx.)", ur: "Nerve (andaza)" }, vessel: { en: "Artery (approx.)", ur: "Nas (andaza)" },
};

/** How sure the camera is of the fit, in words, so nobody leans on a weak one. */
export function ConfBadge({ level, ur }: { level: ConfLevel; ur: boolean }) {
  return <p className="al-conf" data-level={level} role="status"><b><Ur en="Fit confidence:" ur="Fit ka yaqeen:" /></b> {ur ? CONF_TEXT[level].ur : CONF_TEXT[level].en}</p>;
}

/** The structures under a marked spot and within its zone (a standard model: where they usually lie, not a finding about this person). */
export function PainPanel({ pain, ur, onPick, onClose }: { pain: Pain; ur: boolean; onPick: (n: Near) => void; onClose: () => void }) {
  const chip = (n: Near) => (
    <li key={n.k}><button type="button" className="al-near" onClick={() => onPick(n)}><b>{n.l}</b><span>{ur ? (TYPE[n.t]?.ur ?? n.t) : (TYPE[n.t]?.en ?? n.t)}</span></button></li>
  );
  return (
    <section className="al-card al-pain-card" aria-labelledby="al-pain-h" data-pna-anatomy-pain>
      <div className="al-row al-row-tight"><h2 id="al-pain-h"><Ur en="Structures near the marked spot" ur="Nishan ke qareeb ke structures" /> <small>(±{pain.cm} cm)</small></h2>
        <button type="button" className="al-btn al-ghost" onClick={onClose}><X aria-hidden="true" /> <Ur en="Clear" ur="Hatayein" /></button></div>
      {pain.under.length ? <><h3><Ur en="Under the spot (nearest the camera first)" ur="Nishan ke neeche (camera ke qareeb wale pehle)" /></h3><ul className="al-nears">{pain.under.map(chip)}</ul></> : null}
      {pain.near.length ? <><h3><Ur en="Within the zone (nearest first)" ur="Zone ke andar (qareeb wale pehle)" /></h3><ul className="al-nears">{pain.near.map(chip)}</ul></> : null}
      {!pain.under.length && !pain.near.length ? <p className="al-note"><Ur en="No structure of the standard model lies at this spot (it is outside the part that is drawn)." ur="Is jagah standard model ka koi structure nahi (ye draw kiye gaye hisse se bahar hai)." /></p> : null}
      <p className="al-warn"><Ur en="These are the structures that lie near this spot in a standard model, within the error of the fit. They are candidates to consider, not a finding and not a cause of the pain: pain can come from several of them, from deeper structures, or be referred from elsewhere (for example the neck or the chest). Use palpation, history and tests; follow your red-flag screening." ur="Ye wo structures hain jo standard model mein is jagah ke qareeb hote hain, fit ki ghalti ki hadd ke andar. Ye sochne ke liye umeedwar hain, koi nateeja nahi aur dard ki wajah nahi: dard inmein se kai se, gehre structures se, ya kahin aur se (jaise gardan ya seena) referred ho sakta hai. Palpation, history aur tests istemal karein; red-flag screening par amal karein." /></p>
    </section>
  );
}

export type ValState = { participant: string; cmPerPx: number; scaleSource: "ruler" | "model" | ""; landmark: string; rows: ValRow[]; scaleTaps: { x: number; y: number }[]; waitingCm: boolean; scaling: boolean };

/** The accuracy check for a study: the researcher taps where a landmark really is; the page records the error against where the anatomy puts it, with the numbers a study needs. */
export function ValPanel({ v, ur, landmarks, onChange, onClose, onCsv, onStartScale, onCm, onUndo }: { v: ValState; ur: boolean; landmarks: string[]; onChange: (v: ValState) => void; onClose: () => void; onCsv: () => void; onStartScale: () => void; onCm: (cm: number) => void; onUndo: () => void }) {
  const stats = errorStats(v.rows);
  return (
    <section className="al-card" aria-labelledby="al-val-h" data-pna-anatomy-val>
      <div className="al-row al-row-tight"><h2 id="al-val-h"><Ur en="Accuracy check (for studies)" ur="Accuracy check (study ke liye)" /></h2>
        <button type="button" className="al-btn al-ghost" onClick={onClose}><X aria-hidden="true" /> <Ur en="Close" ur="Band" /></button></div>
      <p className="al-note"><Ur en="1. Type a participant code (no names). 2. Set the scale: tap two ends of a known length (a ruler, two stickers) and enter it in cm. 3. Choose a landmark: a blue dot shows where the anatomy puts it. Tap where it really is on the photo (a skin marker on the bony landmark). The error is recorded. Nothing leaves this phone: download the CSV." ur="1. Participant ka code likhein (naam nahi). 2. Scale tay karein: kisi jaani hui lambai (scale, do sticker) ke do sire tap karein aur cm mein likhein. 3. Landmark chunein: neela nuqta batata hai anatomy usay kahan rakhti hai. Photo par jahan wo asal mein hai (haddi ke ubhaar par skin marker) wahan tap karein. Ghalti record ho jaati hai. Kuch phone se bahar nahi jata: CSV download karein." /></p>
      <div className="al-row al-row-tight">
        <label className="al-field"><span><Ur en="Participant code" ur="Participant code" /></span><input value={v.participant} maxLength={24} onChange={(e) => onChange({ ...v, participant: e.target.value.replace(/[^A-Za-z0-9_-]/g, "") })} /></label>
        <button type="button" className="al-btn al-ghost" onClick={onStartScale}><Ur en="Set the scale (2 taps)" ur="Scale tay karein (2 tap)" /></button>
        <label className="al-field"><span><Ur en="Landmark" ur="Landmark" /></span><select value={v.landmark} onChange={(e) => onChange({ ...v, landmark: e.target.value })}>{landmarks.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
      </div>
      {v.waitingCm ? <form className="al-row al-row-tight" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onCm(Number(f.get("cm"))); }}>
        <label className="al-field"><span><Ur en="Length between the two taps (cm)" ur="Do tap ke beech ki lambai (cm)" /></span><input name="cm" inputMode="decimal" required /></label>
        <button type="submit" className="al-btn"><Ur en="Use this scale" ur="Ye scale istemal karein" /></button></form> : null}
      <p className="al-note">{v.scaleSource === "ruler" ? <Ur en={`Scale: ${v.cmPerPx.toFixed(4)} cm per pixel (measured).`} ur={`Scale: ${v.cmPerPx.toFixed(4)} cm per pixel (naapa hua).`} /> : v.scaleSource === "model" ? <Ur en={`Scale: ${v.cmPerPx.toFixed(4)} cm per pixel (an ESTIMATE from the standard model: set a real scale for a study).`} ur={`Scale: ${v.cmPerPx.toFixed(4)} cm per pixel (standard model se ANDAZA: study ke liye asli scale tay karein).`} /> : <Ur en="No scale yet: errors are recorded in pixels only until you set one." ur="Abhi scale nahi: jab tak tay na ho ghaltiyan sirf pixels mein record hongi." />}</p>
      {v.rows.length ? (
        <>
          <table className="al-table"><thead><tr><th>#</th><th><Ur en="Landmark" ur="Landmark" /></th><th><Ur en="Error (px)" ur="Ghalti (px)" /></th><th><Ur en="Error (cm)" ur="Ghalti (cm)" /></th></tr></thead>
            <tbody>{v.rows.map((r, i) => <tr key={i}><td>{i + 1}</td><td>{r.landmark}</td><td>{Math.hypot(r.predX - r.trueX, r.predY - r.trueY).toFixed(1)}</td><td>{r.cmPerPx ? errorCm(r).toFixed(2) : "–"}</td></tr>)}</tbody></table>
          {stats ? <p className="al-note"><Ur en={`n=${stats.n}, mean ${stats.meanCm.toFixed(2)} cm, median ${stats.medianCm.toFixed(2)}, SD ${stats.sdCm.toFixed(2)}, 95th percentile ${stats.p95Cm.toFixed(2)}, max ${stats.maxCm.toFixed(2)} cm`} ur={`n=${stats.n}, ausat ${stats.meanCm.toFixed(2)} cm, median ${stats.medianCm.toFixed(2)}, SD ${stats.sdCm.toFixed(2)}, 95wan percentile ${stats.p95Cm.toFixed(2)}, zyada se zyada ${stats.maxCm.toFixed(2)} cm`} /></p> : null}
          <div className="al-row al-row-tight">
            <button type="button" className="al-btn" onClick={onCsv}><Download aria-hidden="true" /> <Ur en="Download CSV" ur="CSV download karein" /></button>
            <button type="button" className="al-btn al-ghost" onClick={onUndo}><Ur en="Undo the last" ur="Aakhri hatayein" /></button>
          </div>
        </>
      ) : null}
    </section>
  );
}
