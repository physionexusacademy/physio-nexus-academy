"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Square, Upload, Video } from "lucide-react";
import { useLang } from "@/lib/lang";
import type { Frame, Landmark } from "@/lib/formcheck/types";
import { closeCamera, openCamera, type CameraProblem } from "@/lib/formcheck/browser/camera";
import type { PoseRuntime } from "@/lib/formcheck/browser/runtime";

/**
 * The shared camera for every Body Lab tool: live camera or an uploaded video of the person, both read by the pose model on this device (the model files are static
 * files under /formcheck, loaded only now; nothing is uploaded or recorded as video). It hands back the pose frames only.
 */
const BONES: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [28, 30], [30, 32]];
const PROBLEM: Record<CameraProblem, { en: string; ur: string }> = {
  denied: { en: "Camera permission was refused. Allow the camera in the browser settings, or upload a video instead.", ur: "Camera ki ijazat nahi mili. Browser settings mein camera allow karein, ya video upload karein." },
  policy: { en: "This page is not allowed to use the camera here. Upload a video instead.", ur: "Is page ko yahan camera ki ijazat nahi. Video upload karein." },
  none: { en: "No camera was found. Upload a video instead.", ur: "Camera nahi mila. Video upload karein." },
  busy: { en: "The camera is being used by another app. Close it and try again.", ur: "Camera kisi aur app mein istemal ho raha hai. Usay band karke dobara koshish karein." },
  insecure: { en: "The camera needs a secure (https) page.", ur: "Camera ke liye secure (https) page chahiye." },
  unsupported: { en: "This browser cannot open the camera. Upload a video instead.", ur: "Yeh browser camera nahi khol sakta. Video upload karein." },
  in_app: { en: "Open this page in your phone's own browser (Chrome or Safari): in-app browsers often block the camera. Or upload a video.", ur: "Yeh page phone ke apne browser (Chrome ya Safari) mein kholein: in-app browsers aksar camera band kar dete hain. Ya video upload karein." },
  failed: { en: "The camera could not be opened. Upload a video instead.", ur: "Camera nahi khul saka. Video upload karein." },
};

export type CaptureDone = { frames: Frame[]; source: "camera" | "video" };

export default function LabCapture({ seconds, countdown = 3, hint, onDone, onFrame, facing = "environment" }: { seconds: number; countdown?: number; hint: { en: string; ur: string }; onDone: (r: CaptureDone) => void; onFrame?: (f: Frame) => void; facing?: "user" | "environment" }) {
  const [lang] = useLang();
  const ur = lang === "ur";
  const tx = (b: { en: string; ur: string }) => (ur ? b.ur : b.en);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<PoseRuntime | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopRef = useRef(false);
  const framesRef = useRef<Frame[]>([]);
  const [phase, setPhase] = useState<"idle" | "loading" | "ready" | "counting" | "recording" | "playing">("idle");
  const [problem, setProblem] = useState<{ en: string; ur: string } | null>(null);
  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [mode, setMode] = useState<"camera" | "video">("camera");

  const draw = useCallback((lm: Landmark[] | null) => {
    const c = canvasRef.current, v = videoRef.current;
    if (!c || !v) return;
    c.width = v.videoWidth || 640; c.height = v.videoHeight || 480;
    const g = c.getContext("2d"); if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    g.lineWidth = Math.max(3, c.width / 200); g.strokeStyle = "#2dd4bf"; g.fillStyle = "#f1f5f9";
    for (const [a, b] of BONES) { const p = lm[a], q = lm[b]; if (p && q && p.v > 0.5 && q.v > 0.5) { g.beginPath(); g.moveTo(p.x * c.width, p.y * c.height); g.lineTo(q.x * c.width, q.y * c.height); g.stroke(); } }
    for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { const p = lm[i]; if (p && p.v > 0.5) { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, g.lineWidth * 1.2, 0, Math.PI * 2); g.fill(); } }
  }, []);

  const stopAll = useCallback(() => {
    stopRef.current = true;
    closeCamera(videoRef.current, streamRef.current); streamRef.current = null;
    runtimeRef.current?.close(); runtimeRef.current = null;
    const v = videoRef.current; if (v?.src) { URL.revokeObjectURL(v.src); v.removeAttribute("src"); }
  }, []);
  useEffect(() => stopAll, [stopAll]);

  const loadModel = async () => {
    if (runtimeRef.current) return runtimeRef.current;
    const { PoseRuntime } = await import("@/lib/formcheck/browser/runtime");
    runtimeRef.current = await PoseRuntime.create({ model: "full" });
    return runtimeRef.current;
  };

  /** One pass over the video (live or a file) collecting frames until `limit` seconds, the end of the file, or Stop. */
  const collect = async (limit: number, live: boolean) => {
    const v = videoRef.current!, rt = runtimeRef.current!;
    stopRef.current = false; framesRef.current = [];
    const t0 = live ? performance.now() : 0;
    await new Promise<void>((done) => {
      let last = -1;
      const step = (_now?: number, meta?: { mediaTime?: number }) => {
        if (stopRef.current) return done();
        const tSec = live ? (performance.now() - t0) / 1000 : (meta?.mediaTime ?? v.currentTime);
        if (v.ended || tSec >= limit || framesRef.current.length >= 900) return done();
        if (tSec - last >= 0.06 && v.readyState >= 2) {
          last = tSec;
          const { frame, landmarks } = rt.detect(v, tSec * 1000);
          framesRef.current.push(frame); draw(landmarks); setElapsed(tSec); onFrame?.(frame);
        }
        schedule();
      };
      const schedule = () => {
        const vv = v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { mediaTime?: number }) => void) => number };
        if (vv.requestVideoFrameCallback) vv.requestVideoFrameCallback(step); else requestAnimationFrame(() => step());
      };
      schedule();
    });
  };

  const finish = (source: "camera" | "video") => {
    const frames = framesRef.current; stopAll(); setPhase("idle"); draw(null);
    onDone({ frames, source });
  };

  const startCamera = async () => {
    setProblem(null); setMode("camera"); setPhase("loading");
    try {
      await loadModel();
      const opened = await openCamera(videoRef.current!, facing);
      if (!opened.ok) { setProblem(PROBLEM[opened.problem]); setPhase("idle"); return; }
      streamRef.current = opened.camera.stream; setPhase("ready");
    } catch { setProblem({ en: "The pose model could not load. Check your connection and try again.", ur: "Pose model load nahi ho saka. Connection check karke dobara koshish karein." }); setPhase("idle"); }
  };
  const record = async () => {
    stopRef.current = false;
    for (let i = countdown; i > 0 && !stopRef.current; i--) { setPhase("counting"); setCount(i); await new Promise((r) => setTimeout(r, 1000)); }
    if (stopRef.current) return;
    setPhase("recording"); setElapsed(0);
    await collect(seconds, true);
    finish("camera");
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null); setMode("video"); setPhase("loading");
    try {
      await loadModel();
      const v = videoRef.current!; v.src = URL.createObjectURL(file); v.muted = true; v.playsInline = true;
      await new Promise<void>((ok, no) => { v.onloadeddata = () => ok(); v.onerror = () => no(new Error("video")); });
      setPhase("playing"); setElapsed(0);
      await v.play();
      await collect(Math.min(v.duration || 30, 40), false);
      finish("video");
    } catch { stopAll(); setProblem({ en: "That video could not be read. Try an MP4 recorded on a phone.", ur: "Woh video parhi nahi ja saki. Phone par bani MP4 try karein." }); setPhase("idle"); }
  };
  const stop = () => { stopRef.current = true; if (phase === "recording" || phase === "playing") window.setTimeout(() => finish(mode), 50); else { stopAll(); setPhase("idle"); } };

  const busy = phase !== "idle";
  return (
    <section className="bl-cap" aria-label={tx({ en: "Camera", ur: "Camera" })}>
      <div className="bl-stage" data-on={busy}>
        <video ref={videoRef} playsInline muted className="bl-video" />
        <canvas ref={canvasRef} className="bl-over" aria-hidden="true" />
        {phase === "counting" && <div className="bl-count" aria-live="assertive">{count}</div>}
        {!busy && <p className="bl-hint">{tx(hint)}</p>}
        {phase === "loading" && <p className="bl-hint" aria-live="polite">{tx({ en: "Loading the pose model (first time only)…", ur: "Pose model load ho raha hai (sirf pehli baar)…" })}</p>}
      </div>
      {(phase === "recording" || phase === "playing") && (() => { const total = phase === "playing" ? (videoRef.current?.duration || seconds) : seconds; const pct = Math.min(100, Math.round((elapsed / total) * 100)); return <div className="bl-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>; })()}
      <div className="bl-actions">
        {phase === "idle" && <>
          <button type="button" className="bl-btn" onClick={startCamera}><Camera aria-hidden="true" /> {tx({ en: "Use camera", ur: "Camera istemal karein" })}</button>
          <label className="bl-btn bl-alt"><Upload aria-hidden="true" /> {tx({ en: "Upload a video", ur: "Video upload karein" })}<input type="file" accept="video/*" hidden onChange={(e) => onFile(e.target.files?.[0])} /></label>
        </>}
        {phase === "ready" && <button type="button" className="bl-btn" onClick={record}><Video aria-hidden="true" /> {tx({ en: `Start (${seconds} seconds)`, ur: `Shuru karein (${seconds} second)` })}</button>}
        {busy && phase !== "loading" && <button type="button" className="bl-btn bl-alt" onClick={stop}><Square aria-hidden="true" /> {tx({ en: "Stop", ur: "Rokein" })}</button>}
      </div>
      {problem && <p role="alert" className="bl-err">{tx(problem)}</p>}
      <p className="bl-privacy">{tx({ en: "The video is read on this device only. Nothing is uploaded or saved; only the body points are used.", ur: "Video sirf isi device par parhi jati hai. Kuch upload ya save nahi hota; sirf jism ke points istemal hote hain." })}</p>
    </section>
  );
}
