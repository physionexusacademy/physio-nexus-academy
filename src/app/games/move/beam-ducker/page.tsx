import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { BeamDuckerLoader } from "@/components/games/Loaders";
import "../../games.css";

const url = "https://physionexusacademy.com/games/move/beam-ducker";

export const metadata: Metadata = {
  title: "Beam Ducker | Camera Exercise Game",
  description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.",
  keywords: ["physiotherapy exercise game", "camera exercise game", "Beam Ducker", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Beam Ducker | Physio Nexus Academy", description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Beam Ducker | Physio Nexus Academy", description: "Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Squat low. Duck the beam." ur="Squat low. Duck the beam." /></h1>
        <p><Ur en="Squat down to duck under glowing beams. A squat exercise game that checks your depth and knee position with your camera. Free, runs in your browser." ur="Chamakti beams ke neeche squat karein. Camera se gehrai aur ghutne ki position check karne wali squat game. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <BeamDuckerLoader />
    </div>
  );
}
