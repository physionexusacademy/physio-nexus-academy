import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { ChainReactionLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/chain-reaction";
const description = "Find where the problem really starts. Test the joints of a 3D patient, follow the kinetic chain from the root to the symptom, and name the cause. Free, with a leaderboard.";

export const metadata: Metadata = {
  title: "Chain Reaction | Physiotherapy Learning Game",
  description,
  keywords: ["physiotherapy game", "Chain Reaction", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Chain Reaction | Physio Nexus Academy", description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Chain Reaction | Physio Nexus Academy", description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Find the root of the chain." ur="Chain ka root dhoondein." /></h1>
        <p><Ur en={description} ur="Dekhein masla asal mein kahan se shuru hota hai. 3D mareez ke joints test karein, kinetic chain ko root se symptom tak follow karein aur wajah batayein. Free, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <ChainReactionLoader />
    </div>
  );
}
