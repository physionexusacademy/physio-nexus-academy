"use client";

import Link from "next/link";
import { explorerHref } from "@/lib/anatomy-explorer/links";
import type { AreaId } from "@/lib/anatomy-explorer/areas";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Camera, ChevronLeft, ChevronRight, Crosshair, MapPin, Move, Ruler, Download, Image as ImageIcon, Loader2, RotateCcw, ScanSearch, Share2, SwitchCamera, Video, X } from "lucide-react";
import { Ur } from "@/components/Ur";
import { useLang } from "@/lib/lang";
import { LENS_BY_ID, LENS_REGIONS, VIEWS, type LensRegion } from "@/lib/anatomy-lens/lens-regions";
import { describe } from "@/lib/anatomy-lens/descriptions";
import { CONDITION_TITLES } from "@/lib/anatomy-lens/condition-titles";
import type { Layer, LabelSpot, LensEngine, ModelIndex, Pixel, Side, V3 } from "@/components/anatomy-lens/engine";
import type { Across, Cand, Chain, Pair } from "@/components/anatomy-lens/auto-part";
import { placeOnRig } from "@/components/anatomy-lens/place-rig";
import { cmPerPx, confidenceLevel, sortNear, validationCsv, type ConfLevel, type Near, type ValRow } from "@/components/anatomy-lens/clinical";
import { ConfBadge, PainPanel, ValPanel, type Pain, type ValState } from "./ClinicalPanels";
import { openCamera, closeCamera } from "@/lib/formcheck/browser/camera";
import { reloadIfPolicyBlocksCamera } from "@/lib/formcheck/browser/policy-reload";
import "./anatomy-lens.css";

const MODELS = "/anatomy-lens/models/";
const LAYER_NAME: Record<Layer, { en: string; ur: string }> = {
  bones: { en: "Bones", ur: "Haddiyan" },
  ligaments: { en: "Ligaments & tendons", ur: "Ligaments aur tendons" },
  muscles: { en: "Muscles", ur: "Muscles" },
  nerves: { en: "Nerves & arteries", ur: "Nerves aur nasen" },
};
const LAYERS: Layer[] = ["bones", "ligaments", "muscles", "nerves"];
const viewText = (regionId: string, view: string, ur: boolean) => {
  const hand = regionId === "wrist-hand";
  const t = { front: hand ? ["palm side", "hatheli ki taraf"] : ["front", "saamne se"], back: hand ? ["back of the hand", "hath ki pusht"] : ["back", "peeche se"], left: ["left side", "left side"], right: ["right side", "right side"] }[view] ?? ["", ""];
  return ur ? t[1] : t[0];
};
const TYPE_NAME: Record<string, { en: string; ur: string }> = {
  bone: { en: "Bone", ur: "Haddi" }, muscle: { en: "Muscle", ur: "Muscle" }, ligament: { en: "Ligament", ur: "Ligament" }, tendon: { en: "Tendon", ur: "Tendon" },
  joint: { en: "Disc", ur: "Disc" }, nerve: { en: "Nerve", ur: "Nerve" }, vessel: { en: "Artery", ur: "Nas (artery)" },
};
const CREDIT = "Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0), adapted by Physio Nexus Academy.";

type Info = { k: string; l: string; t: string };
type PlacedLabel = { spot: LabelSpot; x: number; y: number; side: "left" | "right"; w: number };

let indexPromise: Promise<ModelIndex> | null = null;
const loadIndex = () => (indexPromise ??= fetch(MODELS + "regions.json").then((r) => { if (!r.ok) throw new Error("index"); return r.json() as Promise<ModelIndex>; }).catch((e) => { indexPromise = null; throw e; }));

/** Spreads the labels down the left and right edges, nearest edge first, so none sits on another. */
function placeLabels(spots: LabelSpot[], W: number, H: number, measure: (t: string) => number): PlacedLabel[] {
  const out: PlacedLabel[] = [];
  spots = spots.filter((s) => s.cx >= 0 && s.cx <= W && s.cy >= 0 && s.cy <= H);   // a structure that lies outside the picture (the shoulder muscles of a hand-only photo) gets no label
  const gap = 25, top = 14, bottom = H - 14;
  const room = Math.max(1, Math.floor((bottom - top) / gap) + 1);
  for (const side of ["left", "right"] as const) {
    const mine = spots.filter((s) => (s.cx < W / 2) === (side === "left")).sort((a, b) => b.area - a.area).slice(0, room).sort((a, b) => a.cy - b.cy);
    const ys = mine.map((s) => Math.max(top, Math.min(bottom, s.cy)));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);        // push down so none touch
    for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? bottom : ys[i + 1] - gap);   // then back up from the bottom edge
    mine.forEach((s, i) => {
      const w = Math.min(W * 0.46, measure(s.l) + 16);
      out.push({ spot: s, y: Math.max(top, ys[i]), x: side === "left" ? 6 : W - 6 - w, side, w });
    });
  }
  return out;
}

export default function AnatomyLens() {
  const [lang] = useLang();
  const ur = lang === "ur";
  const [regionId, setRegionId] = useState<string | null>(null);   // nothing is loaded until a part is chosen
  const region = regionId ? LENS_BY_ID[regionId] : null;
  const [side, setSide] = useState<Side>("left");
  const [viewId, setViewId] = useState<string>("front");
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [layers, setLayers] = useState<Set<Layer>>(new Set(["bones", "muscles"]));
  const [opacity, setOpacity] = useState(0.92);
  const [labelsOn, setLabelsOn] = useState(true);
  const [photo, setPhoto] = useState<{ url: string; w: number; h: number } | null>(null);
  const [box, setBox] = useState({ W: 360, H: 450 });
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [step, setStep] = useState<0 | 1 | 2>(0);            // 0: not lining up, 1: tap the first point, 2: tap the second
  const [first, setFirst] = useState<Pixel | null>(null);
  const [labels, setLabels] = useState<PlacedLabel[]>([]);
  const [info, setInfo] = useState<Info | null>(null);
  const [note, setNote] = useState<string>("");
  const [busy, setBusy] = useState<"" | "pose" | "save">("");
  const [available, setAvailable] = useState<Record<Layer, boolean>>({ bones: true, ligaments: true, muscles: true, nerves: false });
  const [canShare, setCanShare] = useState(false);
  const [live, setLive] = useState(false);                       // the camera is open and the part is found by itself
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [liveDim, setLiveDim] = useState<{ w: number; h: number } | null>(null);
  const [liveMsg, setLiveMsg] = useState("");
  const [seen, setSeen] = useState<{ regionId: string; side: Side }[]>([]);   // the other parts the camera sees right now
  const [count, setCount] = useState(0);                         // the auto-capture count-down (3, 2, 1), 0 when none
  const [autoCap, setAutoCap] = useState(true);
  const [locked, setLocked] = useState(true);                // while the camera is searching, no anatomy is drawn over the picture
  const [guide, setGuide] = useState<Pixel[][]>([]);            // the joints the camera has found, drawn over the picture so the person can see what it sees
  const [adjust, setAdjust] = useState<Chain | null>(null);   // the joints of the limb line, as dots the person can drag onto the real joints
  const [bodyMode, setBodyMode] = useState(true);            // the live camera draws every part of the body it finds at once (head, trunk, arms, legs)
  const bodyRef = useRef<import("@/components/anatomy-lens/body-rigs").BodyRigs | null>(null);
  const [painMode, setPainMode] = useState(false);              // tap the painful spot: the structures under it and within its zone are listed
  const [painCm, setPainCm] = useState(3);
  const [pain, setPain] = useState<Pain | null>(null);
  const [fitConf, setFitConf] = useState<ConfLevel | null>(null);   // how sure the camera is of the fit
  const [val, setVal] = useState<ValState | null>(null);          // the accuracy check for a study
  const [flip, setFlip] = useState(false);                       // the left and right of what the camera found, swapped

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const keepPlacement = useRef(false);
  const pendingFit = useRef<{ regionId: string; side: Side; pairs: Pair[]; across?: Across; chain?: Chain } | null>(null);
  const liveState = useRef({ regionId: null as string | null, side: "left" as Side, view: "front", status: "idle" as string, box: { W: 360, H: 450 }, autoCap: true, flip: false, bodyMode: true, layers: new Set<Layer>() });
  const hold = useRef(0);
  const captureRef = useRef<() => void>(() => {});
  const engineRef = useRef<LensEngine | null>(null);
  const measureRef = useRef<CanvasRenderingContext2D | null>(null);
  const pointers = useRef(new Map<number, Pixel>());
  const gesture = useRef<{ moved: boolean; t0: number; dist0: number; ang0: number; scale0: number; roll0: number; tx0: number; ty0: number; mid0: Pixel } | null>(null);
  const alive = useRef(true);

  // Arriving by an in-app link keeps the previous page's Permissions-Policy (camera off): load this page as its own document once (see permission.ts).
  useEffect(() => { reloadIfPolicyBlocksCamera(); }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; engineRef.current?.dispose(); engineRef.current = null; }; }, []);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && typeof navigator.canShare === "function"); }, []);
  // the photo lives only in this page's memory: it is never uploaded, and it is let go when replaced or when the page closes
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  /* ---- the size of the stage follows the photo's shape ---- */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const fit = () => {
      const width = Math.max(220, Math.min(el.clientWidth, 720));
      const dim = photo ? { w: photo.w, h: photo.h } : liveDim;
      const ratio = dim ? dim.h / dim.w : 1.25;
      const maxH = Math.max(280, (typeof window !== "undefined" ? window.innerHeight : 800) * 0.74);
      let W = width, H = W * ratio;
      if (H > maxH) { H = maxH; W = H / ratio; }
      setBox((b) => (Math.abs(b.W - W) < 1 && Math.abs(b.H - H) < 1 ? b : { W: Math.round(W), H: Math.round(H) }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [photo, liveDim, regionId]);

  liveState.current = { regionId, side, view: viewId, status, box, autoCap, flip, bodyMode, layers };

  /** The 3D picture must be exactly as big as the stage it lies on, or everything drawn on it is stretched and shifted: made so whenever the engine is used. */
  const syncSize = (eng: LensEngine) => {
    const b = liveState.current.box;
    if (eng.W !== b.W || eng.H !== b.H) eng.setSize(b.W, b.H);
  };

  /** the whole-body drawing is let go and the single part shows again */
  const leaveBody = () => {
    if (!bodyRef.current) return;
    bodyRef.current.dispose(); bodyRef.current = null;
    engineRef.current?.setVisible(true);
    engineRef.current?.renderNow();
  };

  const recompute = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !labelsOn) { setLabels([]); return; }
    const order: Layer[] = ["nerves", "muscles", "ligaments", "bones"];
    const src: { has: (l: Layer) => boolean; labelSpots: (l: Layer, n: number) => LabelSpot[] } = bodyRef.current ?? eng;
    const top = order.find((l) => layers.has(l) && src.has(l));
    if (!top) { setLabels([]); return; }
    measureRef.current ??= document.createElement("canvas").getContext("2d");
    const g = measureRef.current;
    if (g) g.font = "700 12px system-ui, sans-serif";
    setLabels(placeLabels(src.labelSpots(top, bodyRef.current ? 10 : 8), eng.W, eng.H, (t) => g?.measureText(t).width ?? t.length * 7));
  }, [labelsOn, layers]);
  const recomputeRef = useRef(recompute);
  recomputeRef.current = recompute;
  const schedule = useRef(0);
  const later = useCallback(() => { cancelAnimationFrame(schedule.current); schedule.current = requestAnimationFrame(() => recomputeRef.current()); }, []);

  /* ---- the engine: made once the first time it is needed, loaded again for each part and side ---- */
  const ensureEngine = useCallback(async () => {
    if (engineRef.current) return engineRef.current;
    const { LensEngine: Engine } = await import("@/components/anatomy-lens/engine");
    if (!alive.current || !canvasRef.current) throw new Error("gone");
    const eng = new Engine(canvasRef.current, liveState.current.box.W, liveState.current.box.H);   // the stage's size NOW (the one in this closure can be an older one)
    engineRef.current = eng;
    canvasRef.current.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); if (alive.current) setStatus("error"); });
    return eng;
  }, []);

  useEffect(() => {
    if (!region) return;
    let cancelled = false;
    (async () => {
      setStatus("loading"); setInfo(null); setLabels([]); setStep(0); setFirst(null);
      try {
        const [eng, index] = await Promise.all([ensureEngine(), loadIndex()]);
        if (cancelled) return;
        syncSize(eng);
        await eng.load(index, region.model, side, MODELS);
        const { schematicFor } = await import("@/components/anatomy-lens/schematic");
        eng.addSchematic(schematicFor(region.model, side, index.points.left, index.points.right, index.points.mid));
        if (cancelled) return;
        const view = VIEWS.find((v) => v.id === viewId) ?? VIEWS[0];
        eng.setView(view.yaw, view.pitch);
        setAvailable({ bones: eng.has("bones"), ligaments: eng.has("ligaments"), muscles: eng.has("muscles"), nerves: eng.has("nerves") });
        eng.setLayers(layers);
        eng.fitToView();
        points.current = index;
        const pend = pendingFit.current;
        if (pend && pend.regionId === region.id && pend.side === side) { pendingFit.current = null; placePairs(side, pend.pairs, pend.across, pend.chain); }
        setStatus("ready");
        later();
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => { cancelled = true; };
    // the model is reloaded only when the part or the side changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionId, side]);

  // the stage was resized (or the photo changed): the engine follows and keeps the anatomy in the same place on the picture
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || (eng.W === box.W && eng.H === box.H)) return;
    const rx = box.W / eng.W, ry = box.H / eng.H;
    const { tx, ty, scale } = eng;
    eng.setSize(box.W, box.H);
    eng.setPlacement({ tx: tx * rx, ty: ty * ry, scale: scale * rx });
    eng.renderNow();
    later();
  }, [box, later]);

  useEffect(() => { if (keepPlacement.current) { keepPlacement.current = false; later(); return; } engineRef.current?.fitToView(); later(); }, [photo, later]);
  useEffect(() => { setAdjust(null); }, [photo, regionId, side, live]);
  useEffect(() => { engineRef.current?.setLayers(layers); bodyRef.current?.setLayers(layers); later(); }, [layers, later, labelsOn]);
  useEffect(() => { const v = VIEWS.find((x) => x.id === viewId); if (v) { setYaw(v.yaw); setPitch(v.pitch); } }, [viewId]);
  useEffect(() => { engineRef.current?.setView(yaw, pitch); later(); }, [yaw, pitch, later]);
  useEffect(() => { engineRef.current?.setHighlight(info?.k ?? null); bodyRef.current?.setHighlight(info?.k ?? null); }, [info]);

  const pickRegion = (id: string) => {
    const r = LENS_BY_ID[id];
    leaveBody();
    setRegionId(id);
    const v = VIEWS.find((x) => x.yaw === r.view && x.pitch === 0) ?? VIEWS[0];
    setViewId(v.id);
    setNote("");
  };

  /* ---- lining the anatomy up with the photo ---- */
  const points = useRef<ModelIndex | null>(null);
  const modelPoint = async (spec: string): Promise<V3> => {
    const index = points.current ?? (points.current = await loadIndex());
    const [group, key] = spec.includes(".") ? spec.split(".") : [side, spec];
    return (index.points as Record<string, Record<string, V3>>)[group][key];
  };
  /** lines the anatomy up with the points found in the picture, at once (the model's points are already loaded): used by the live camera, many times a second */
  const lastPlaced = useRef<{ sd: Side; pairs: Pair[]; across?: Across; chain?: Chain } | null>(null);
  const placePairs = (sd: Side, pairs: Pair[], across?: Across, chain?: Chain) => {
    const eng = engineRef.current, idx = points.current;
    if (!eng || !idx) return;
    lastPlaced.current = { sd, pairs, across, chain };
    syncSize(eng);
    const done = placeOnRig(eng, idx, sd, pairs, across, chain);
    if (!done.placed) return;
    canvasRef.current?.setAttribute("data-warp", done.warp ? done.warp.map((k) => k.toFixed(2)).join(",") : "off");
    if (done.across !== null) canvasRef.current?.setAttribute("data-across", done.across.toFixed(2));   // how much wider (>1) or slimmer (<1) than the standard model
    eng.renderNow();
  };
  const applyTaps = async (a: Pixel, b: Pixel) => {
    const eng = engineRef.current;
    if (!eng || !region) return;
    const [pa, pb] = [await modelPoint(region.taps[0].point), await modelPoint(region.taps[1].point)];
    eng.fitTwoPoints(pa, pb, a, b);
    setFitConf(null); setPain(null);
    eng.renderNow();
    later();
  };
  const stagePoint = (e: { clientX: number; clientY: number }): Pixel => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * box.W, y: ((e.clientY - r.top) / r.height) * box.H };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    engineRef.current?.setQuality(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, stagePoint(e));
    const eng = engineRef.current;
    if (!eng) return;
    const pts = [...pointers.current.values()];
    const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
    gesture.current = { moved: false, t0: performance.now(), dist0: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0, ang0: pts.length > 1 ? Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) : 0, scale0: eng.scale, roll0: eng.roll, tx0: eng.tx, ty0: eng.ty, mid0: mid };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current, eng = engineRef.current;
    if (!g || !eng || !pointers.current.has(e.pointerId) || step || live || bodyRef.current || painMode || val) return;
    pointers.current.set(e.pointerId, stagePoint(e));
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      const dx = pts[0].x - g.mid0.x, dy = pts[0].y - g.mid0.y;
      if (Math.hypot(dx, dy) > 5) g.moved = true;
      if (g.moved) eng.setPlacement({ tx: g.tx0 + dx, ty: g.ty0 + dy });
    } else if (pts.length > 1 && g.dist0 > 0) {
      g.moved = true;
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const k = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / g.dist0;
      const dAng = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) - g.ang0;
      // scale and roll about the first midpoint, then follow the midpoint's movement
      const cx = g.mid0.x - g.tx0, cy = g.mid0.y - g.ty0;
      const cos = Math.cos(dAng), sin = Math.sin(dAng);
      const nx = (cx * cos - cy * sin) * k, ny = (cx * sin + cy * cos) * k;
      eng.setPlacement({ scale: g.scale0 * k, roll: g.roll0 + dAng, tx: mid.x - nx, ty: mid.y - ny });
    }
    later();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const p = stagePoint(e);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      engineRef.current?.setQuality(false);
      gesture.current = null;
      if (g && !g.moved && performance.now() - g.t0 < 450) onTap(p);
      later();
    }
  };
  const onTap = (p: Pixel) => {
    if (step === 1) { setFirst(p); setStep(2); return; }
    if (step === 2 && first) { setStep(0); void applyTaps(first, p); setFirst(null); setNote(""); return; }
    if (val) { valTap(p); return; }
    if (painMode) { markPain(p); return; }
    const hit = (bodyRef.current ?? engineRef.current)?.pick(p);
    setInfo(hit ? { k: hit.k, l: hit.l, t: hit.t } : null);
  };

  /* ---- for the clinician: the structures at a marked spot ---- */
  const markPain = (p: Pixel) => {
    const src = bodyRef.current ?? engineRef.current;
    const ppm = bodyRef.current ? bodyRef.current.pixelsPerMetre : engineRef.current?.pixelsPerMetre;
    if (!src || !ppm) return;
    const R = Math.max(10, (painCm / 100) * ppm);            // the zone: the error of the fit, in cm, as pixels of the part's own size
    const { under, near } = sortNear(src.structuresNear(p, R), R);
    setPain({ x: p.x, y: p.y, R, cm: painCm, under, near });
    setInfo(null);
  };
  const pickNear = (n: Near) => setInfo({ k: n.k, l: n.l, t: n.t });

  /* ---- for a study: the accuracy check (where the anatomy puts a landmark against where it really is) ---- */
  const landmarkNames = useMemo(() => {
    const pts = points.current?.points;
    if (!pts) return [] as string[];
    return [...Object.keys(pts[side] ?? {}), ...Object.keys(pts.mid ?? {}).map((k) => "mid." + k)];
  // the index is loaded once the part is ready
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, side, regionId]);
  const predicted = (name: string): Pixel | null => {
    const eng = engineRef.current, pts = points.current?.points;
    if (!eng || !pts) return null;
    const [group, key] = name.includes(".") ? name.split(".") : [side, name];
    const v = (pts as Record<string, Record<string, V3>>)[group]?.[key];
    return v ? eng.pointToPixel(v) : null;
  };
  const openVal = () => {
    const ppm = engineRef.current?.pixelsPerMetre;
    setVal({ participant: "", cmPerPx: ppm ? 100 / ppm : 0, scaleSource: ppm ? "model" : "", landmark: landmarkNames[0] ?? "wrist", rows: [], scaleTaps: [], waitingCm: false, scaling: false });
    setPainMode(false); setPain(null); setInfo(null);
  };
  const valTap = (p: Pixel) => {
    if (!val) return;
    if (val.scaling) {
      const taps = [...val.scaleTaps, p];
      setVal({ ...val, scaleTaps: taps, scaling: taps.length < 2, waitingCm: taps.length === 2 });
      return;
    }
    const pred = predicted(val.landmark);
    if (!pred) return;
    const row: ValRow = { participant: val.participant || "P000", region: regionId ?? "", side, view: viewId, landmark: val.landmark, predX: pred.x, predY: pred.y, trueX: p.x, trueY: p.y, cmPerPx: val.cmPerPx };
    setVal({ ...val, rows: [...val.rows, row] });
  };
  const valCsv = () => {
    if (!val) return;
    const blob = new Blob([validationCsv(val.rows)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `PNA-anatomy-accuracy-${val.participant || "P000"}.csv`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const valCm = (cm: number) => {
    if (!val || val.scaleTaps.length < 2) return;
    const k = cmPerPx(val.scaleTaps[0], val.scaleTaps[1], cm);
    if (k > 0) setVal({ ...val, cmPerPx: k, scaleSource: "ruler", scaleTaps: [], waitingCm: false, scaling: false });
  };
  const onWheel = (e: React.WheelEvent) => {
    const eng = engineRef.current;
    if (!eng || step || live || bodyRef.current || painMode || val) return;
    const p = stagePoint(e);
    const k = Math.exp(-e.deltaY * 0.0012);
    eng.setPlacement({ scale: eng.scale * k, tx: p.x - (p.x - eng.tx) * k, ty: p.y - (p.y - eng.ty) * k });
    later();
  };

  /* ---- correcting the joints by hand: the dots of the limb line can be dragged onto the real joints ---- */
  const startAdjust = () => {
    const ch = lastPlaced.current?.chain;
    if (ch) setAdjust({ ...ch, nodes: ch.nodes.map((n) => ({ ...n, px: { ...n.px } })) });
  };
  const dragNode = (i: number, e: React.PointerEvent) => {
    if (!adjust || !lastPlaced.current) return;
    const p = stagePoint(e);
    const nodes = adjust.nodes.map((n, j) => (j === i ? { ...n, px: { x: Math.max(0, Math.min(box.W, p.x)), y: Math.max(0, Math.min(box.H, p.y)) } } : n));
    const next: Chain = { ...adjust, nodes, centers: undefined };   // the silhouette middle was read for the old place of the joint
    setAdjust(next);
    const lp = lastPlaced.current;
    placePairs(lp.sd, lp.pairs, lp.across, next);
    later();
  };

  /** Finds the part of the body in the photo by itself (the pose and hand models, on this phone), chooses that part and lines the anatomy up with it. */
  const autoFit = async () => {
    const img = imgRef.current;
    if (!img || !photo) { setNote(ur ? "Pehle photo lagayein." : "Add a photo first."); return; }
    leaveBody();
    setBusy("pose"); setNote(ur ? "Aap ke jism ko dhoond raha hai… (pehli baar model download hota hai)" : "Looking for your body… (the first time it downloads the models)");
    let cands: Cand[] = [];
    let failed = false;
    try {
      const { LiveDetector } = await import("@/components/anatomy-lens/live-detect");
      const det = await LiveDetector.create("full");
      try {
        const scale = Math.min(1, 1024 / Math.max(photo.w, photo.h));
        const c = document.createElement("canvas");
        c.width = Math.round(photo.w * scale); c.height = Math.round(photo.h * scale);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        const bx = liveState.current.box;
        cands = det.detect(c, bx.W, bx.H, true);
      } finally { det.close(); }
    } catch { failed = true; }
    if (!alive.current) return;
    setBusy("");
    const best = cands[0];
    if (!best) { setNote(failed ? (ur ? "Body-finder is phone par shuru nahi ho saka. Do tap istemal karein." : "The body-finder could not start on this phone. Use the two taps instead.") : (ur ? "Is photo mein koi hissa nahi mila. Do tap istemal karein." : "No part of the body was found in this photo. Use the two taps instead.")); return; }
    chooseCand(best);
    setFitConf(confidenceLevel(best.conf));
    setNote(ur ? `${LENS_BY_ID[best.regionId].name.ur} mila aur lag gaya. Zarurat ho to ungli se khiskayein ya do ungliyon se bara chhota karein.` : `Found: ${LENS_BY_ID[best.regionId].name.en}. Drag it, or pinch to resize, if it needs a nudge.`);
  };

  /** A hand seen from the other face is the other hand's silhouette: "turn over" swaps the side and the palm/back together; for the rest it only swaps left and right. */
  const turned = (c: Cand, flipped: boolean): Cand => {
    if (!flipped) return c;
    const other = (x: Side): Side => (x === "left" ? "right" : "left");
    if (c.regionId === "wrist-hand") return { ...c, side: other(c.side), view: c.view === "front" ? "back" : "front" };
    return LENS_BY_ID[c.regionId].sided ? { ...c, side: other(c.side) } : c;
  };

  /** Makes the found part the chosen part (loading its anatomy if it is another one), turns the anatomy to the side that faces the camera, and lines it up with the found points. */
  const chooseCand = (c0: Cand) => {
    const c = turned(c0, liveState.current.flip);
    const r = LENS_BY_ID[c.regionId];
    const sd: Side = r.sided ? c.side : side;
    setViewId(c.view);
    if (r.id === regionId && sd === side && status === "ready") { placePairs(sd, c.pairs, c.across, c.chain); later(); return; }
    pendingFit.current = { regionId: r.id, side: sd, pairs: c.pairs, across: c.across, chain: c.chain };
    setRegionId(r.id); if (r.sided) setSide(sd);
  };

  /* ---- the live camera: finds the part by itself, lines the anatomy up with it, and takes the picture ---- */
  useEffect(() => {
    if (!live) return;
    let stop = false, timer = 0;
    let stream: MediaStream | null = null;
    let det: { detect: (s: HTMLVideoElement, W: number, H: number) => Cand[]; close: () => void } | null = null;
    setLiveMsg(ur ? "Camera shuru ho raha hai aur models load ho rahe hain…" : "Starting the camera and loading the models…");
    (async () => {
      const v = videoRef.current;
      if (!v) return;
      const opened = await openCamera(v, facing);
      if (stop) { closeCamera(v, opened.ok ? opened.camera.stream : null); return; }
      if (!opened.ok && opened.problem === "policy" && reloadIfPolicyBlocksCamera()) return;   // arrived by an in-app link that kept the previous page's policy (camera off): load this page as its own document
      if (!opened.ok) { setLive(false); setNote(ur ? "Camera nahi khul saka. Browser mein camera ki ijazat dein, ya photo chunein." : "The camera could not open. Allow the camera in your browser, or choose a photo instead."); return; }
      stream = opened.camera.stream;
      setLiveDim({ w: opened.camera.width, h: opened.camera.height });
      let detector;
      let bodyMod: typeof import("@/components/anatomy-lens/body-rigs");
      try {
        const { LiveDetector } = await import("@/components/anatomy-lens/live-detect");
        detector = await LiveDetector.create("lite");
        bodyMod = await import("@/components/anatomy-lens/body-rigs");
        points.current ??= await loadIndex();
      } catch { if (!stop) { setLive(false); setNote(ur ? "Body-finder is phone par shuru nahi ho saka. Photo chunein ya do tap istemal karein." : "The body-finder could not start on this phone. Choose a photo or use the two taps."); } closeCamera(v, stream); return; }
      if (stop) { detector.close(); closeCamera(v, stream); return; }
      det = detector;
      engineRef.current?.setQuality(true);
      let voteKey = "", votes = 0, miss = 0, smooth: Pair[] | null = null, smoothAcross: Across | undefined, smoothChain: Chain | undefined, smoothKey = "", lockSince = 0, countFrom = 0, shownKey = "", viewVote = "", viewVotes = 0;
      const cutCount = () => { lockSince = 0; countFrom = 0; setCount(0); };
      setLocked(false);
      let labelAt = 0, bmiss = 0, labelAtB = 0;
      const PART_NAME: Record<string, [string, string]> = { trunk: ["trunk", "seena/peeth"], head: ["head", "sar"], "arm-left": ["left arm", "left bazu"], "arm-right": ["right arm", "right bazu"], "leg-left": ["left leg", "left taang"], "leg-right": ["right leg", "right taang"] };
      /** the whole-body view: every part the camera finds is drawn at once, each lined up with its own part of the person; returns true when this handled the picture */
      const bodyStep = (cands: Cand[], now: number, L: typeof liveState.current): boolean => {
        const eng0 = engineRef.current;
        if (!eng0 || L.status !== "ready" || !points.current) return true;      // the stage is still loading
        if (!bodyRef.current) { bodyRef.current = new bodyMod.BodyRigs(eng0.core, points.current, MODELS, L.layers); eng0.setVisible(false); }
        const parts = bodyMod.partsOf(cands);
        const drawn = bodyRef.current.update(parts, now);
        if (drawn.length) {
          bmiss = 0; setLocked(true);
          if (now - labelAtB > 350) {
            labelAtB = now; later();
            setGuide(parts.map((p) => (p.chain ? p.chain.nodes.map((n) => n.px) : p.pairs.map((q) => q.px))));
            const b = bodyRef.current;
            setAvailable({ bones: true, muscles: true, ligaments: b.has("ligaments"), nerves: b.has("nerves") });
            setFitConf(confidenceLevel(Math.min(...parts.filter((p) => drawn.includes(p.key)).map((p) => p.conf))));
          }
          const names = drawn.map((k) => PART_NAME[k][ur ? 1 : 0]).join(", ");
          setLiveMsg(bodyRef.current.loading ? (ur ? `Hisse load ho rahe hain… (${names})` : `Loading parts… (${names})`) : (ur ? `Mil gaye: ${names}` : `Found: ${names}`));
          if (!lockSince) lockSince = now;
          if (L.autoCap && !countFrom && now - lockSince > 1800) countFrom = now;
          if (countFrom) {
            const left = 3 - Math.floor((now - countFrom) / 1000);
            if (left <= 0) { cutCount(); captureRef.current(); return true; }
            setCount((c) => (c === left ? c : left));
          }
        } else if (++bmiss > 12) {
          setLocked(false); setGuide([]); cutCount();
          setLiveMsg(ur ? "Jism ka hissa dhoond raha hai… jism ya hath camera ke saamne laayein, roshni theek ho, aur joint ke oopar neeche ka hissa bhi nazar aaye (jaise poora bazu ya poori taang)." : "Looking for a part of the body… bring your body or a hand into view, in good light, with the joint above and below the part in the picture (for example the whole arm or leg).");
        }
        return true;
      };
      const tick = () => {
        if (stop) return;
        const L = liveState.current;
        if (v.readyState >= 2 && !document.hidden) {
          const cands = detector.detect(v, L.box.W, L.box.H).map((c) => turned(c, L.flip));
          const now = performance.now();
          if (L.bodyMode && bodyStep(cands, now, L)) { timer = window.setTimeout(tick, 70); return; }
          if (bodyRef.current) { bodyRef.current.dispose(); bodyRef.current = null; engineRef.current?.setVisible(true); }   // switched back to one part at a time
          const best = cands[0];
          if (!best) {
            if (++miss > 12) { setLocked(false); setGuide([]); setLiveMsg(ur ? "Jism ka hissa dhoond raha hai… hath ya jism camera ke saamne laayein. Roshni theek ho, aur joint ke oopar neeche ka hissa bhi nazar aaye (jaise poora bazu)." : "Looking for a part of the body… bring a hand or your body into view, in good light, with the joint above and below the part in the picture (for example the whole arm)."); cutCount(); if (shownKey) { shownKey = ""; setSeen([]); } }
          } else {
            miss = 0;
            const key = best.regionId + ":" + (LENS_BY_ID[best.regionId].sided ? best.side : "");
            if (key === voteKey) votes++; else { voteKey = key; votes = 1; }
            const curKey = (L.regionId ?? "") + ":" + (L.regionId && LENS_BY_ID[L.regionId].sided ? L.side : "");
            if (votes >= 4 && key !== curKey && L.status !== "loading" && now > hold.current) {
              cutCount(); smooth = null;
              const r = LENS_BY_ID[best.regionId];
              pendingFit.current = { regionId: r.id, side: r.sided ? best.side : L.side, pairs: best.pairs, across: best.across, chain: best.chain };
              setRegionId(r.id); if (r.sided) setSide(best.side);
              setViewId(best.view);
            } else if (L.regionId && L.status === "ready") {
              const r = LENS_BY_ID[L.regionId];
              const mine = cands.find((c) => c.regionId === r.id && (!r.sided || c.side === L.side));
              if (mine) {
                // the face that is toward the camera (front or back, or a side): changed only when four pictures in a row agree
                if (mine.view === viewVote) viewVotes++; else { viewVote = mine.view; viewVotes = 1; }
                if (viewVotes >= 4 && mine.view !== L.view) { setViewId(mine.view); viewVotes = 0; }
                const k = r.id + L.side + mine.pairs.length;
                if (!smooth || smoothKey !== k) { smooth = mine.pairs; smoothKey = k; smoothAcross = mine.across; smoothChain = mine.chain; }
                else { const prev: Pair[] = smooth; smooth = mine.pairs.map((p, i) => ({ ...p, px: { x: prev[i].px.x + (p.px.x - prev[i].px.x) * 0.5, y: prev[i].px.y + (p.px.y - prev[i].px.y) * 0.5 } })); }
                if (smoothAcross && mine.across && smoothAcross !== mine.across) {   // the widths are averaged too, so the anatomy does not breathe from picture to picture
                  const mix = (o: number | undefined, n: number | undefined) => (n === undefined ? o : o === undefined ? n : o + (n - o) * 0.3);
                  const prevA: Across = smoothAcross;
                  smoothAcross = { axis: mine.across.axis, envelope: mix(prevA.envelope, mine.across.envelope), joints: mine.across.joints?.map((j, i) => ({ ...j, img: mix(prevA.joints?.[i]?.img, j.img) ?? j.img })) };
                }
                if (mine.chain) {   // the joints and the widths are averaged over a few pictures, so the limb does not tremble
                  const pc = smoothChain;
                  smoothChain = pc && pc.nodes.length === mine.chain.nodes.length && pc.nodes.every((n, i) => n.point === mine.chain!.nodes[i].point)
                    ? { nodes: mine.chain.nodes.map((n, i) => ({ point: n.point, px: { x: pc.nodes[i].px.x + (n.px.x - pc.nodes[i].px.x) * 0.5, y: pc.nodes[i].px.y + (n.px.y - pc.nodes[i].px.y) * 0.5 } })), widths: mine.chain.widths?.map((w, i) => (w === undefined ? pc.widths?.[i] : pc.widths?.[i] === undefined ? w : pc.widths[i]! + (w - pc.widths[i]!) * 0.3)), centers: mine.chain.centers?.map((c, i) => (c === undefined ? pc.centers?.[i] : pc.centers?.[i] === undefined ? c : { x: pc.centers[i]!.x + (c.x - pc.centers[i]!.x) * 0.4, y: pc.centers[i]!.y + (c.y - pc.centers[i]!.y) * 0.4 })), guessed: mine.chain.guessed }
                    : mine.chain;
                } else smoothChain = undefined;
                placePairs(L.side, smooth, smoothAcross, smoothChain);
                setLocked(true);
                if (now - labelAt > 350) { labelAt = now; later(); setFitConf(confidenceLevel(mine.conf)); setGuide([smoothChain ? smoothChain.nodes.map((n) => n.px) : smooth.map((p) => p.px)]); }
                setLiveMsg(ur ? `${r.name.ur}${r.sided ? (L.side === "left" ? " (left)" : " (right)") : ""}: ${viewText(r.id, mine.view, true)}` : `${r.name.en}${r.sided ? (L.side === "left" ? " (left)" : " (right)") : ""}: ${viewText(r.id, mine.view, false)}`);
                if (!lockSince) lockSince = now;
                if (L.autoCap && !countFrom && now - lockSince > 1500) countFrom = now;
                if (countFrom) {
                  const left = 3 - Math.floor((now - countFrom) / 1000);
                  if (left <= 0) { cutCount(); captureRef.current(); return; }
                  setCount((c) => (c === left ? c : left));
                }
              } else cutCount();
            }
            const others = cands.filter((c, i, a) => a.findIndex((d) => d.regionId === c.regionId && d.side === c.side) === i).slice(0, 4).map((c) => ({ regionId: c.regionId, side: c.side }));
            const sk = others.map((o) => o.regionId + o.side).join(",");
            if (sk !== shownKey) { shownKey = sk; setSeen(others); }
          }
        }
        timer = window.setTimeout(tick, 70);
      };
      tick();
    })();
    return () => { stop = true; window.clearTimeout(timer); det?.close(); closeCamera(videoRef.current, stream); engineRef.current?.setQuality(false); setCount(0); setSeen([]); setLocked(true); setGuide([]); };
    // the camera is opened again only when it is switched on or flipped between the back and the front
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, facing]);

  const startLive = () => { leaveBody(); setPhoto(null); setNote(""); setStep(0); setLive(true); if (!regionId) pickRegion("chest"); };
  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob((blob) => {
      if (!blob || !alive.current) return;
      const url = URL.createObjectURL(blob);
      keepPlacement.current = true;
      setPhoto((old) => { if (old) URL.revokeObjectURL(old.url); return { url, w: c.width, h: c.height }; });
      setLive(false); setCount(0);
      setNote(ur ? "Tasveer le li gayi, anatomy ke saath. Neeche se download ya share karein." : "Picture taken, with the anatomy on it. Save or share it below.");
    }, "image/jpeg", 0.92);
  };
  captureRef.current = capture;

  const onFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => { leaveBody(); setPhoto((old) => { if (old) URL.revokeObjectURL(old.url); return { url, w: img.naturalWidth, h: img.naturalHeight }; }); setNote(""); setStep(0); };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  /* ---- the picture to keep ---- */
  const makePicture = async (): Promise<Blob | null> => {
    const eng = engineRef.current;
    if (!eng) return null;
    const maxSide = 1600;
    const k = Math.min(maxSide / Math.max(box.W, box.H), photo ? Math.max(1, Math.min(photo.w, photo.h) / Math.min(box.W, box.H)) : 2);
    const W = Math.round(box.W * k), H = Math.round(box.H * k);
    const c = document.createElement("canvas");
    c.width = W; c.height = H + Math.round(28 * k * 0.8);
    const g = c.getContext("2d");
    if (!g) return null;
    if (photo && imgRef.current) g.drawImage(imgRef.current, 0, 0, W, H);
    else { const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, "#123b66"); grd.addColorStop(1, "#071a33"); g.fillStyle = grd; g.fillRect(0, 0, W, H); }
    eng.renderNow();
    g.globalAlpha = opacity; g.drawImage(eng.renderer.domElement, 0, 0, W, H); g.globalAlpha = 1;
    if (labelsOn) {
      g.font = `700 ${Math.round(12 * k)}px system-ui, sans-serif`; g.textBaseline = "middle";
      for (const l of labels) {
        const w = l.w * k, x = l.x * k, y = l.y * k;
        g.strokeStyle = "rgba(255,255,255,.92)"; g.lineWidth = 1.6 * k; g.beginPath();
        g.moveTo(l.spot.cx * k, l.spot.cy * k); g.lineTo(l.side === "left" ? x + w : x, y); g.stroke();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(l.spot.cx * k, l.spot.cy * k, 3.5 * k, 0, 7); g.fill();
        g.fillStyle = "rgba(8,24,48,.88)"; g.beginPath(); g.roundRect(x, y - 11 * k, w, 22 * k, 7 * k); g.fill();
        g.fillStyle = "#fff"; g.fillText(l.spot.l, x + 8 * k, y, w - 16 * k);
      }
    }
    if (pain) {   // the marked spot and its zone are part of the picture to keep
      g.strokeStyle = "#dc2626"; g.lineWidth = 2.2 * k; g.setLineDash([6 * k, 4 * k]); g.beginPath(); g.arc(pain.x * k, pain.y * k, pain.R * k, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#dc2626"; g.beginPath(); g.arc(pain.x * k, pain.y * k, 4 * k, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.font = `700 ${Math.round(11 * k)}px system-ui, sans-serif`; g.fillText(`±${pain.cm} cm`, pain.x * k + pain.R * k + 4 * k, pain.y * k);
    }
    g.fillStyle = "#071a33"; g.fillRect(0, H, W, c.height - H);
    g.fillStyle = "#cfe6ee"; g.font = `${Math.round(10.5 * k)}px system-ui, sans-serif`; g.textBaseline = "middle";
    g.fillText("PNA Anatomy Lens · standard anatomy, not your own body · " + CREDIT, 8 * k, H + (c.height - H) / 2, W - 16 * k);
    return new Promise((res) => c.toBlob((b) => res(b), "image/jpeg", 0.9));
  };
  const save = async (share: boolean) => {
    setBusy("save");
    try {
      const blob = await makePicture();
      if (!blob) return;
      const file = new File([blob], `PNA-Anatomy-Lens-${region?.id ?? "anatomy"}.jpg`, { type: "image/jpeg" });
      if (share && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "PNA Anatomy Lens" }); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch { /* sharing cancelled */ } finally { setBusy(""); }
  };

  const toggleLayer = (l: Layer) => setLayers((old) => { const n = new Set(old); if (n.has(l)) n.delete(l); else n.add(l); return n.size ? n : old; });
  const tourAt = info ? labels.findIndex((l) => l.spot.k === info.k) : -1;
  /** walks through the named structures of the part, one at a time, with what each one is */
  const tourStep = (d: 1 | -1) => {
    if (!labels.length) return;
    const i = tourAt < 0 ? (d === 1 ? 0 : labels.length - 1) : (tourAt + d + labels.length) % labels.length;
    const sp = labels[i].spot;
    setInfo({ k: sp.k, l: sp.l, t: sp.t });
  };
  const picked = useMemo(() => (info ? describe(info.k, info.t) : null), [info]);
  const prompt = region ? (step === 1 ? region.taps[0].say : step === 2 ? region.taps[1].say : null) : null;

  return (
    <div className="al-shell">
      <section className="al-card" aria-labelledby="al-s1">
        <h2 id="al-s1"><span className="al-num">1</span> <Ur en="Your photo" ur="Aap ki photo" /></h2>
        <p className="al-note"><Ur en="Take or choose a photo of the part you want to look at. The anatomy is drawn on top of it. The photo stays on your phone and is never uploaded." ur="Jis hisse ko dekhna hai us ki photo khinchein ya chunein. Anatomy usi ke upar draw hoti hai. Photo aap ke phone par rehti hai, upload nahi hoti." /></p>
        <div className="al-row">
          <label className="al-btn"><Camera aria-hidden="true" /> <Ur en="Take a photo" ur="Photo khinchein" /><input type="file" accept="image/*" capture="environment" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <label className="al-btn al-ghost"><ImageIcon aria-hidden="true" /> <Ur en="Choose a photo" ur="Photo chunein" /><input type="file" accept="image/*" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <button type="button" className="al-btn" onClick={startLive} disabled={live}><Video aria-hidden="true" /> <Ur en="Live camera (finds the part by itself)" ur="Live camera (hissa khud dhoondta hai)" /></button>
          {photo ? <button type="button" className="al-btn al-ghost" onClick={() => setPhoto(null)}><X aria-hidden="true" /> <Ur en="Remove photo" ur="Photo hatayein" /></button> : null}
        </div>
        {photo ? <div className="al-thumb-row"><img className="al-thumb" src={photo.url} alt="" /><span><Ur en="Photo added. Now choose the part of the body." ur="Photo lag gayi. Ab jism ka hissa chunein." /></span></div> : null}
      </section>

      <section className="al-card" aria-labelledby="al-s2">
        <h2 id="al-s2"><span className="al-num">2</span> <Ur en="Which part of the body?" ur="Jism ka kaunsa hissa?" /></h2>
        <div className="al-pick">
          <div className="al-map" role="group" aria-label={ur ? "Jism ka nakshaa: hissa chunein" : "Body map: choose a part"}>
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
            {LENS_REGIONS.flatMap((r) => r.spots.map((s, i) => {
              const name = ur ? (s.label?.ur ?? r.name.ur) : (s.label?.en ?? r.name.en);
              return (
                <button key={r.id + i} type="button" className="al-spot" data-on={regionId === r.id} data-side={s.side ?? (i === 0 ? "left" : "right")} style={{ left: `${s.x}%`, top: `${s.y}%` }} onClick={() => pickRegion(r.id)} aria-label={ur ? r.name.ur : r.name.en} aria-pressed={regionId === r.id}>
                  <span className="al-spot-name" aria-hidden="true">{name.split(" ")[0]}</span>
                </button>
              );
            }))}
          </div>
          <ul className="al-chips">
            {LENS_REGIONS.map((r) => (
              <li key={r.id}><button type="button" className="al-chip" data-on={regionId === r.id} aria-pressed={regionId === r.id} onClick={() => pickRegion(r.id)}><b>{ur ? r.name.ur : r.name.en}</b><span>{ur ? r.blurb.ur : r.blurb.en}</span></button></li>
            ))}
          </ul>
        </div>
      </section>

      {region ? (
      <section className="al-card" aria-labelledby="al-s3" data-pna-anatomy-region={region.id}>
        <h2 id="al-s3"><span className="al-num">3</span> {ur ? region.name.ur : region.name.en}</h2>

        <div className="al-controls">
          {region.sided ? (
            <div className="al-seg" role="group" aria-label={ur ? "Photo mein kaunsa side hai" : "Which side is in the photo"}>
              {(["left", "right"] as Side[]).map((s) => (
                <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s === "left" ? <Ur en="My left" ur="Mera left" /> : <Ur en="My right" ur="Mera right" />}</button>
              ))}
            </div>
          ) : null}
          <div className="al-seg" role="group" aria-label={ur ? "Kis taraf se dekha" : "Seen from"}>
            {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={viewId === v.id} onClick={() => setViewId(v.id)}>{ur ? v.name.ur : v.name.en}</button>)}
          </div>
        </div>

        <div ref={wrapRef} className="al-stage-wrap">
          <div className="al-stage" style={{ width: box.W, height: box.H }}>
            {live ? <video ref={videoRef} className="al-photo-img" playsInline muted aria-label={ur ? "Camera ki live tasveer" : "Live camera picture"} /> : photo ? <img ref={imgRef} className="al-photo-img" src={photo.url} alt={ur ? "Aap ki photo" : "Your photo"} draggable={false} /> : <div className="al-empty" aria-hidden="true" />}
            <canvas ref={canvasRef} className="al-canvas" style={{ opacity: live && !locked ? 0 : opacity }} aria-hidden="true" />
            <svg className="al-labels-svg" width={box.W} height={box.H} aria-hidden="true">
              {labelsOn && step === 0 && !val && !painMode && (!live || locked) ? labels.map((l) => (
                <g key={l.spot.k} data-on={info?.k === l.spot.k}>
                  <line x1={l.spot.cx} y1={l.spot.cy} x2={l.side === "left" ? l.x + l.w : l.x} y2={l.y} />
                  <circle cx={l.spot.cx} cy={l.spot.cy} r="3.5" />
                </g>
              )) : null}
              {live && guide.length ? <g className="al-guide">{guide.map((line, li) => <g key={li}>{line.length > 1 ? <polyline points={line.map((g) => `${g.x},${g.y}`).join(" ")} /> : null}{line.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r="4" />)}</g>)}</g> : null}
              {pain ? <g><circle cx={pain.x} cy={pain.y} r={pain.R} className="al-pain" /><circle cx={pain.x} cy={pain.y} r="4" className="al-pain-dot" /></g> : null}
              {val && !val.scaling && !val.waitingCm && predicted(val.landmark) ? <circle cx={predicted(val.landmark)!.x} cy={predicted(val.landmark)!.y} r="6" className="al-val-pred" /> : null}
              {val ? val.rows.map((r, i) => <g key={i}><line x1={r.predX} y1={r.predY} x2={r.trueX} y2={r.trueY} stroke="#f59e0b" strokeWidth="2" /><circle cx={r.trueX} cy={r.trueY} r="4" fill="#16a34a" /></g>) : null}
              {val ? val.scaleTaps.map((t, i) => <circle key={"s" + i} cx={t.x} cy={t.y} r="6" className="al-mark" />) : null}
              {first ? <circle cx={first.x} cy={first.y} r="9" className="al-mark" /> : null}
            </svg>
            <div className="al-labels">
              {labelsOn && step === 0 && !val && !painMode && (!live || locked) ? labels.map((l) => (
                <button key={l.spot.k} type="button" className="al-label" data-on={info?.k === l.spot.k} style={{ left: l.x, top: l.y, width: l.w }} onClick={() => setInfo({ k: l.spot.k, l: l.spot.l, t: l.spot.t })}>{l.spot.l}</button>
              )) : null}
            </div>
            {adjust && !live ? adjust.nodes.map((n, i) => (
              <div key={n.point} className="al-handle" style={{ left: n.px.x, top: n.px.y }} role="slider" aria-label={(ur ? "Joint: " : "Joint: ") + n.point} aria-valuenow={Math.round(n.px.x)} tabIndex={0}
                onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
                onPointerMove={(e) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) dragNode(i, e); }}>
                <span>{n.point}</span>
              </div>
            )) : null}
            <div className="al-hit" data-aligning={step > 0} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onWheel={onWheel} role="img" aria-label={ur ? "Photo aur uske upar anatomy" : "The photo with the anatomy drawn on it"} />
            {status === "loading" ? <div className="al-loading" role="status"><Loader2 aria-hidden="true" /> <Ur en="Loading the anatomy…" ur="Anatomy load ho rahi hai…" /></div> : null}
            {status === "error" ? <div className="al-loading" role="alert"><Ur en="The 3D anatomy could not start on this device." ur="3D anatomy is device par shuru nahi ho saki." /></div> : null}
            {prompt ? <div className="al-prompt" role="status"><b>{step}/2</b> {ur ? prompt.ur : prompt.en}</div> : null}
            {val && (val.scaling || val.waitingCm) ? <div className="al-prompt" role="status"><b>{Math.min(2, val.scaleTaps.length + 1)}/2</b> {val.waitingCm ? (ur ? "Ab neeche lambai (cm) likhein" : "Now enter the length (cm) below") : (ur ? "Jaani hui lambai ka sira tap karein" : "Tap an end of the known length")}</div> : null}
            {painMode && !pain && !live ? <div className="al-prompt" role="status">{ur ? "Dard wali jagah par tap karein" : "Tap the painful spot"}</div> : null}
            {live && !prompt ? <div className="al-prompt" role="status">{count > 0 ? <><b>{count}</b> {ur ? "Hilein mat…" : "Hold still…"}</> : liveMsg}</div> : null}
          </div>
        </div>

        {!photo ? <p className="al-note"><Ur en="No photo yet: you can look around the anatomy now, or add a photo above to see it drawn on your own picture." ur="Abhi photo nahi hai: aap abhi anatomy dekh sakte hain, ya oopar photo laga kar apni hi tasveer par draw hoti dekhein." /></p> : null}
        {live ? (
          <div className="al-row al-row-tight" data-pna-anatomy-live>
            <button type="button" className="al-btn" onClick={capture}><Camera aria-hidden="true" /> <Ur en="Capture now" ur="Abhi tasveer lein" /></button>
            <button type="button" className="al-btn al-ghost" onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}><SwitchCamera aria-hidden="true" /> <Ur en="Flip camera" ur="Camera palten" /></button>
            <button type="button" className="al-btn al-ghost" aria-pressed={flip} onClick={() => setFlip((f) => !f)}>{regionId === "wrist-hand" ? <Ur en="Wrong hand or palm/back? Turn over" ur="Ulta hath ya hatheli/pusht? Palten" /> : <Ur en="Wrong side? Swap left/right" ur="Side ulta? Left/right badlein" />}</button>
            <button type="button" className="al-btn al-ghost" onClick={() => setLive(false)}><X aria-hidden="true" /> <Ur en="Close camera" ur="Camera band karein" /></button>
            <label className="al-check"><input type="checkbox" checked={bodyMode} onChange={(e) => setBodyMode(e.target.checked)} /> <Ur en="Show every part of the body at once" ur="Jism ke saare hisse ek saath dikhayein" /></label>
            <label className="al-check"><input type="checkbox" checked={autoCap} onChange={(e) => setAutoCap(e.target.checked)} /> <Ur en="Take the picture by itself when the part is found" ur="Hissa milte hi khud tasveer lein" /></label>
            {seen.length > 1 && !bodyMode ? <div className="al-seen" role="group" aria-label={ur ? "Camera ko ye hisse bhi nazar aa rahe hain" : "Other parts the camera sees"}><span><Ur en="Also seen:" ur="Ye bhi nazar aa rahe hain:" /></span>{seen.map((o) => <button key={o.regionId + o.side} type="button" className="al-chip-s" aria-pressed={o.regionId === regionId} onClick={() => { hold.current = performance.now() + 8000; const r = LENS_BY_ID[o.regionId]; pendingFit.current = null; setRegionId(r.id); if (r.sided) setSide(o.side); }}>{ur ? LENS_BY_ID[o.regionId].name.ur : LENS_BY_ID[o.regionId].name.en}</button>)}</div> : null}
          </div>
        ) : null}
        <div className="al-row al-row-tight">
          <button type="button" className="al-btn" disabled={status !== "ready" || busy !== ""} onClick={() => { setStep(1); setFirst(null); setNote(""); }}><Crosshair aria-hidden="true" /> <Ur en="Line it up (2 taps)" ur="Photo par lagayein (2 tap)" /></button>
          {!live ? <button type="button" className="al-btn al-ghost" disabled={status !== "ready" || !photo || busy !== ""} onClick={() => void autoFit()}>{busy === "pose" ? <Loader2 aria-hidden="true" className="al-spin" /> : <ScanSearch aria-hidden="true" />} <Ur en="Find my body for me" ur="Mera jism khud dhoondein" /></button> : null}
          {!live && lastPlaced.current?.chain ? <button type="button" className="al-btn al-ghost" aria-pressed={!!adjust} onClick={() => (adjust ? setAdjust(null) : startAdjust())}><Move aria-hidden="true" /> {adjust ? <Ur en="Done adjusting" ur="Adjust mukammal" /> : <Ur en="Adjust the joints" ur="Joints theek karein" />}</button> : null}
          {!live && status === "ready" ? <button type="button" className="al-btn al-ghost" aria-pressed={painMode} onClick={() => { setPainMode((m) => !m); setPain(null); setVal(null); }}><MapPin aria-hidden="true" /> <Ur en="Mark the painful spot" ur="Dard wali jagah mark karein" /></button> : null}
          {painMode && !live ? <label className="al-field"><span><Ur en="Zone (error margin)" ur="Zone (ghalti ki hadd)" /></span><select value={painCm} onChange={(e) => { setPainCm(Number(e.target.value)); setPain(null); }}>{[2, 3, 5].map((c) => <option key={c} value={c}>±{c} cm</option>)}</select></label> : null}
          {!live && status === "ready" && !bodyRef.current ? <button type="button" className="al-btn al-ghost" aria-pressed={!!val} onClick={() => (val ? setVal(null) : openVal())}><Ruler aria-hidden="true" /> <Ur en="Accuracy check (for studies)" ur="Accuracy check (study ke liye)" /></button> : null}
          <button type="button" className="al-btn al-ghost" disabled={status !== "ready"} onClick={() => { leaveBody(); engineRef.current?.fitToView(); later(); setNote(""); }}><RotateCcw aria-hidden="true" /> <Ur en="Reset" ur="Reset" /></button>
          {step > 0 ? <button type="button" className="al-btn al-ghost" onClick={() => { setStep(0); setFirst(null); }}><X aria-hidden="true" /> <Ur en="Cancel" ur="Cancel" /></button> : null}
        </div>
        {note ? <p className="al-note" role="status">{note}</p> : <p className="al-note"><Ur en="Tap “Line it up”, then tap the two points it asks for on your photo. Drag to move it, pinch to resize and twist, and use the buttons above to turn it (front, back, sides)." ur="“Photo par lagayein” dabayein, phir photo par wo do jagah tap karein jo ye poochta hai. Khiskane ke liye drag, bara chhota aur ghumane ke liye pinch karein, aur oopar ke buttons se ghumayein (saamne, peeche, side)." /></p>}

        <div className="al-controls">
          <div className="al-seg al-layers" role="group" aria-label={ur ? "Layers" : "Layers"}>
            {LAYERS.map((l) => <button key={l} type="button" aria-pressed={layers.has(l)} disabled={!available[l]} onClick={() => toggleLayer(l)}>{ur ? LAYER_NAME[l].ur : LAYER_NAME[l].en}</button>)}
          </div>
        </div>
        <div className="al-sliders">
          <label><span><Ur en="See-through" ur="Dhundla / saaf" /></span><input type="range" min="25" max="100" value={Math.round(opacity * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} /></label>
          <label><span><Ur en="Turn" ur="Ghumayein" /></span><input type="range" min="-180" max="180" value={yaw * 1} onChange={(e) => { setYaw(Number(e.target.value)); setViewId(""); }} /></label>
          <label><span><Ur en="Tilt" ur="Jhukayein" /></span><input type="range" min="-90" max="90" value={pitch * 1} onChange={(e) => { setPitch(Number(e.target.value)); setViewId(""); }} /></label>
          <label className="al-check"><input type="checkbox" checked={labelsOn} onChange={(e) => setLabelsOn(e.target.checked)} /> <span><Ur en="Show names" ur="Naam dikhayein" /></span></label>
        </div>

        {fitConf && (live || lastPlaced.current) ? <ConfBadge level={fitConf} ur={ur} /> : null}
        {pain ? <PainPanel pain={pain} ur={ur} onPick={pickNear} onClose={() => setPain(null)} /> : null}
        {val ? <ValPanel v={val} ur={ur} landmarks={landmarkNames} onChange={setVal} onClose={() => setVal(null)} onCsv={valCsv} onStartScale={() => setVal({ ...val, scaling: true, scaleTaps: [], waitingCm: false })} onCm={valCm} onUndo={() => setVal({ ...val, rows: val.rows.slice(0, -1) })} /> : null}
        {picked && info ? (
          <div className="al-info" role="status" data-pna-anatomy-info>
            <div className="al-info-head"><b>{info.l}</b><span className="al-tag">{ur ? TYPE_NAME[info.t]?.ur : TYPE_NAME[info.t]?.en}</span><button type="button" className="al-x" aria-label={ur ? "Band karein" : "Close"} onClick={() => setInfo(null)}><X aria-hidden="true" /></button></div>
            <p>{ur ? picked.ur : picked.en}</p>
            <div className="al-info-links">
              <Link href={explorerHref({ area: region.id as AreaId, focus: [info.k] })} className="al-chip-link"><Box aria-hidden="true" /> <Ur en="See it in the 3D Body Explorer" ur="3D Body Explorer mein dekhein" /></Link>
              {region.problems.slice(0, 2).map((slug) => <Link key={slug} href={`/conditions/${slug}`} className="al-chip-link"><ChevronRight aria-hidden="true" /> {CONDITION_TITLES[slug] ?? slug}</Link>)}
            </div>
          </div>
        ) : <p className="al-note"><Ur en="Tap a name, or tap the anatomy itself, to see what it is." ur="Kisi naam par ya seedha anatomy par tap karein, pata chalega ye kya hai." /></p>}
        {labels.length > 1 && !live ? (
          <div className="al-tour" role="group" aria-label={ur ? "Structures ka daura" : "Tour of the structures"}>
            <button type="button" className="al-btn al-ghost" onClick={() => tourStep(-1)}><ChevronLeft aria-hidden="true" /> <Ur en="Previous" ur="Pichla" /></button>
            <span>{tourAt >= 0 ? `${tourAt + 1} / ${labels.length}` : <Ur en={`Tour: ${labels.length} structures`} ur={`Daura: ${labels.length} structures`} />}</span>
            <button type="button" className="al-btn" onClick={() => tourStep(1)}><Ur en={tourAt >= 0 ? "Next" : "Start the tour"} ur={tourAt >= 0 ? "Agla" : "Daura shuru karein"} /> <ChevronRight aria-hidden="true" /></button>
          </div>
        ) : null}

        <div className="al-row">
          <button type="button" className="al-btn" disabled={status !== "ready" || busy !== ""} onClick={() => void save(false)}>{busy === "save" ? <Loader2 aria-hidden="true" className="al-spin" /> : <Download aria-hidden="true" />} <Ur en="Save the picture" ur="Picture save karein" /></button>
          {canShare ? <button type="button" className="al-btn al-ghost" disabled={status !== "ready" || busy !== ""} onClick={() => void save(true)}><Share2 aria-hidden="true" /> <Ur en="Share (WhatsApp…)" ur="Share karein (WhatsApp…)" /></button> : null}
        </div>

        {region.problems.length ? (
          <div className="al-problems">
            <h3><Ur en="Common problems that start here" ur="Is jagah ke aam masle" /></h3>
            <ul>{region.problems.map((slug) => <li key={slug}><Link href={`/conditions/${slug}`}>{CONDITION_TITLES[slug] ?? slug} <ChevronRight aria-hidden="true" /></Link></li>)}</ul>
          </div>
        ) : null}
      </section>
      ) : <p className="al-note al-pick-first"><Ur en="Choose a part of the body above and its anatomy appears here, on your photo." ur="Oopar jism ka hissa chunein, uski anatomy yahan aap ki photo par aa jayegi." /></p>}

      <p className="al-warn"><Ur en="This is a standard adult anatomy model, moved to line up with your photo. It shows where these structures usually lie, not what is inside YOUR body, and it cannot tell what is hurting you. Nerves and arteries are drawn along their usual course only. If you have pain that does not settle, numbness, weakness, fever or a recent injury, see a physiotherapist or doctor." ur="Ye ek standard balig anatomy model hai jo aap ki photo ke mutabiq lagaya gaya hai. Ye dikhata hai ke ye structures aam taur par kahan hote hain, ye nahi ke AAP ke andar kya hai, aur ye nahi bata sakta ke aap ko kya taklif hai. Nerves aur nasen sirf aam raaste par dikhai gayi hain. Dard na jaye, sunnpan, kamzori, bukhar ya taaza chot ho to physiotherapist ya doctor ko dikhayein." /></p>
      <p className="al-credit">{CREDIT} <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener noreferrer">BodyParts3D</a></p>
    </div>
  );
}
