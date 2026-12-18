"use client";
import { useEffect, useState } from "react";
import { loadExercises } from "@/lib/rehabverse/library";
import type { ExerciseDef } from "@/lib/rehabverse/types";

/** The 3D exercise definitions for a list of ids, fetched from the static library files in the browser. */
export function useDefs(ids: string[]): Map<string, ExerciseDef> | null {
  const [defs, setDefs] = useState<Map<string, ExerciseDef> | null>(null);
  const key = ids.join("|");
  useEffect(() => { let on = true; loadExercises(ids).then((m) => on && setDefs(m)).catch(() => on && setDefs(new Map())); return () => { on = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return defs;
}
