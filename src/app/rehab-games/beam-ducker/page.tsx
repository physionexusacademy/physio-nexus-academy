import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { BeamDuckerLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/beam-ducker";

export const metadata: Metadata = {
  title: "Beam Ducker | Camera Exercise Game",
  description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Beam Ducker", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Beam Ducker | Physio Nexus Academy", description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Beam Ducker | Physio Nexus Academy", description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Squat low. Duck the beam." ur="Squat low. Duck the beam." /></h1>
        <p><Ur en="Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser." ur="Chamakti beams ke neeche squat karein. Camera se gehrai aur ghutne ki position check karne wali squat game. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <BeamDuckerLoader />
    </div>
  );
}
