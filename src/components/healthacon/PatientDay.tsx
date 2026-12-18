"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Camera, Gamepad2, ShieldCheck } from "lucide-react";
import { T, useRvLang } from "@/components/rehabverse/useLang";
import type { Lang } from "@/components/rehabverse/ExercisePlayer";
import { ExerciseDetails } from "@/components/rehabverse/ExerciseDetails";
import { hasFormCheck } from "@/lib/formcheck/ids";
import { warmupGame } from "@/lib/rehabverse/warmup";
import { PELVIC_GAMES, gameForExercise } from "@/lib/healthacon/pelvic-games";
import type { Exercise, Persona } from "@/lib/healthacon/data";
import { CoachDemo } from "./CoachDemo";
import { useDefs } from "./useDefs";
import "@/components/rehabverse/formcheck/camera-studio.css";

const ExercisePlayer = dynamic(() => import("@/components/rehabverse/ExercisePlayer"), { ssr: false, loading: () => <div className="hc-skel" aria-hidden="true" /> });
const FormCheckPanel = dynamic(() => import("@/components/rehabverse/formcheck/FormCheckPanel").then((m) => m.FormCheckPanel), { ssr: false, loading: () => <div className="fc-studio" aria-hidden="true"><div className="fc-loading"><span className="fc-spin" /></div></div> });

/** The patient's day at home: today's exercises (set by the physiotherapist), the 3D guide, the optional camera check and the AI coach. */
export function PatientDay({ p, plan, approved, games }: { p: Persona; plan: Exercise[]; approved: boolean; games: string[] }) {
  const [lang] = useRvLang();
  const [sel, setSel] = useState(0);
  const [cam, setCam] = useState(false);
  const defs = useDefs(plan.map((e) => e.id));
  const ex = plan[Math.min(sel, plan.length - 1)];
  const def = ex ? defs?.get(ex.id) : undefined;
  const game = warmupGame(def?.regions?.[0] ? [def.regions[0]] : []);
  return (
    <div className="hc-day">
      <div className="hc-day-head"><span className="hc-pill" style={{ background: p.accent }}>{p.emoji} {p.name}</span><h3><T en="Day" ru="Din" /> {p.day.n}: {p.day.title[lang]}</h3><p className="hc-fine"><T en="Set by your physiotherapist" ru="Aap ke physiotherapist ne tay kiya" />{approved ? <> · <b><T en="approved ✓" ru="manzoor ✓" /></b></> : null}</p></div>
      <div className="hc-day-grid">
        <ol className="hc-ex-list">
          {plan.map((e, i) => <li key={e.id}><button type="button" aria-current={i === sel} onClick={() => { setSel(i); setCam(false); }}><span className="n">{i + 1}</span><span className="t"><b>{defs?.get(e.id)?.name[lang] ?? e.id}</b><small>{[`${e.sets} sets`, e.reps ? `${e.reps} reps` : null, e.hold ? `${e.hold}s hold` : null].filter(Boolean).join(" · ")}</small></span>{e.camera && hasFormCheck(e.id) ? <Camera className="cam" aria-label="camera check" /> : null}</button></li>)}
        </ol>
        <div className="hc-stage">
          {def ? <ExercisePlayer exercise={def} lang={lang as Lang} reps={ex.reps} /> : <div className="hc-skel" aria-hidden="true" />}
          {ex && ex.camera && hasFormCheck(ex.id) ? (
            <button type="button" className="hc-camera" onClick={() => setCam(true)}><Camera aria-hidden="true" /> <span><b><T en="Check with the camera" ru="Camera se check karein" /></b><small><T en="Counts your reps and tells you if the movement is right. No video is kept." ru="Reps ginta hai aur batata hai harkat sahi hai ya nahi. Koi video save nahi hoti." /></small></span></button>
          ) : null}
          {cam && ex ? <FormCheckPanel specId={ex.id} targetReps={ex.reps} targetHoldSeconds={ex.hold} exerciseName={def?.name} onClose={() => setCam(false)} /> : null}
          {PELVIC_GAMES.filter((g) => games.includes(g.slug)).map((g) => (
            <a key={g.slug} className="hc-game" href={`/rehab-games/${g.slug}`}><Gamepad2 aria-hidden="true" /> <span><b><T en="Prescribed game: " ru="Therapist ka diya game: " />{g.emoji} {g.name}</b><small>{g.what[lang]}</small></span></a>
          ))}
          {ex && gameForExercise(ex.id) ? null : <a className="hc-game" href={`/rehab-games/${game.slug}`}><Gamepad2 aria-hidden="true" /> <span><b><T en="Warm-up game: " ru="Warm-up game: " />{game.name.en}</b><small>{game.why[lang]}</small></span></a>}
          {def ? <div className="hc-details"><ExerciseDetails compact exercise={def} lang={lang as Lang} dose={{ sets: ex.sets, reps: ex.reps ?? null, hold: ex.hold ?? null }} /></div> : null}
        </div>
        <div>
          {def ? <CoachDemo def={def} note={p.therapist.precautions} /> : null}
          <p className="hc-fine"><ShieldCheck aria-hidden="true" /> <T en="Camera runs on your phone only. Nothing is uploaded." ru="Camera sirf aap ke phone par chalta hai. Kuch upload nahi hota." /></p>
        </div>
      </div>
    </div>
  );
}
