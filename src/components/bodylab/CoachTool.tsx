"use client";

import { useMemo, useRef, useState } from "react";
import { useLang } from "@/lib/lang";
import type { Frame } from "@/lib/formcheck/types";
import LabCapture, { type CaptureDone } from "@/components/bodylab/LabCapture";
import ResultPanel from "@/components/bodylab/ResultPanel";
import type { AnalysisResult, Side } from "@/lib/bodylab/analysis";
import { coachSection } from "@/lib/bodylab/findings-text";
import { TESTS, analyseCoach, analyseOscillation, readChecks, type CheckState, type TestSpec } from "@/lib/bodylab/tests";
import type { Bi, LabToolId } from "@/lib/bodylab/types";

const OSC = { id: "oscillation", name: { en: "Mobilisation rhythm (oscillation)", ur: "Mobilisation ki rhythm (oscillation)" } as Bi, setup: { en: "Stand facing the camera with the upper body in view. Perform the push-and-release oscillation with your hands (for example on a pillow or a model) for about 10 seconds. The camera times your rhythm and how even it is.", ur: "Camera ke samne khade hon, upper body nazar aaye. Hathon se push-release oscillation (maslan takiye ya model par) taqriban 10 second karein. Camera aap ki rhythm aur uski hamwari napta hai." } as Bi, teach: { en: "Rhythm and consistency are part of good mobilisation technique. The camera sees your hand movement only; it cannot judge the force, the grade or what the joint feels like.", ur: "Rhythm aur yaksaniyat achhi mobilisation technique ka hissa hain. Camera sirf aap ke hath ki harkat dekhta hai; zor, grade ya joint ka ehsas nahi parakh sakta." } as Bi, lesson: "/learn/end-feel-capsular-patterns" };

export default function CoachTool({ kind }: { kind: "test" | "manual" }) {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const L = (b: Bi) => (ur ? b.ur : b.en);
  const specs = useMemo(() => TESTS.filter((t) => t.kind === kind), [kind]);
  const [id, setId] = useState<string>(specs[0].id);
  const [side, setSide] = useState<Side>("right");
  const [live, setLive] = useState<CheckState[] | null>(null);
  const [done, setDone] = useState<{ result: AnalysisResult; feedback: Bi[]; spec: TestSpec | null; at: string; side: Side } | null>(null);
  const tick = useRef(0);
  const isOsc = id === "oscillation";
  const spec = isOsc ? null : specs.find((s) => s.id === id)!;
  const tool: LabToolId = kind === "test" ? "tests" : "manual";

  const onFrame = (f: Frame) => { if (spec && ++tick.current % 3 === 0) setLive(readChecks(spec, f, side)); };
  const onDone = (r: CaptureDone) => {
    setLive(null);
    if (isOsc) { const a = analyseOscillation(r.frames, side); setDone({ result: a, feedback: a.coach.feedback, spec: null, at: new Date().toISOString(), side }); return; }
    const a = analyseCoach(r.frames, spec!, side);
    setDone({ result: a, feedback: a.coach.feedback, spec, at: new Date().toISOString(), side });
  };
  const section = useMemo(() => {
    if (!done) return null;
    const title = done.spec ? done.spec.name : OSC.name;
    const sd = done.spec && !done.spec.sided ? "" : done.side === "left" ? { en: " (left)", ur: " (bayen)" } : { en: " (right)", ur: " (dayen)" };
    return coachSection(tool, done.result, sd ? { en: `${title.en}${(sd as Bi).en}`, ur: `${title.ur}${(sd as Bi).ur}` } : title, done.at, done.feedback, done.spec ? done.spec.teach : OSC.teach);
  }, [done, tool]);

  if (done && section) return <ResultPanel result={done.result} section={section} faults={[]} onAgain={() => setDone(null)} coach={{ feedback: done.feedback, teach: done.spec ? done.spec.teach : OSC.teach, lesson: done.spec ? done.spec.lesson : OSC.lesson }} />;
  const sided = isOsc || spec!.sided;
  const setup = isOsc ? OSC.setup : spec!.setup;
  return (
    <div>
      <fieldset className="bl-seg">
        <legend>{kind === "test" ? tx("Which test?", "Kaun sa test?") : tx("Which practice?", "Kaun si practice?")}</legend>
        {specs.map((s) => <label key={s.id} data-on={id === s.id}><input type="radio" name="c" checked={id === s.id} onChange={() => { setId(s.id); setLive(null); }} /> {L(s.name)}</label>)}
        {kind === "manual" && <label data-on={isOsc}><input type="radio" name="c" checked={isOsc} onChange={() => { setId("oscillation"); setLive(null); }} /> {L(OSC.name)}</label>}
      </fieldset>
      {sided && (
        <fieldset className="bl-seg">
          <legend>{isOsc ? tx("Which hand to track?", "Kaun sa hath track karein?") : tx("Which side is tested?", "Kaun si taraf test ho rahi hai?")}</legend>
          <label data-on={side === "left"}><input type="radio" name="sd" checked={side === "left"} onChange={() => setSide("left")} /> {tx("Left", "Bayen")}</label>
          <label data-on={side === "right"}><input type="radio" name="sd" checked={side === "right"} onChange={() => setSide("right")} /> {tx("Right", "Dayen")}</label>
        </fieldset>
      )}
      <p className="bl-sub">{L(setup)}</p>
      {spec && (
        <ul className="bl-live" aria-live="polite" aria-label={tx("Live position checklist", "Live position checklist")}>
          {spec.checks.map((c, i) => { const st = live?.[i]; const status = st?.status ?? "unseen"; return (
            <li key={c.id} data-s={status}>
              <b aria-hidden="true">{status === "ok" ? "✓" : status === "unseen" ? "…" : "!"}</b>
              <span>{L(c.label)}</span>
              <em>{st?.value != null ? `${st.value}${c.unit === "deg" ? "°" : ""}` : tx("not seen yet", "abhi nazar nahi aaya")}</em>
              {status === "low" && c.tooLow.en ? <small>{L(c.tooLow)}</small> : null}
              {status === "high" && c.tooHigh.en ? <small>{L(c.tooHigh)}</small> : null}
            </li>
          ); })}
        </ul>
      )}
      <LabCapture key={`${id}-${side}`} seconds={isOsc ? 12 : 12} hint={{ en: "Press “Use camera”, then Start. You get a 3-second countdown, then take the position and hold it. Or upload a video.", ur: "“Camera istemal karein” dabayein, phir Shuru. 3 second ke countdown ke baad position lein aur roken. Ya video upload karein." }} onDone={onDone} onFrame={onFrame} />
    </div>
  );
}
