"use client";

import { useMemo, useState } from "react";
import { useLang } from "@/lib/lang";
import LabCapture, { type CaptureDone } from "@/components/bodylab/LabCapture";
import ResultPanel from "@/components/bodylab/ResultPanel";
import { analyseGait, type AnalysisResult, type View } from "@/lib/bodylab/analysis";
import { toSection } from "@/lib/bodylab/findings-text";

export default function GaitTool() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const [view, setView] = useState<View>("front");
  const [done, setDone] = useState<{ result: AnalysisResult; at: string } | null>(null);
  const onDone = (r: CaptureDone) => setDone({ result: analyseGait(r.frames, view), at: new Date().toISOString() });
  const section = useMemo(() => done ? toSection("gait", done.result, { en: view === "front" ? "Walking toward the camera" : "Walking past the camera (side)", ur: view === "front" ? "Camera ki taraf chalna" : "Camera ke samne se chalna (side)" }, done.at) : null, [done, view]);

  if (done && section) return <ResultPanel result={done.result} section={section} faults={done.result.faults} onAgain={() => setDone(null)} />;
  return (
    <div>
      <fieldset className="bl-seg">
        <legend>{tx("Which view?", "Kaun sa view?")}</legend>
        <label data-on={view === "front"}><input type="radio" name="v" checked={view === "front"} onChange={() => setView("front")} /> {tx("Front (walking toward the camera)", "Saamne (camera ki taraf chalna)")}</label>
        <label data-on={view === "side"}><input type="radio" name="v" checked={view === "side"} onChange={() => setView("side")} /> {tx("Side (walking past the camera)", "Side (camera ke samne se chalna)")}</label>
      </fieldset>
      <ol className="bl-steps">
        <li>{tx("Put the phone upright on a stable surface, about 3 metres from the walking path, at hip height.", "Phone ko seedha kisi sthir jagah par rakhein, chalne ke raste se taqriban 3 meter door, kamar ki unchai par.")}</li>
        <li>{tx("Make sure the whole body, head to feet, is in the picture with good light. Wear fitted clothes.", "Poora jism, sar se paon tak, picture mein ho aur roshni achhi ho. Fit kapre pehnein.")}</li>
        <li>{tx("Walk at your normal speed for about 10 seconds, turn, and walk back. Or upload a video you already have.", "Apni aam raftaar se taqriban 10 second chalein, mudein aur wapas aayein. Ya pehle se bani video upload karein.")}</li>
      </ol>
      <LabCapture key={view} seconds={12} hint={{ en: "Press “Use camera”, then Start. You get a 3-second countdown.", ur: "“Camera istemal karein” dabayein, phir Shuru. 3 second ka countdown milta hai." }} onDone={onDone} />
    </div>
  );
}
