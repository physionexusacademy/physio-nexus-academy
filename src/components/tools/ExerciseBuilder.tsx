"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLang } from "@/lib/lang";
import { loadRegion } from "@/lib/rehabverse/library";
import { REGION_PLAIN } from "@/lib/rehabverse/area-map";
import { REGIONS, type ExerciseDef, type Region } from "@/lib/rehabverse/types";
import "./tools.css";

type Line = { id: string; sets: number; reps: number; hold: number; freq: string; note: string };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo));

export function ExerciseBuilder() {
  const [lang] = useLang();
  const [outLang, setOutLang] = useState<"en" | "ru">("en");
  useEffect(() => setOutLang(lang === "ur" ? "ru" : "en"), [lang]);
  const ur = lang === "ur";
  const t = (en: string, u: string) => (ur ? u : en);

  const [region, setRegion] = useState<Region>("knee");
  const [list, setList] = useState<ExerciseDef[] | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [known, setKnown] = useState<Record<string, ExerciseDef>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [patient, setPatient] = useState("");
  const [clinician, setClinician] = useState("");
  const [general, setGeneral] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    setList(null);
    setErr(false);
    loadRegion(region)
      .then((d) => {
        if (!live) return;
        setList(d);
        setKnown((k) => ({ ...k, ...Object.fromEntries(d.map((e) => [e.id, e])) }));
      })
      .catch(() => live && setErr(true));
    return () => {
      live = false;
    };
  }, [region]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list ?? []).filter((e) => !s || e.name.en.toLowerCase().includes(s) || e.targets.toLowerCase().includes(s) || e.category.includes(s));
  }, [list, q]);

  const date = useMemo(() => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), []);
  const nm = (e: ExerciseDef) => e.name[outLang] || e.name.en;

  function add(e: ExerciseDef) {
    setLines((ls) => (ls.some((l) => l.id === e.id) ? ls : [...ls, { id: e.id, sets: e.dosage.sets ?? 3, reps: e.dosage.reps ?? 0, hold: e.dosage.holdSeconds ?? 0, freq: e.dosage.frequency ?? "Once a day", note: "" }]));
  }
  const upd = (id: string, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const move = (i: number, d: number) =>
    setLines((ls) => {
      const j = i + d;
      if (j < 0 || j >= ls.length) return ls;
      const a = ls.slice();
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });

  const dose = (l: Line, e: ExerciseDef) => {
    const side = e.dosage.side === "each" ? (outLang === "ru" ? " har taraf" : " each side") : "";
    const parts = [`${l.sets} ${outLang === "ru" ? "set" : "sets"}`];
    if (l.reps) parts.push(`${l.reps} ${outLang === "ru" ? "dafa" : "reps"}${side}`);
    if (l.hold) parts.push(`${outLang === "ru" ? "hold" : "hold"} ${l.hold}s`);
    return `${parts.join(" × ")} · ${l.freq}`;
  };

  const text = useMemo(() => {
    const head = [`${outLang === "ru" ? "Ghar ka exercise programme" : "Home exercise programme"}${patient ? ` — ${patient}` : ""}`, date, ""];
    const body = lines.flatMap((l, i) => {
      const e = known[l.id];
      if (!e) return [];
      return [`${i + 1}. ${nm(e)}`, `   ${dose(l, e)}`, ...(l.note ? [`   ${l.note}`] : [])];
    });
    const tail = ["", outLang === "ru" ? "Agar tez dard, sunn hona, chakkar ya seene mein dard ho to ruk jayen aur apne physiotherapist se raabta karein." : "Stop and contact your physiotherapist if you get sharp pain, numbness, dizziness or chest pain.", ...(clinician ? [`${clinician} · Physio Nexus Academy`] : ["Physio Nexus Academy"])];
    return [...head, ...body, ...(general ? ["", general] : []), ...tail].join("\n");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, known, patient, clinician, general, outLang, date]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <main className="tl">
      <h1>{t("Exercise programme builder", "Exercise programme builder")}</h1>
      <p className="tl-lead">{t("Pick exercises, set the dose, then print a clear home programme or send it on WhatsApp, in English or Roman Urdu. For physiotherapists: you choose and check every exercise for your patient.", "Exercises chunein, dose set karein, phir saaf ghar ka programme print karein ya WhatsApp par bhejein, English ya Roman Urdu mein. Physiotherapists ke liye: har exercise aap apne mareez ke liye khud chunte aur check karte hain.")}</p>

      <div className="tl-card">
        <div className="tl-row">
          {REGIONS.map((r) => (
            <button key={r} type="button" className="tl-chip" aria-pressed={region === r} onClick={() => setRegion(r)}>{REGION_PLAIN[r]}</button>
          ))}
        </div>
        <div style={{ marginTop: 12 }}>
          <label className="tl-l" htmlFor="eb-q">{t("Search this region", "Is hisse mein dhoondein")}</label>
          <input id="eb-q" className="tl-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("e.g. squat, bridge, stretch", "masalan squat, bridge, stretch")} />
        </div>
        {err && <p className="tl-warn" style={{ marginTop: 12 }}>{t("Could not load exercises. If the site is members-only, please sign in.", "Exercises load nahi hue. Agar site members-only hai to sign in karein.")}</p>}
        {!list && !err && <p className="tl-muted">{t("Loading…", "Load ho raha hai…")}</p>}
        <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
          {shown.map((e) => {
            const on = lines.some((l) => l.id === e.id);
            return (
              <li key={e.id} className="tl-row" style={{ justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid rgba(255,255,255,.08)", flexWrap: "nowrap" }}>
                <span><b>{e.name.en}</b><br /><span className="tl-muted">{e.level} · {e.category} · {e.targets.slice(0, 60)}</span></span>
                <button type="button" className={on ? "tl-btn alt" : "tl-btn"} onClick={() => (on ? setLines((ls) => ls.filter((l) => l.id !== e.id)) : add(e))}>{on ? t("Remove", "Hataein") : t("Add", "Shamil")}</button>
              </li>
            );
          })}
        </ul>
      </div>

      <h2>{t("Your programme", "Aap ka programme")} ({lines.length})</h2>
      {lines.length === 0 && <p className="tl-muted">{t("Add exercises from the list above.", "Upar ki list se exercises shamil karein.")}</p>}
      {lines.map((l, i) => {
        const e = known[l.id];
        if (!e) return null;
        return (
          <div key={l.id} className="tl-card">
            <div className="tl-row" style={{ justifyContent: "space-between" }}>
              <b>{i + 1}. {e.name.en}</b>
              <span className="tl-row">
                <button type="button" className="tl-chip" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" className="tl-chip" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === lines.length - 1}>↓</button>
                <button type="button" className="tl-chip" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))}>✕</button>
              </span>
            </div>
            <div className="tl-grid" style={{ marginTop: 10, gridTemplateColumns: "repeat(auto-fit,minmax(90px,1fr))" }}>
              <div><label className="tl-l" htmlFor={`s-${l.id}`}>Sets</label><input id={`s-${l.id}`} className="tl-in" type="number" min={1} max={10} value={l.sets} onChange={(ev) => upd(l.id, { sets: clamp(+ev.target.value, 1, 10) })} /></div>
              <div><label className="tl-l" htmlFor={`r-${l.id}`}>Reps</label><input id={`r-${l.id}`} className="tl-in" type="number" min={0} max={50} value={l.reps} onChange={(ev) => upd(l.id, { reps: clamp(+ev.target.value, 0, 50) })} /></div>
              <div><label className="tl-l" htmlFor={`h-${l.id}`}>Hold (s)</label><input id={`h-${l.id}`} className="tl-in" type="number" min={0} max={120} value={l.hold} onChange={(ev) => upd(l.id, { hold: clamp(+ev.target.value, 0, 120) })} /></div>
              <div style={{ gridColumn: "span 2" }}><label className="tl-l" htmlFor={`f-${l.id}`}>{t("Frequency", "Kitni dafa")}</label><input id={`f-${l.id}`} className="tl-in" value={l.freq} onChange={(ev) => upd(l.id, { freq: ev.target.value.slice(0, 60) })} /></div>
            </div>
            <label className="tl-l" htmlFor={`n-${l.id}`} style={{ marginTop: 8 }}>{t("Note for this patient (optional)", "Is mareez ke liye note (optional)")}</label>
            <input id={`n-${l.id}`} className="tl-in" value={l.note} onChange={(ev) => upd(l.id, { note: ev.target.value.slice(0, 160) })} />
            {e.contraindications.length > 0 && <p className="tl-warn" style={{ marginTop: 10 }}><b>{t("Check before prescribing:", "Dene se pehle check karein:")}</b> {e.contraindications.join("; ")}.</p>}
          </div>
        );
      })}

      {lines.length > 0 && (
        <>
          <div className="tl-card">
            <div className="tl-grid">
              <div><label className="tl-l" htmlFor="eb-p">{t("Patient name", "Mareez ka naam")}</label><input id="eb-p" className="tl-in" value={patient} onChange={(e) => setPatient(e.target.value.slice(0, 60))} /></div>
              <div><label className="tl-l" htmlFor="eb-c">{t("Physiotherapist", "Physiotherapist")}</label><input id="eb-c" className="tl-in" value={clinician} onChange={(e) => setClinician(e.target.value.slice(0, 60))} /></div>
            </div>
            <label className="tl-l" htmlFor="eb-g" style={{ marginTop: 8 }}>{t("General advice (optional)", "Aam hidayat (optional)")}</label>
            <textarea id="eb-g" className="tl-in" rows={2} value={general} onChange={(e) => setGeneral(e.target.value.slice(0, 300))} />
            <div className="tl-row" style={{ marginTop: 12 }}>
              <button type="button" className="tl-chip" aria-pressed={outLang === "en"} onClick={() => setOutLang("en")}>English</button>
              <button type="button" className="tl-chip" aria-pressed={outLang === "ru"} onClick={() => setOutLang("ru")}>Roman Urdu</button>
            </div>
            <div className="tl-row" style={{ marginTop: 12 }}>
              <button type="button" className="tl-btn" onClick={() => window.print()}>{t("Print / save PDF", "Print / PDF")}</button>
              <a className="tl-btn alt" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <button type="button" className="tl-btn alt" onClick={copy}>{copied ? t("Copied", "Copy ho gaya") : t("Copy text", "Text copy")}</button>
            </div>
          </div>

          <div className="tl-print" aria-hidden="true">
            <h1>{outLang === "ru" ? "Ghar ka exercise programme" : "Home exercise programme"}</h1>
            <p>{patient && <b>{patient} · </b>}{date}{clinician && ` · ${clinician}`}</p>
            {general && <p>{general}</p>}
            {lines.map((l, i) => {
              const e = known[l.id];
              if (!e) return null;
              const steps = e.steps.map((s) => s[outLang] || s.en);
              const safety = e.safety.map((s) => s[outLang] || s.en);
              return (
                <div key={l.id} className="ex">
                  <h2 style={{ margin: "0 0 2px" }}>{i + 1}. {nm(e)}</h2>
                  <p style={{ margin: "0 0 4px" }}><b>{dose(l, e)}</b></p>
                  {l.note && <p style={{ margin: "0 0 4px" }}><i>{l.note}</i></p>}
                  <p style={{ margin: "0 0 4px" }}>{e.setup[outLang] || e.setup.en}</p>
                  <ol style={{ margin: "0 0 4px", paddingLeft: 18 }}>{steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
                  {safety.length > 0 && <p style={{ margin: 0 }}>⚠ {safety.join(" ")}</p>}
                </div>
              );
            })}
            <p style={{ marginTop: 12 }}>{outLang === "ru" ? "Agar tez dard, sunn hona, chakkar ya seene mein dard ho to ruk jayen aur apne physiotherapist se raabta karein." : "Stop and contact your physiotherapist if you get sharp pain, numbness, dizziness or chest pain."}</p>
            <p>Physio Nexus Academy · physionexusacademy.com</p>
          </div>
        </>
      )}
      <p className="tl-muted" style={{ marginTop: 20 }}>{t("Want to see each movement in 3D? Open the", "Har harkat 3D mein dekhni hai? Kholen")} <Link className="tl-link" href="/rehabverse/library">RehabVerse {t("exercise library", "exercise library")}</Link>.</p>
    </main>
  );
}
