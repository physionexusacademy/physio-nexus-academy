"use client";

import { useMemo, useState } from "react";
import { useLang } from "@/lib/lang";
import LabCapture, { type CaptureDone } from "@/components/bodylab/LabCapture";
import ResultPanel from "@/components/bodylab/ResultPanel";
import { analyseSingleLeg, analyseSquat, type AnalysisResult } from "@/lib/bodylab/analysis";
import { toSection } from "@/lib/bodylab/findings-text";

type Test = "squat-front" | "squat-side" | "single-leg";
const TESTS: { id: Test; en: string; ur: string; how: { en: string; ur: string }; seconds: number }[] = [
  { id: "squat-front", en: "Squat, front view", ur: "Squat, saamne se", seconds: 14, how: { en: "Face the camera, feet shoulder-width apart, arms forward. Do 3 slow squats as deep as comfortable.", ur: "Camera ki taraf munh, paon kandhon ke barabar, bazoo aage. Aaram se jitna gehra ho sake 3 slow squats karein." } },
  { id: "squat-side", en: "Squat, side view", ur: "Squat, side se", seconds: 14, how: { en: "Stand side-on to the camera. Do 3 slow squats as deep as comfortable, keeping your heels down.", ur: "Camera ki taraf side kar ke khade hon. Edi zameen par rakhte hue 3 slow squats karein." } },
  { id: "single-leg", en: "Single-leg stance", ur: "Ek taang par khade hona", how: { en: "Face the camera, hands on hips. Lift one foot and balance as long as you can (up to 15 seconds). Repeat on the other leg in a second recording.", ur: "Camera ki taraf munh, hath kamar par. Aik paon utha kar jitni der ho sake (15 second tak) balance rakhein. Doosri taang ke liye alag recording karein." }, seconds: 20 },
];

export default function MovementTool() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const [test, setTest] = useState<Test>("squat-front");
  const [done, setDone] = useState<{ result: AnalysisResult; at: string; test: Test } | null>(null);
  const cur = TESTS.find((t) => t.id === test)!;
  const onDone = (r: CaptureDone) => {
    const result = test === "single-leg" ? analyseSingleLeg(r.frames) : analyseSquat(r.frames, test === "squat-side" ? "side" : "front");
    setDone({ result, at: new Date().toISOString(), test });
  };
  const section = useMemo(() => done ? toSection("movement", done.result, { en: TESTS.find((t) => t.id === done.test)!.en, ur: TESTS.find((t) => t.id === done.test)!.ur }, done.at) : null, [done]);
  if (done && section) return <ResultPanel result={done.result} section={section} faults={done.result.faults} onAgain={() => setDone(null)} />;
  return (
    <div>
      <fieldset className="bl-seg">
        <legend>{tx("Which movement?", "Kaun si harkat?")}</legend>
        {TESTS.map((t) => (
          <label key={t.id} data-on={test === t.id}><input type="radio" name="t" checked={test === t.id} onChange={() => setTest(t.id)} /> {ur ? t.ur : t.en}</label>
        ))}
      </fieldset>
      <ol className="bl-steps">
        <li>{tx("Put the phone upright on a stable surface about 2.5 metres away, at hip height, with the whole body in view and good light.", "Phone ko seedha kisi sthir jagah par taqriban 2.5 meter door, kamar ki unchai par rakhein; poora jism nazar aaye aur roshni achhi ho.")}</li>
        <li>{ur ? cur.how.ur : cur.how.en}</li>
        <li>{tx("Or upload a video of the same movement.", "Ya usi harkat ki video upload karein.")}</li>
      </ol>
      <LabCapture key={test} seconds={cur.seconds} hint={{ en: "Press “Use camera”, then Start. You get a 3-second countdown.", ur: "“Camera istemal karein” dabayein, phir Shuru. 3 second ka countdown milta hai." }} onDone={onDone} />
    </div>
  );
}
