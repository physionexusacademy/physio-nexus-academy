import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { TightropeLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/tightrope";

export const metadata: Metadata = {
  title: "Tightrope | Camera Exercise Game",
  description: "Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Tightrope", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Tightrope | Physio Nexus Academy", description: "Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Tightrope | Physio Nexus Academy", description: "Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Stand steady. Keep the ball on the rope." ur="Stand steady. Keep the ball on the rope." /></h1>
        <p><Ur en="Balance on one leg and keep the ball on the rope. A single-leg balance exercise game that tracks your sway with your camera. Free, runs in your browser." ur="Aik taang par balance karein aur gend ko rassi par rakhein. Camera se aap ka hilna napne wali balance game. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <TightropeLoader />
    </div>
  );
}
