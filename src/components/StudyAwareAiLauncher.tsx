"use client";

import { usePathname } from "next/navigation";
import { PhysioNexusAILauncher } from "@/components/PhysioNexusAILauncher";
import { publicAiHiddenFor } from "@/lib/study-pages";

/** The public AI button, drawn everywhere except the RehabVerse study area (see src/lib/study-pages.ts). */
export function StudyAwareAiLauncher() {
  const pathname = usePathname();
  if (publicAiHiddenFor(pathname)) return null;
  return <PhysioNexusAILauncher />;
}
