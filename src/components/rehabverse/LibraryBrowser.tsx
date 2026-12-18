"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Clock, Package, Search, X } from "lucide-react";
import { loadAllExercises } from "@/lib/rehabverse/library";
import { CATEGORY_LABEL, LEVELS, REGIONS, REGION_LABEL, type ExerciseDef, type Region } from "@/lib/rehabverse/types";
import { GOALS, POSITION_LABEL, goalsOf, minutesOf, needsKit, positionOf, isMckenzie, MCKENZIE_IDS, type Position } from "@/lib/rehabverse/library-meta";
import { ExerciseDetails } from "./ExerciseDetails";
import { useRvLang } from "./useLang";

const ExercisePlayer = dynamic(() => import("./ExercisePlayer"), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] w-full animate-pulse rounded-3xl bg-slate-200 sm:aspect-[16/10]" aria-hidden="true" />,
});

/** The public 3D exercise library: browse by region, watch the physio guide perform each exercise. */
export function LibraryBrowser({ initialId, initialRegion }: { initialId?: string; initialRegion?: Region }) {
  const [lang] = useRvLang("en");
  const [all, setAll] = useState<ExerciseDef[] | null>(null);
  const [region, setRegion] = useState<Region | "all">(initialRegion ?? "all");
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState<string | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [homeOnly, setHomeOnly] = useState(false);
  const [mck, setMck] = useState(false);
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    loadAllExercises().then(setAll);
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (all ?? [])
      .filter((e) => (region === "all" || e.regions.includes(region)))
      .filter((e) => !q || `${e.name.en} ${e.name.ru} ${e.summary.en} ${e.targets} ${(e.indications ?? []).join(" ")}`.toLowerCase().includes(q))
      .filter((e) => !goal || goalsOf(e).includes(goal))
      .filter((e) => !position || positionOf(e) === position)
      .filter((e) => !homeOnly || !needsKit(e))
      .filter((e) => !mck || isMckenzie(e))
      .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.name.en.localeCompare(b.name.en));
  }, [all, region, query, goal, position, homeOnly, mck]);

  const current = all?.find((e) => e.id === selected) ?? null;
  const t = (v: { en: string; ru: string }) => (lang === "ru" ? v.ru : v.en);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Body region">
          <button type="button" onClick={() => setRegion("all")} aria-pressed={region === "all"} className={"rv-pill " + (region === "all" ? "rv-pill-on" : "")}>{lang === "ru" ? "Sab" : "All"} <span className={all ? "" : "invisible"}>({all ? all.length : "00"})</span></button>
          {REGIONS.map((r) => (
            <button key={r} type="button" onClick={() => setRegion(r)} aria-pressed={region === r} className={"rv-pill " + (region === r ? "rv-pill-on" : "")}>
              {t(REGION_LABEL[r]).replace(/ \(.*\)/, "")}
            </button>
          ))}
        </div>
      </div>
      {/* What it is for, how it is done, what it needs: patients choose the way they think about their problem */}
      <div className="space-y-2">
        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible [&>*]:shrink-0" role="group" aria-label={lang === "ru" ? "Kis ke liye" : "What it is for"}>
          <span className="mr-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">{lang === "ru" ? "Kis ke liye" : "For"}</span>
          {GOALS.map((g) => (
            <button key={g.id} type="button" onClick={() => setGoal(goal === g.id ? null : g.id)} aria-pressed={goal === g.id} className={"rv-pill " + (goal === g.id ? "rv-pill-on" : "")}>{t(g.label)}</button>
          ))}
        </div>
        {goal === "pelvic" ? (
          <p className="rounded-xl bg-pink-50 px-3 py-2 text-[13px] leading-5 text-slate-700">
            {lang === "ru" ? "Pelvic floor exercises ka squeeze camera ya 3D model se nazar nahi aata: 3D saans aur posture dikhata hai. Aap ke physiotherapist ki hidayat zaroori hai. Bleeding, peshab mein jalan ya khoon, neeche ubhaar ya garam soojhi pindli ho to ruk kar doctor se milein. " : "The squeeze cannot be seen by a camera or the 3D model: the 3D shows the breath and posture. Follow your physiotherapist's advice. With bleeding, burning or blood in the urine, a bulge down below or a hot swollen calf, stop and see a doctor. "}
            <a className="font-bold text-pink-700 underline" href="/rehabverse/start?pathway=women">{lang === "ru" ? "Women's health start" : "Women's health start"}</a> · <a className="font-bold text-pink-700 underline" href="/healthacon">{lang === "ru" ? "Women's rehab demo dekhein" : "See the women's rehab demo"}</a> · <a className="font-bold text-pink-700 underline" href="/rehab-games/kegel-elevator">Kegel Elevator</a>
          </p>
        ) : null}
        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible [&>*]:shrink-0" role="group" aria-label={lang === "ru" ? "Position" : "Position"}>
          <span className="mr-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">{lang === "ru" ? "Kaise" : "How"}</span>
          {(Object.keys(POSITION_LABEL) as Position[]).map((p) => (
            <button key={p} type="button" onClick={() => setPosition(position === p ? null : p)} aria-pressed={position === p} className={"rv-pill " + (position === p ? "rv-pill-on" : "")}>{t(POSITION_LABEL[p])}</button>
          ))}
          <button type="button" onClick={() => setHomeOnly(!homeOnly)} aria-pressed={homeOnly} className={"rv-pill " + (homeOnly ? "rv-pill-on" : "")}>{lang === "ru" ? "Ghar ki cheezon se (koi khaas saman nahi)" : "No special equipment"}</button>
          <button type="button" onClick={() => setMck(!mck)} aria-pressed={mck} className={"rv-pill " + (mck ? "rv-pill-on" : "")}>McKenzie ({MCKENZIE_IDS.length})</button>
          {goal || position || homeOnly || mck || region !== "all" || query ? (
            <button type="button" onClick={() => { setGoal(null); setPosition(null); setHomeOnly(false); setMck(false); setRegion("all"); setQuery(""); }} className="ml-1 text-xs font-bold text-teal-700 underline">{lang === "ru" ? "Sab filters hatayein" : "Clear all"}</button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-300 bg-white px-3">
          <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={lang === "ru" ? "Exercise dhoondein…" : "Search exercises…"} aria-label="Search exercises" className="h-11 w-full bg-transparent text-sm outline-none" />
        </label>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className={"order-2 space-y-2 lg:order-1 " + (current ? "" : "lg:col-span-2")}>
          {!all ? <p className="rv-glass p-4 text-sm text-slate-600">Loading the library…</p> : null}
          {all && !list.length ? <p className="rv-glass p-4 text-sm text-slate-600">{lang === "ru" ? "Koi exercise nahi mili." : "No exercises match."}</p> : null}
          <ul className={"grid gap-2 " + (current ? "" : "sm:grid-cols-2 xl:grid-cols-3")}>
            {list.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => { setSelected(e.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-current={selected === e.id} className={"rv-card w-full text-left " + (selected === e.id ? "rv-card-on" : "")}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="rv-chip rv-chip-teal">{t(REGION_LABEL[e.regions[0]]).replace(/ \(.*\)/, "")}</span>
                    {isMckenzie(e) ? <span className="rv-chip">McKenzie</span> : null}
                  </span>
                  <strong className="mt-1.5 block text-[15px] leading-5 text-navy-800">{t(e.name)}</strong>
                  <span className="mt-0.5 block text-[13px] leading-5 text-slate-500">{t(CATEGORY_LABEL[e.category])}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" /> ~{minutesOf(e)} min</span>
                    <span>{t(POSITION_LABEL[positionOf(e)])}</span>
                    <span className="inline-flex items-center gap-1"><Package className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" /> {needsKit(e) ? String(e.equipment).split(/[;,(]/)[0].trim() : lang === "ru" ? "Koi khaas saman nahi" : "No special equipment"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {current ? (
          <section className="order-1 space-y-4 lg:sticky lg:top-24 lg:order-2" aria-label="Exercise demonstration">
            <div className="flex items-center justify-between">
              <p className="rv-h">{lang === "ru" ? "3D demonstration" : "3D demonstration"}</p>
              <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600"><X className="h-3.5 w-3.5" aria-hidden="true" /> {lang === "ru" ? "Band karein" : "Close"}</button>
            </div>
            {webgl ? (
              <ExercisePlayer key={current.id} exercise={current} lang={lang} onFail={() => setWebgl(false)} />
            ) : (
              <p className="rv-glass p-4 text-sm text-slate-600">{lang === "ru" ? "Is device par 3D support nahi hai — neeche likhi hui hidayat dekhein." : "3D is not available on this device — follow the written instructions below."}</p>
            )}
            <ExerciseDetails exercise={current} lang={lang} clinical />
          </section>
        ) : null}
      </div>
    </div>
  );
}
