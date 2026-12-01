"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ChevronRight, Image as ImageIcon, MapPin, X, ZoomIn } from "lucide-react";
import { Ur } from "@/components/Ur";
import { useLang } from "@/lib/lang";
import { REGIONS, REGION_BY_ID } from "@/lib/anatomy-lens/regions";
import { PLATE_CREDITS } from "@/lib/anatomy-lens/credits";
import { CONDITION_TITLES } from "@/lib/anatomy-lens/condition-titles";
import { LAYERS, type Layer, type Plate } from "@/lib/anatomy-lens/types";
import "./anatomy-lens.css";

const LAYER_NAME: Record<Layer, { en: string; ur: string }> = {
  bones: { en: "Bones", ur: "Haddiyan" },
  ligaments: { en: "Ligaments & tendons", ur: "Ligaments aur tendons" },
  muscles: { en: "Muscles", ur: "Muscles" },
  nerves: { en: "Nerves & vessels", ur: "Nerves aur nasen" },
};

/** A simple front-view body to tap. The spots sit on each region (both sides lead to the same region). */
function BodyMap({ selected, onPick }: { selected: string | null; onPick: (id: string) => void }) {
  const [lang] = useLang();
  return (
    <div className="al-map" role="group" aria-label={lang === "ur" ? "Jism ka nakshaa: hissa chunein" : "Body map: choose a part"}>
      <svg viewBox="0 0 300 420" aria-hidden="true" focusable="false">
        <g transform="translate(50 0)" fill="none" stroke="#c9dde4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="100" cy="36" r="22" fill="#e6f1f5" stroke="none" />
          <path d="M100 58v14" strokeWidth="14" />
          <path d="M62 84c10-8 26-10 38-10s28 2 38 10l-6 70c-2 20-6 52-4 74h-56c2-22-2-54-4-74z" fill="#e6f1f5" stroke="none" />
          <path d="M62 92 40 152 28 208M138 92l22 60 12 56" strokeWidth="19" />
          <path d="M82 228v76l-2 82M118 228v76l2 82" strokeWidth="27" />
          <path d="M70 396h24M106 396h24" strokeWidth="14" />
        </g>
      </svg>
      {REGIONS.flatMap((r) =>
        r.spots.map((s, i) => {
          const name = lang === "ur" ? r.name.ur : r.name.en;
          return (
            <button
              key={r.id + i}
              type="button"
              className="al-spot"
              data-on={selected === r.id}
              data-side={s.side ?? (i === 0 ? "left" : "right")}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              onClick={() => onPick(r.id)}
              aria-label={name}
              aria-pressed={selected === r.id}
            >
              <span className="al-spot-name" aria-hidden="true">{name.split(" ")[0]}</span>
            </button>
          );
        }),
      )}
    </div>
  );
}

function PlateCard({ plate, onZoom }: { plate: Plate; onZoom: (p: Plate) => void }) {
  const [lang] = useLang();
  const credit = PLATE_CREDITS[plate.n];
  return (
    <figure className="al-plate">
      <button type="button" className="al-plate-img" onClick={() => onZoom(plate)} aria-label={(lang === "ur" ? "Bara karke dekhein: " : "Enlarge: ") + (lang === "ur" ? plate.title.ur : plate.title.en)}>
        <img src={`/anatomy-lens/plate-${plate.n}.webp`} width={plate.w} height={plate.h} loading="lazy" decoding="async" alt={(lang === "ur" ? plate.title.ur : plate.title.en) + (credit ? " (" + credit.file + ")" : "")} />
        <span className="al-zoom"><ZoomIn aria-hidden="true" /> <Ur en="Enlarge" ur="Bara karein" /></span>
      </button>
      <figcaption>
        <b>{lang === "ur" ? plate.title.ur : plate.title.en}</b>
        {plate.labels.length ? (
          <>
            <span className="al-look"><Ur en="Look for:" ur="Dhoondein:" /></span>
            <ul className="al-labels">{plate.labels.map((l) => <li key={l}>{l}</li>)}</ul>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}

export default function AnatomyLens() {
  const [lang] = useLang();
  const [regionId, setRegionId] = useState<string | null>(null);
  const [layer, setLayer] = useState<Layer>("bones");
  const [photo, setPhoto] = useState<string | null>(null);
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState<Plate | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const region = regionId ? REGION_BY_ID[regionId] : null;

  // the photo lives only in this page's memory: it is never uploaded, and it is let go when replaced or when the page closes
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  const onFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    setPhoto(URL.createObjectURL(file));
    setPin(null);
  };
  const pickRegion = useCallback((id: string) => {
    setRegionId(id);
    setLayer("bones");
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }, []);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  return (
    <div className="al-shell">
      <section className="al-card" aria-labelledby="al-s1">
        <h2 id="al-s1"><span className="al-num">1</span> <Ur en="Add a photo (optional)" ur="Photo lagayein (zaroori nahi)" /></h2>
        <p className="al-note"><Ur en="Take or choose a photo of the part you want to look at. It stays on your phone and is never uploaded. The photo only helps you mark the spot: it cannot show what is under the skin." ur="Jis hisse ko dekhna hai us ki photo khinchein ya chunein. Wo aap ke phone par hi rehti hai, upload nahi hoti. Photo sirf jagah ka nishan lagane mein madad karti hai: wo khaal ke neeche ka kuch nahi dikha sakti." /></p>
        <div className="al-row">
          <label className="al-btn">
            <Camera aria-hidden="true" /> <Ur en="Take a photo" ur="Photo khinchein" />
            <input type="file" accept="image/*" capture="environment" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <label className="al-btn al-ghost">
            <ImageIcon aria-hidden="true" /> <Ur en="Choose a photo" ur="Photo chunein" />
            <input type="file" accept="image/*" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {photo ? <button type="button" className="al-btn al-ghost" onClick={() => { setPhoto(null); setPin(null); }}><X aria-hidden="true" /> <Ur en="Remove photo" ur="Photo hatayein" /></button> : null}
        </div>
        {photo ? (
          <div className="al-photo">
            <p className="al-note"><MapPin aria-hidden="true" className="al-inline" /> <Ur en="Tap the photo where it hurts, or where you want to look." ur="Photo par wahan tap karein jahan dard hai, ya jahan dekhna hai." /></p>
            <div
              className="al-photo-frame"
              role="img"
              aria-label={lang === "ur" ? "Aap ki photo. Nishan lagane ke liye tap karein." : "Your photo. Tap to place a marker."}
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setPin({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
              }}
            >
              <img src={photo} alt="" />
              {pin ? <span className="al-pin" style={{ left: `${pin.x}%`, top: `${pin.y}%` }} aria-hidden="true"><MapPin /></span> : null}
            </div>
          </div>
        ) : null}
      </section>

      <section className="al-card" aria-labelledby="al-s2">
        <h2 id="al-s2"><span className="al-num">2</span> <Ur en="Which part of the body?" ur="Jism ka kaunsa hissa?" /></h2>
        <p className="al-note"><Ur en="Tap the body, or choose from the list. The same part on the left and right side shows the same diagrams." ur="Jism par tap karein ya list se chunein. Left aur right ka ek hi hissa wohi diagrams dikhata hai." /></p>
        <div className="al-pick">
          <BodyMap selected={regionId} onPick={pickRegion} />
          <ul className="al-chips">
            {REGIONS.map((r) => (
              <li key={r.id}>
                <button type="button" className="al-chip" data-on={regionId === r.id} aria-pressed={regionId === r.id} onClick={() => pickRegion(r.id)}>
                  <b>{lang === "ur" ? r.name.ur : r.name.en}</b>
                  <span>{lang === "ur" ? r.blurb.ur : r.blurb.en}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div ref={resultRef} className="al-result-anchor">
        {region ? (
          <section className="al-card" aria-labelledby="al-s3" data-pna-anatomy-region={region.id}>
            <h2 id="al-s3"><span className="al-num">3</span> {lang === "ur" ? region.name.ur : region.name.en}</h2>
            <div className="al-tabs" role="tablist" aria-label={lang === "ur" ? "Layers" : "Layers"}>
              {LAYERS.map((l) => (
                <button key={l} type="button" role="tab" id={`al-tab-${l}`} aria-selected={layer === l} aria-controls="al-panel" className="al-tab" onClick={() => setLayer(l)}>
                  {lang === "ur" ? LAYER_NAME[l].ur : LAYER_NAME[l].en}
                </button>
              ))}
            </div>
            <div id="al-panel" role="tabpanel" aria-labelledby={`al-tab-${layer}`}>
              <p className="al-intro">{lang === "ur" ? region.layers[layer].intro.ur : region.layers[layer].intro.en}</p>
              <div className="al-plates">
                {region.layers[layer].plates.map((p) => <PlateCard key={p.n} plate={p} onZoom={setZoom} />)}
              </div>
            </div>

            {region.problems.length ? (
              <div className="al-problems">
                <h3><Ur en="Common problems that start here" ur="Is jagah ke aam masle" /></h3>
                <ul>
                  {region.problems.map((slug) => (
                    <li key={slug}><Link href={`/conditions/${slug}`}>{CONDITION_TITLES[slug] ?? slug} <ChevronRight aria-hidden="true" /></Link></li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      <p className="al-note"><Ur en="The names printed on the 1918 drawings are old in places. The names listed under each picture use today's names where they differ." ur="1918 ki drawings par chhape kuch naam purane hain. Har tasveer ke neeche likhe naam wahan aaj ke naam hain jahan farq hai." /></p>

      <p className="al-warn"><Ur en="These are standard teaching diagrams of the region. They are not a picture of your own body and they cannot tell what is hurting you. Only an examination can. If you have pain that does not settle, numbness, weakness, fever or a recent injury, see a physiotherapist or doctor." ur="Ye us hisse ke standard taleemi diagrams hain. Ye aap ke apne jism ki tasveer nahi aur ye nahi bata sakte ke aap ko kya taklif hai. Ye sirf muaina bata sakta hai. Agar dard na jaye, sunnpan, kamzori, bukhar ya taaza chot ho to physiotherapist ya doctor ko dikhayein." /></p>

      <details className="al-credits">
        <summary><Ur en="Picture credits" ur="Tasveeron ke hawale" /></summary>
        <p><Ur en="Drawings from Gray's Anatomy (20th edition, 1918), by Henry Gray with drawings mainly by Henry Vandyke Carter. They are in the public domain. Taken from Wikimedia Commons." ur="Gray's Anatomy (20th edition, 1918) ki drawings, Henry Gray aur zyadatar Henry Vandyke Carter ki. Ye public domain mein hain. Wikimedia Commons se li gayi hain." /></p>
        <ul>
          {Object.entries(PLATE_CREDITS).map(([n, c]) => (
            <li key={n}><a href={`https://commons.wikimedia.org/wiki/File:${c.file}`} target="_blank" rel="noopener noreferrer">{c.file}</a> — {c.licence}{c.artist ? `, ${c.artist}` : ""}</li>
          ))}
        </ul>
      </details>

      {zoom ? (
        <div className="al-zoomer" role="dialog" aria-modal="true" aria-label={lang === "ur" ? zoom.title.ur : zoom.title.en} onClick={() => setZoom(null)}>
          <button type="button" className="al-zoomer-x" aria-label={lang === "ur" ? "Band karein" : "Close"} onClick={() => setZoom(null)}><X aria-hidden="true" /></button>
          <div className="al-zoomer-scroll" onClick={(e) => e.stopPropagation()}>
            <img src={`/anatomy-lens/plate-${zoom.n}.webp`} alt={lang === "ur" ? zoom.title.ur : zoom.title.en} style={{ width: Math.min(zoom.w * 2, 1500) }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
