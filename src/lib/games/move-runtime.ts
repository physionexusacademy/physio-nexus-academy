// Browser-only: the face model and the hand model for the Rehab Games. Loaded only when a game that needs them is opened (the wasm and the model files are static files under
// /formcheck/, never part of the Cloudflare worker); they run on the person's own device frame by frame, nothing is recorded or sent.
import { headPoseFromMatrix } from "../formcheck/browser/head-pose.ts";
import type { FacePose, HandPose } from "./move-logic.ts";

const BASE = "/formcheck";
type Closeable = { close: () => void };

async function fileset() {
  const { FilesetResolver } = await import("@mediapipe/tasks-vision");
  return { FilesetResolver, fileset: await FilesetResolver.forVisionTasks(`${BASE}/wasm`) };
}

export class HeadRuntime {
  private last = 0;
  private constructor(private model: { detectForVideo: (v: HTMLVideoElement, t: number) => { faceLandmarks: { x: number; y: number }[][]; facialTransformationMatrixes?: { data: ArrayLike<number> }[] } } & Closeable) {}
  static async create(): Promise<HeadRuntime> {
    const { fileset: fs } = await fileset(); const { FaceLandmarker } = await import("@mediapipe/tasks-vision");
    const make = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: `${BASE}/models/face_landmarker.task`, delegate }, runningMode: "VIDEO", numFaces: 1, outputFacialTransformationMatrixes: true });
    let m; try { m = await make("GPU"); } catch { m = await make("CPU"); }
    return new HeadRuntime(m as unknown as HeadRuntime["model"]);
  }
  detect(video: HTMLVideoElement): FacePose | null {
    const t = Math.max(performance.now(), this.last + 1); this.last = t;
    const r = this.model.detectForVideo(video, t); const lm = r.faceLandmarks[0]; if (!lm) return null;
    const matrix = r.facialTransformationMatrixes?.[0]?.data; const pose = matrix ? headPoseFromMatrix(matrix) : null;
    return { lm, w: video.videoWidth, h: video.videoHeight, yawAbs: pose ? Math.abs(pose.yaw) : null };
  }
  close() { this.model.close(); }
}

export class HandRuntime {
  private last = 0;
  private constructor(private model: { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: { x: number; y: number; z?: number }[][] } } & Closeable) {}
  static async create(): Promise<HandRuntime> {
    const { fileset: fs } = await fileset(); const { HandLandmarker } = await import("@mediapipe/tasks-vision");
    const make = (delegate: "GPU" | "CPU") => HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: `${BASE}/models/hand_landmarker.task`, delegate }, runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    let m; try { m = await make("GPU"); } catch { m = await make("CPU"); }
    return new HandRuntime(m as unknown as HandRuntime["model"]);
  }
  detect(video: HTMLVideoElement): HandPose | null {
    const t = Math.max(performance.now(), this.last + 1); this.last = t;
    const lm = this.model.detectForVideo(video, t).landmarks[0]; if (!lm) return null;
    return { lm, w: video.videoWidth, h: video.videoHeight };
  }
  close() { this.model.close(); }
}
