import { allCandidates, handCandidate, poseCandidates, type Cand } from "./auto-part";

/**
 * Live body-finder for the Anatomy Lens camera: reads the camera picture on the phone (the pose model, and the hand model for the hand), frame by frame, and returns the two
 * points the anatomy is lined up with. Nothing is recorded or sent. The libraries and models are static files under /formcheck, loaded only when the camera is opened.
 */
const BASE = "/formcheck";
type Pt = { x: number; y: number; z?: number; visibility?: number };

type HandResult = { landmarks: Pt[][]; handedness?: { categoryName: string }[][] };
type HandL2 = { detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, t: number) => HandResult; close: () => void };
type PoseL2 = { detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, t: number) => { landmarks: Pt[][] }; close: () => void };

export class LiveDetector {
  private last = 0;
  private turn = 0;
  private poseCands: Cand[] = [];
  private handCand: Cand | null = null;
  private poseAt = 0;
  private handAt = 0;
  private constructor(private pose: PoseL2, private hand: HandL2) {}

  /** `model`: the lighter pose model for the live camera, the full one for a still photo */
  static async create(model: "lite" | "full"): Promise<LiveDetector> {
    const { FilesetResolver, PoseLandmarker, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    const make = async (delegate: "GPU" | "CPU") => ({
      pose: (await PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${BASE}/models/pose_landmarker_${model}.task`, delegate }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 })) as unknown as PoseL2,
      hand: (await HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: `${BASE}/models/hand_landmarker.task`, delegate }, runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 })) as unknown as HandL2,
    });
    let built: Awaited<ReturnType<typeof make>>;
    try { built = await make("GPU"); } catch { built = await make("CPU"); }
    return new LiveDetector(built.pose, built.hand);
  }

  private stamp() { const t = Math.max(performance.now(), this.last + 1); this.last = t; return t; }

  /**
   * One picture in (a video frame or a canvas), the parts of the body found in it out (best first). `both`: read with both models now (a photo); otherwise the two models take
   * turns frame by frame (the live camera), and a result stays valid for half a second.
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
      this.handCand = handCandidate(r.landmarks[0], r.handedness?.[0]?.[0]?.categoryName, W, H);
      this.handAt = now;
    }
    return allCandidates(now - this.poseAt < 500 ? this.poseCands : [], now - this.handAt < 500 ? this.handCand : null);
  }

  close() { try { this.pose.close(); this.hand.close(); } catch { /* already closed */ } }
}
