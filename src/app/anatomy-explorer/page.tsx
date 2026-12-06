import type { Metadata } from "next";
import { Box } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import ExplorerLoader from "./ExplorerLoader";
import "./explorer.css";
import "../tool-skin.css";

import { ReviewedBy } from "@/components/ReviewedBy";
const url = "https://physionexusacademy.com/anatomy-explorer";

export const metadata: Metadata = {
  title: "3D Body Explorer | Bones, Muscles, Tendons, Nerves and Arteries",
  description:
    "Turn a whole 3D body, show or hide bones, muscles, tendons, ligaments, nerves and arteries, isolate any structure, and see the common problems and treatment approach for the area you tap. Free.",
  keywords: ["3D anatomy", "3D body", "muscle anatomy", "bone anatomy", "tendon", "ligament", "nerves and arteries", "physiotherapy anatomy", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "3D Body Explorer | Physio Nexus Academy", description: "A whole 3D body to turn, peel by layer and tap: every structure named, with the common problems and treatment approach of the area.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="ax-page">
      <header className="ax-hero">
        <p className="ax-eyebrow"><Box aria-hidden="true" /> <Ur en="3D Body Explorer" ur="3D Body Explorer" /></p>
        <h1><Ur en="Turn the whole body. Peel it layer by layer." ur="Poora jism ghumayein. Layer by layer kholein." /></h1>
<div className="mt-3 "><ReviewedBy tone="dark" /></div>
        <p><Ur en="Drag to turn a full 3D body, zoom in on any joint, and show or hide bones, muscles, tendons, ligaments, nerves and arteries. Tap any structure to see it alone and read what it does, then see the common problems of that area and the usual treatment approach." ur="Poora 3D jism drag karke ghumayein, kisi bhi joint par zoom karein, aur haddiyan, muscles, tendons, ligaments, nerves aur arteries dikhayein ya chhupayein. Kisi bhi hisse par tap karke usay akela dekhein, ye parhein ke ye kya karta hai, phir us area ke aam masail aur ilaj ka aam tareeqa dekhein." /></p>
      </header>
      <ExplorerLoader />
    </div>
  );
}
