import type { LensRegion } from "@/lib/anatomy-lens/lens-regions";
import type { Pixel, Side } from "./engine";

/**
 * Finds the two points of a part of the body in a photo with the pose model that is already on the site (the one the camera checks use), so the anatomy can be lined up without
 * the person tapping. It works when enough of the body is in the picture (the joints the part needs must be seen). The model files are fetched only when this is asked for, and
 * the picture is read on the device: nothing is sent anywhere.
 */
export type PoseFit = { ok: true; taps: [Pixel, Pixel] } | { ok: false; reason: "unsupported" | "no_body" | "not_visible" | "failed" };

/** The two points of the part in the photo (pixels), from the pose landmarks (normalised); null when a joint it needs is not seen well or lies outside the picture. */
export function tapsFromLandmarks(lm: { x: number; y: number; v: number }[], pose: [number[], number[]], sided: boolean, side: Side, W: number, H: number): [Pixel, Pixel] | null {
  const pick = (list: number[]): Pixel | null => {
    const ids = sided && side === "right" ? list.map((i) => i + 1) : list;
    const pts = ids.map((i) => lm[i]);
    if (pts.some((p) => !p || p.v < 0.5 || p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05)) return null;
    return { x: (pts.reduce((a, p) => a + p.x, 0) / pts.length) * W, y: (pts.reduce((a, p) => a + p.y, 0) / pts.length) * H };
  };
  const a = pick(pose[0]), b = pick(pose[1]);
  return a && b ? [a, b] : null;
}

export async function poseTaps(photo: HTMLImageElement, W: number, H: number, region: LensRegion, side: Side): Promise<PoseFit> {
  if (!region.pose) return { ok: false, reason: "unsupported" };
  let runtime: { detectImage: (c: HTMLCanvasElement) => { x: number; y: number; v: number }[] | null; close: () => void } | null = null;
  try {
    const { PoseRuntime } = await import("@/lib/formcheck/browser/runtime");
    runtime = await PoseRuntime.create({ model: "full" });
    const scale = Math.min(1, 1024 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(photo.naturalWidth * scale); canvas.height = Math.round(photo.naturalHeight * scale);
    const g = canvas.getContext("2d");
    if (!g) return { ok: false, reason: "failed" };
    g.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const lm = runtime.detectImage(canvas);
    if (!lm) return { ok: false, reason: "no_body" };
    const taps = tapsFromLandmarks(lm, region.pose, region.sided, side, W, H);
    if (!taps) return { ok: false, reason: "not_visible" };
    const [a, b] = taps;
    return { ok: true, taps: [a, b] };
  } catch {
    return { ok: false, reason: "failed" };
  } finally {
    try { runtime?.close(); } catch { /* already closed */ }
  }
}
