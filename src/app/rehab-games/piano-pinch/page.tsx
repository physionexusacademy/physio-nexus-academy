import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { PianoPinchLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/piano-pinch";

export const metadata: Metadata = {
  title: "Piano Pinch | Camera Exercise Game",
  description: "Touch your thumb to each finger to play piano notes. A hand opposition exercise game that watches your fingers with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Piano Pinch", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Piano Pinch | Physio Nexus Academy", description: "Touch your thumb to each finger to play piano notes. A hand opposition exercise game that watches your fingers with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Piano Pinch | Physio Nexus Academy", description: "Touch your thumb to each finger to play piano notes. A hand opposition exercise game that watches your fingers with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Touch thumb to finger. Play the notes." ur="Touch thumb to finger. Play the notes." /></h1>
        <p><Ur en="Touch your thumb to each finger to play piano notes. A hand opposition exercise game that watches your fingers with your camera. Free, runs in your browser." ur="Angoothe ko har ungli se milakar piano ke sur bajayein. Haath ki opposition exercise game jo camera se ungliyan dekhti hai. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <PianoPinchLoader />
    </div>
  );
}
