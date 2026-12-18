import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { SurfLeanLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/surf-lean";

export const metadata: Metadata = {
  title: "Surf Lean | Camera Exercise Game",
  description: "Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Surf Lean", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Surf Lean | Physio Nexus Academy", description: "Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Surf Lean | Physio Nexus Academy", description: "Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Lean. Ride the wave." ur="Lean. Ride the wave." /></h1>
        <p><Ur en="Lean side to side to ride the waves and collect coins. A trunk side-bend exercise game using your camera. Free, runs in your browser." ur="Side par jhukein, lehron par chalein aur sikke jama karein. Camera se chalne wali trunk side-bend exercise game. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <SurfLeanLoader />
    </div>
  );
}
