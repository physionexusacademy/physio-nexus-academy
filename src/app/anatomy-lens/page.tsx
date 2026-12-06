import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import AnatomyLensLoader from "./AnatomyLensLoader";
import "./anatomy-lens.css";
import "../tool-skin.css";

const url = "https://physionexusacademy.com/anatomy-lens";

export const metadata: Metadata = {
  title: "Anatomy Lens | See The Anatomy Drawn On Your Own Photo",
  description:
    "Take a photo of any part of your body and see real 3D anatomy (bones, muscles, tendons, nerves) drawn on it, with every structure named. Free, and your photo stays on your phone.",
  keywords: ["anatomy on photo", "3D anatomy", "shoulder anatomy", "knee anatomy", "hand anatomy", "muscles and bones", "physiotherapy anatomy", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Anatomy Lens | Physio Nexus Academy", description: "Real 3D anatomy drawn on your own photo, with every structure named.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="al-page">
      <header className="al-hero">
        <p className="al-eyebrow"><Layers aria-hidden="true" /> <Ur en="Anatomy Lens" ur="Anatomy Lens" /></p>
        <h1><Ur en="Take a photo. See the anatomy drawn on it." ur="Photo khinchein. Us par anatomy draw hoti dekhein." /></h1>
        <p><Ur en="Take a photo of any part of your body and the Anatomy Lens draws real 3D anatomy on it: bones, muscles, tendons and the usual course of nerves, each named. Line it up, turn it, peel the layers. It is a standard anatomy model, not a picture of your own body." ur="Apne jism ke kisi bhi hisse ki photo khinchein aur Anatomy Lens us par asli 3D anatomy draw kar deta hai: haddiyan, muscles, tendons aur nerves ka aam raasta, har ek ke naam ke saath. Lagayein, ghumayein, layers hatayein. Ye ek standard anatomy model hai, aap ke apne jism ki tasveer nahi." /></p>
      </header>
      <AnatomyLensLoader />
    </div>
  );
}
