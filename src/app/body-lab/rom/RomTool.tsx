"use client";

import { useMemo, useState } from "react";
import { useLang } from "@/lib/lang";
import LabCapture, { type CaptureDone } from "@/components/bodylab/LabCapture";
import ResultPanel from "@/components/bodylab/ResultPanel";
import { analyseRom, ROM_NORM, ROM_VIEW, type AnalysisResult, type RomJoint, type Side } from "@/lib/bodylab/analysis";
import { toSection } from "@/lib/bodylab/findings-text";

const JOINTS: { id: RomJoint; en: string; ur: string; how: { en: string; ur: string } }[] = [
  { id: "knee", en: "Knee bend", ur: "Knee ka mudna", how: { en: "Stand side-on to the camera on the leg being tested. Slowly bend that knee as far as you can (hold a wall for balance), then straighten. Repeat 3 times.", ur: "Camera ki taraf side kar ke khade hon. Jis taang ko test karna hai uska knee dheere dheere jitna ho sake modein (balance ke liye deewar pakdein), phir seedha karein. 3 baar." } },
  { id: "elbow", en: "Elbow bend", ur: "Kohni ka mudna", how: { en: "Stand side-on to the camera with the tested arm nearest it. Slowly bend the elbow so the hand goes to the shoulder, then straighten. Repeat 3 times.", ur: "Camera ki taraf side kar ke khade hon, test wala bazoo camera ke qareeb. Kohni dheere se modein taake hath kandhe tak aaye, phir seedha karein. 3 baar." } },
  { id: "shoulderAbd", en: "Shoulder out to the side", ur: "Kandha side se oopar", how: { en: "Face the camera. Slowly raise the tested arm out to the side and up over the head, then lower it. Keep the trunk still. Repeat 3 times.", ur: "Camera ki taraf munh. Test wala bazoo dheere dheere side se oopar sar ke oopar tak uthayein, phir neeche layein. Trunk saakin rakhein. 3 baar." } },
  { id: "shoulderFlex", en: "Shoulder forward", ur: "Kandha aage se oopar", how: { en: "Stand side-on to the camera. Slowly raise the tested arm forward and up over the head, then lower it. Do not arch your back. Repeat 3 times.", ur: "Camera ki taraf side kar ke khade hon. Test wala bazoo dheere se aage se sar ke oopar tak uthayein, phir neeche layein. Kamar ko arch na karein. 3 baar." } },
  { id: "hip", en: "Hip bend", ur: "Hip ka mudna", how: { en: "Stand side-on to the camera. Slowly lift the tested knee up toward the chest (hold a wall for balance), then lower it. Keep the trunk upright. Repeat 3 times.", ur: "Camera ki taraf side kar ke khade hon. Test wala knee dheere se seene ki taraf uthayein (balance ke liye deewar pakdein), phir neeche layein. Trunk seedha rakhein. 3 baar." } },
  { id: "trunk", en: "Trunk side-bend", ur: "Trunk ka side mein jhukna", how: { en: "Face the camera, feet shoulder-width apart. Slowly slide the hand down the side of the leg toward the chosen side without leaning forward, then return. Repeat 3 times.", ur: "Camera ki taraf munh, paon kandhon ke barabar. Chuni hui taraf hath ko taang ke saath neeche sarkayein, aage jhuke baghair, phir wapas aayein. 3 baar." } },
];

export default function RomTool() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (en: string, u: string) => (ur ? u : en);
  const [joint, setJoint] = useState<RomJoint>("knee");
  const [side, setSide] = useState<Side>("right");
  const [done, setDone] = useState<{ result: AnalysisResult; at: string; joint: RomJoint; side: Side } | null>(null);
  const cur = JOINTS.find((j) => j.id === joint)!;
  const onDone = (r: CaptureDone) => setDone({ result: analyseRom(r.frames, joint, side), at: new Date().toISOString(), joint, side });
  const section = useMemo(() => {
    if (!done) return null;
    const j = JOINTS.find((x) => x.id === done.joint)!;
    const sd = done.side === "left" ? { en: "left", ur: "dayen" } : { en: "right", ur: "bayen" };
    return toSection("rom", done.result, { en: `${j.en}, ${sd.en} side`, ur: `${j.ur}, ${done.side === "left" ? "bayen" : "dayen"} taraf` }, done.at);
  }, [done]);
  if (done && section) return <ResultPanel result={done.result} section={section} faults={done.result.faults} onAgain={() => setDone(null)} />;
  return (
    <div>
      <fieldset className="bl-seg">
        <legend>{tx("Which movement?", "Kaun si harkat?")}</legend>
        {JOINTS.map((j) => <label key={j.id} data-on={joint === j.id}><input type="radio" name="j" checked={joint === j.id} onChange={() => setJoint(j.id)} /> {ur ? j.ur : j.en}</label>)}
      </fieldset>
      <fieldset className="bl-seg">
        <legend>{tx("Which side?", "Kaun si taraf?")}</legend>
        <label data-on={side === "left"}><input type="radio" name="s" checked={side === "left"} onChange={() => setSide("left")} /> {tx("Left", "Bayen")}</label>
        <label data-on={side === "right"}><input type="radio" name="s" checked={side === "right"} onChange={() => setSide("right")} /> {tx("Right", "Dayen")}</label>
      </fieldset>
      <p className="bl-sub">{tx(`View needed: ${ROM_VIEW[joint] === "front" ? "front" : "side"}. Usual full range: about ${ROM_NORM[joint]}°. Test both sides and compare.`, `Zaroori view: ${ROM_VIEW[joint] === "front" ? "saamne" : "side"}. Aam poori range: taqriban ${ROM_NORM[joint]}°. Dono taraf test karke muqabla karein.`)}</p>
      <ol className="bl-steps">
        <li>{tx("Phone upright on a stable surface about 2.5 metres away, with the whole body in view and good light.", "Phone seedha kisi sthir jagah par taqriban 2.5 meter door, poora jism nazar aaye aur roshni achhi ho.")}</li>
        <li>{ur ? cur.how.ur : cur.how.en}</li>
      </ol>
      <LabCapture key={`${joint}-${side}`} seconds={14} hint={{ en: "Press “Use camera”, then Start. You get a 3-second countdown. Or upload a video.", ur: "“Camera istemal karein” dabayein, phir Shuru. 3 second ka countdown. Ya video upload karein." }} onDone={onDone} />
    </div>
  );
}
