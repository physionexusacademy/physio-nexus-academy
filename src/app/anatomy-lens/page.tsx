import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import AnatomyLens from "./AnatomyLens";
import "./anatomy-lens.css";

const url = "https://physionexusacademy.com/anatomy-lens";

export const metadata: Metadata = {
  title: "Anatomy Lens | Labelled Anatomy Diagrams For Every Body Part",
  description:
    "Pick a body part, with or without a photo, and see proper labelled anatomy plates for its bones, ligaments, tendons, muscles and nerves, with the structures named in plain words. Free, and your photo stays on your phone.",
  keywords: ["anatomy diagrams", "shoulder anatomy", "knee anatomy", "hand anatomy", "ligaments and tendons", "muscles and nerves", "physiotherapy anatomy", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Anatomy Lens | Physio Nexus Academy", description: "Labelled anatomy plates for every body part: bones, ligaments, tendons, muscles and nerves.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="al-page">
      <header className="al-hero">
        <p className="al-eyebrow"><Layers aria-hidden="true" /> <Ur en="Anatomy Lens" ur="Anatomy Lens" /></p>
        <h1><Ur en="See the anatomy of any part of your body" ur="Apne jism ke kisi bhi hisse ki anatomy dekhein" /></h1>
        <p><Ur en="Choose a body part, with or without a photo of it, and see proper labelled diagrams layer by layer: bones, ligaments and tendons, muscles, nerves and vessels. Each picture says what to look for. They are standard teaching diagrams, not a picture of your own body." ur="Jism ka koi hissa chunein, photo ke saath ya uske baghair, aur saaf titles wale diagrams parat ba parat dekhein: haddiyan, ligaments aur tendons, muscles, nerves aur nasen. Har tasveer batati hai ke kya dhoondna hai. Ye standard taleemi diagrams hain, aap ke apne jism ki tasveer nahi." /></p>
      </header>
      <AnatomyLens />
    </div>
  );
}
