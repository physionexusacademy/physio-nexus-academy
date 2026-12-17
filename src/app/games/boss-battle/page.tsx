import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { BossBattleLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/boss-battle";

export const metadata: Metadata = {
  title: "Disease Boss Battle | Physiotherapy Learning Game",
  description: "Beat painful conditions by choosing the right physiotherapy treatments, and avoid the harmful ones. A card game built on current clinical evidence. Free, with a leaderboard.",
  keywords: ["physiotherapy game", "Disease Boss Battle", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Disease Boss Battle | Physio Nexus Academy", description: "Beat painful conditions by choosing the right physiotherapy treatments, and avoid the harmful ones. A card game built on current clinical evidence. Free, with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Disease Boss Battle | Physio Nexus Academy", description: "Beat painful conditions by choosing the right physiotherapy treatments, and avoid the harmful ones. A card game built on current clinical evidence. Free, with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Defeat the disease. Choose your treatment." ur="Bimari ko harayein. Apna ilaaj chunein." /></h1>
        <p><Ur en="Beat painful conditions by choosing the right physiotherapy treatments, and avoid the harmful ones. A card game built on current clinical evidence. Free, with a leaderboard." ur="Sahi physiotherapy treatments chun kar bimariyon ko harayein, nuksan dene wale treatments se bachein. Maujooda clinical evidence par bana card game. Free, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <BossBattleLoader />
    </div>
  );
}
