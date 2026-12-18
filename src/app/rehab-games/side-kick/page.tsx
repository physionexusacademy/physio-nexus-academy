import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { SideKickLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/side-kick";

export const metadata: Metadata = {
  title: "Side Kick | Camera Exercise Game",
  description: "Swing your leg out to the side to hit glowing balls. A hip abduction exercise game that measures your leg angle with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Side Kick", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Side Kick | Physio Nexus Academy", description: "Swing your leg out to the side to hit glowing balls. A hip abduction exercise game that measures your leg angle with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Side Kick | Physio Nexus Academy", description: "Swing your leg out to the side to hit glowing balls. A hip abduction exercise game that measures your leg angle with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Swing your leg. Score the goal." ur="Swing your leg. Score the goal." /></h1>
        <p><Ur en="Swing your leg out to the side to hit glowing balls. A hip abduction exercise game that measures your leg angle with your camera. Free, runs in your browser." ur="Taang side par jhula kar chamakti gendon ko lagayein. Hip abduction ki exercise game jo camera se taang ka angle napti hai. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <SideKickLoader />
    </div>
  );
}
