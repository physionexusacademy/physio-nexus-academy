import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { StarCatcherLoader } from "@/components/games/Loaders";
import "../../games.css";

const url = "https://physionexusacademy.com/games/move/star-catcher";

export const metadata: Metadata = {
  title: "Star Catcher | Camera Exercise Game",
  description: "Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera. Free, runs in your browser.",
  keywords: ["physiotherapy exercise game", "camera exercise game", "Star Catcher", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Star Catcher | Physio Nexus Academy", description: "Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Star Catcher | Physio Nexus Academy", description: "Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Lift your arm. Catch the stars." ur="Lift your arm. Catch the stars." /></h1>
        <p><Ur en="Lift your arm to catch glowing stars. A shoulder exercise you play with your body and your camera. Free, runs in your browser." ur="Bazu uthakar chamakte taare pakrein. Kandhe ki exercise jo aap jism aur camera se khelte hain. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <StarCatcherLoader />
    </div>
  );
}
