"use client";

import { useEffect } from "react";
import SkeletonViewer from "@/components/posture/SkeletonViewer";
import type { SkeletonPose } from "@/lib/posture/scan";
import type { Severities } from "@/components/posture/skeleton-rig";

const POSE: SkeletonPose = { headForward: 0, trunkLean: 0, kneeFlex: 0, shoulderTilt: 0, hipTilt: 0, headTilt: 0, trunkShift: 0, leftKnee: 0, rightKnee: 0, known: {} };
const SEV: Severities = { neck: null, shoulders: null, trunk: null, pelvis: null, leftKnee: null, rightKnee: null };
const LABELS = { front: "Front", side: "Side", back: "Back", spin: "Spin", stop: "Stop", noGl: "3D is not available on this device.", hint: "3D skeleton: drag to turn it", loading: "Loading the 3D skeleton…", loadFailed: "The 3D skeleton could not load." };

/** PNA's own 3D skeleton, slowly turning; drag to turn it. A picture only here (the buttons are on the scan page). Loaded on demand by Home3DSwap. */
export default function HomeSkeleton({ onReady }: { onFail: () => void; onReady: () => void }) {
  useEffect(() => { onReady(); }, [onReady]);
  return <div className="h3d-skel"><SkeletonViewer pose={POSE} severities={SEV} labels={LABELS} autoSpin bare /></div>;
}
