import type { Metadata } from "next";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { ExerciseBuilder } from "@/components/tools/ExerciseBuilder";

const url = "https://physionexusacademy.com/exercise-builder";
export const metadata: Metadata = {
  title: "Exercise Programme Builder for Physiotherapists | Physio Nexus Academy",
  description: "Build a printable home exercise programme in English or Roman Urdu: choose from 100+ rehabilitation exercises, set sets, reps and holds, then print or send on WhatsApp. Free.",
  alternates: { canonical: url },
  openGraph: { title: "Exercise Programme Builder | PNA", description: "Pick exercises, set the dose, print or share a clear home programme.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <ExerciseBuilder />;
}
