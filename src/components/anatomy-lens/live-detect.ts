import { allCandidates, chainProfile, forearmElbow, handCandidate, limbWidth, poseCandidates, type Cand } from "./auto-part.ts";

/**
 * Live body-finder for the Anatomy Lens camera: reads the camera picture on the phone (the pose model, the hand model for the hand, and a small person-silhouette model for the
 * width of the limb), frame by frame, and returns the parts it sees with the points and widths the anatomy is lined up with. Nothing is recorded or sent. The libraries and models are static files under /formcheck, loaded only when the camera is opened.
 */
const BASE = "/formcheck";
type Pt = { x: number; y: number; z?: number; visibility?: number };

type HandResult = { landmarks: Pt[][]; handedness?: { categoryName: string; score?: number }[][] };
type HandL2 = { detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, t: number) => HandResult; close: () => void };
type Mask = { width: number; height: number; getAsFloat32Array: () => Float32Array; close: () => void };
type PoseL2 = { detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, t: number) => { landmarks: Pt[][] }; close: () => void };
type SegL = { segmentForVideo: (v: HTMLVideoElement | HTMLCanvasElement, t: number) => { confidenceMasks?: Mask[] }; close: () => void };

export class LiveDetector {
  private last = 0;
  private turn = 0;
  private poseCands: Cand[] = [];
  private handCand: Cand | null = null;
  private poseAt = 0;
  private handAt = 0;
  private maskRuns = 0;
  private mask: { data: Float32Array; w: number; h: number } | null = null;   // the person's silhouette, refreshed every few pictures
  private constructor(private pose: PoseL2, private hand: HandL2, private seg: SegL | null) {}

  /** `model`: the lighter pose model for the live camera, the full one for a still photo */
  static async create(model: "lite" | "full"): Promise<LiveDetector> {
    const { FilesetResolver, PoseLandmarker, HandLandmarker, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    const make = async (delegate: "GPU" | "CPU") => ({
      pose: (await PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${BASE}/models/pose_landmarker_${model}.task`, delegate }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 })) as unknown as PoseL2,
      hand: (await HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${BASE}/models/hand_landmarker.task`, delegate }, runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 })) as unknown as HandL2,
      seg: (await ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${BASE}/models/selfie_segmenter.tflite`, delegate }, runningMode: "VIDEO", outputConfidenceMasks: true, outputCategoryMask: false }).catch(() => null)) as unknown as SegL | null,
    });
    let built: Awaited<ReturnType<typeof make>>;
    try { built = await make("GPU"); } catch { built = await make("CPU"); }
    return new LiveDetector(built.pose, built.hand, built.seg);
  }

  private stamp() { const t = Math.max(performance.now(), this.last + 1); this.last = t; return t; }

  /** reads the person's silhouette (the costly part: about twice a second is enough for a width) */
  private readMask(source: HTMLVideoElement | HTMLCanvasElement) {
    if (!this.seg) return;
    const res = this.seg.segmentForVideo(source, this.stamp());
    const m = res.confidenceMasks?.[0];
    try { if (m) this.mask = { data: m.getAsFloat32Array(), w: m.width, h: m.height }; }
    finally { for (const x of res.confidenceMasks ?? []) x.close(); }
  }

  /** puts the person's own widths on the candidates (and, with only a hand seen, finds the forearm from the silhouette) */
  private annotate(cands: Cand[], W: number): Cand[] {
    const m = this.mask;
    if (!m) return cands;
    return cands.map((c) => {
      let out = c;
      if (c.chain && c.chain.nodes.length === 2 && c.chain.nodes[0].point === "wrist" && c.chain.nodes[1].point === "fingertip") {
        const elbow = forearmElbow(m.data, m.w, m.h, c.chain.nodes[0].px, c.chain.nodes[1].px, W, W * (m.h / m.w));
        if (elbow) out = { ...c, chain: { nodes: [{ point: "elbow", px: elbow }, ...c.chain.nodes], guessed: true } };
      }
      if (out.chain) out = { ...out, chain: { ...out.chain, ...chainProfile(m.data, m.w, m.h, out.chain, W) } };
      if (out.across && !out.across.joints && out.pairs.length >= 2) {
        const k = m.w / W;
        const w = limbWidth(m.data, m.w, m.h, { x: out.pairs[0].px.x * k, y: out.pairs[0].px.y * k }, { x: out.pairs[1].px.x * k, y: out.pairs[1].px.y * k });
        if (w) out = { ...out, across: { ...out.across, envelope: w / k } };
      }
      return out;
    });
  }

  /**
   * One picture in (a video frame or a canvas), the parts of the body found in it out (best first). `both`: read with all models now (a photo); otherwise the pose and hand models
   * take turns frame by frame (the live camera), and a result stays valid for half a second.
   */
  detect(source: HTMLVideoElement | HTMLCanvasElement, W: number, H: number, both = false): Cand[] {
    const now = performance.now();
    const turn = this.turn++;
    if (both || turn % 2 === 0) {
      const raw = this.pose.detectForVideo(source, this.stamp()).landmarks[0];
      this.poseCands = poseCandidates(raw?.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 0 })), W, H);
      this.poseAt = now;
    }
    if (both || turn % 2 === 1) {
      const r = this.hand.detectForVideo(source, this.stamp());
      this.handCand = handCandidate(r.landmarks[0], r.handedness?.[0]?.[0]?.categoryName, W, H, (r.handedness?.[0]?.[0] as { score?: number } | undefined)?.score);
      this.handAt = now;
    }
    if (both || this.maskRuns++ % 6 === 0) this.readMask(source);
    return this.annotate(allCandidates(now - this.poseAt < 500 ? this.poseCands : [], now - this.handAt < 500 ? this.handCand : null), W);
  }

  close() { try { this.pose.close(); this.hand.close(); this.seg?.close(); } catch { /* already closed */ } }
}
