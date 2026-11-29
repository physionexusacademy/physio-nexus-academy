"use client";

import { useEffect, useState } from "react";
import ExercisePlayer from "@/components/rehabverse/ExercisePlayer";
import { loadRegion } from "@/lib/rehabverse/library";
import type { ExerciseDef } from "@/lib/rehabverse/types";
import { useLang } from "@/lib/lang";

/** The real RehabVerse 3D guide doing the bird-dog, as a picture only (no controls, no voice). Loaded on demand by Home3DSwap. */
export default function HomeRvPlayer({ onFail, onReady }: { onFail: () => void; onReady: () => void }) {
  const [lang] = useLang();
  const [exercise, setExercise] = useState<ExerciseDef | null>(null);
  useEffect(() => {
    let live = true;
    loadRegion("lumbar").then((list) => {
      const found = list.find((e) => e.id === "bird-dog");
      if (!live) return;
      if (found) { setExercise(found); onReady(); } else onFail();
    }).catch(() => live && onFail());
    return () => { live = false; };
  }, [onFail, onReady]);
  if (!exercise) return null;
  return <ExercisePlayer exercise={exercise} lang={lang === "ur" ? "ru" : "en"} side="right" bare autoPlay onFail={onFail} className="h3d-player" />;
}
