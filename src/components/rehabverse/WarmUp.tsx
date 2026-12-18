"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, CheckCircle2, Wind } from "lucide-react";
import { getWarmStatus, setWarmStatus, warmupGame, type WarmStatus } from "@/lib/rehabverse/warmup";
import type { Region } from "@/lib/rehabverse/types";
import { T } from "./useLang";

/** The optional warm-up at the top of an open day. Camera layer: a Rehab Game. Otherwise: a breathing pacer (no camera, no model). */
export function WarmUp({ sessionId, camera, regions }: { sessionId: string; camera: boolean; regions: (Region | undefined)[] }) {
  const [status, setStatus] = useState<WarmStatus | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setStatus(getWarmStatus(sessionId)); setReady(true); }, [sessionId]);
  if (!ready) return null;
  const mark = (s: WarmStatus) => { setWarmStatus(sessionId, s); setStatus(s); };
  const game = warmupGame(regions);

  if (status === "done") return <div className="mt-4 flex max-w-3xl items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 p-3 text-[14px] font-semibold text-teal-950" role="status"><CheckCircle2 className="h-5 w-5 text-teal-600" aria-hidden="true" /> <T en="Warm-up done. Now your exercises." ru="Warm-up ho gaya. Ab aap ki exercises." /></div>;
  if (status === "pain") return <div className="mt-4 max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[14px] leading-6 text-amber-950" role="status"><b><T en="You stopped the warm-up because of pain or tiredness." ru="Aap ne dard ya thakan ki wajah se warm-up roka." /></b> <T en="Go gently today. We will add a note to your feedback so your physiotherapist knows." ru="Aaj aahista chalein. Hum aap ke feedback mein note jodenge taake physiotherapist ko pata ho." /></div>;
  if (status === "skipped") return null;

  return (
    <section className="mt-4 max-w-3xl rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-teal-50 p-4" aria-label="Warm-up">
      <p className="flex items-center gap-2 font-heading text-base font-bold text-navy-800"><Activity className="h-5 w-5 text-violet-600" aria-hidden="true" /> <T en="2-minute warm-up (optional)" ru="2 minute ka warm-up (zaroori nahi)" /></p>
      {camera ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-[14px] leading-6 text-slate-700"><b>{game.name.en}</b> — <T en={game.why.en} ru={game.why.ru} />. <T en="Uses your camera. Stop any time if it hurts." ru="Camera istemal karta hai. Dard ho to kisi bhi waqt ruk jayein." /></p>
          <a className="rv-btn rv-btn-primary" href={`/rehab-games/${game.slug}?warmup=${sessionId}`}><T en="Play warm-up" ru="Warm-up khelein" /></a>
        </div>
      ) : (
        <Pacer onDone={() => mark("done")} />
      )}
      <button type="button" className="mt-2 text-[13px] font-bold text-slate-500 underline" onClick={() => mark("skipped")}><T en="Skip warm-up" ru="Warm-up chhodein" /></button>
    </section>
  );
}

const CYCLE = [["Breathe in", "Saans andar", 4], ["Hold", "Rokein", 2], ["Breathe out", "Saans bahar", 6]] as const;
const ROUNDS = 6;

/** A calm breathing pacer, about 70 seconds. Pure timers: no camera, no sensor, no model. */
function Pacer({ onDone }: { onDone: () => void }) {
  const [on, setOn] = useState(false);
  const [step, setStep] = useState(0);
  const [round, setRound] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!on) return;
    timer.current = setTimeout(() => {
      if (step === CYCLE.length - 1) { if (round + 1 >= ROUNDS) { setOn(false); onDone(); return; } setRound(round + 1); setStep(0); } else setStep(step + 1);
    }, CYCLE[step][2] * 1000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [on, step, round, onDone]);
  const [en, ru, secs] = CYCLE[step];
  const grow = on && step === 0, shrink = on && step === 2;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-4">
      <div className="grid h-24 w-24 shrink-0 place-items-center" aria-hidden="true">
        <span className="block rounded-full bg-gradient-to-br from-teal-300 to-violet-400 shadow-lg" style={{ height: grow ? 88 : shrink ? 40 : on ? 88 : 56, width: grow ? 88 : shrink ? 40 : on ? 88 : 56, transition: `all ${on ? secs : 0.3}s ease-in-out` }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-6 text-slate-700"><Wind className="mr-1 inline h-4 w-4 text-teal-600" aria-hidden="true" /> <T en="Slow breathing to loosen up before you start." ru="Shuru karne se pehle aahista saans lein, jism dheela ho jata hai." /></p>
        <p className="font-heading text-lg font-bold text-navy-800" aria-live="polite">{on ? <T en={en} ru={ru} /> : null}{on ? <span className="ml-2 text-sm font-semibold text-slate-500">{round + 1}/{ROUNDS}</span> : null}</p>
        {on ? <button type="button" className="text-[13px] font-bold text-slate-600 underline" onClick={() => setOn(false)}><T en="Stop" ru="Rukein" /></button> : <button type="button" className="rv-btn rv-btn-primary mt-1" onClick={() => { setStep(0); setRound(0); setOn(true); }}><T en="Start breathing warm-up" ru="Saans ka warm-up shuru karein" /></button>}
      </div>
    </div>
  );
}
