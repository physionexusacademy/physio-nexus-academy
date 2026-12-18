import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DermatomeDashLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/dermatome-dash";

export const metadata: Metadata = {
  title: "Dermatome Dash | Physiotherapy Learning Game",
  description: "Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue. Free arcade game for physiotherapy students with a leaderboard.",
  keywords: ["physiotherapy game", "Dermatome Dash", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Dermatome Dash | Physio Nexus Academy", description: "Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue. Free arcade game for physiotherapy students with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Dermatome Dash | Physio Nexus Academy", description: "Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue. Free arcade game for physiotherapy students with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Race the spine. Find the level." ur="Race the spine. Find the level." /></h1>
        <p><Ur en="Race down the spine and steer to the right spinal level for each skin, muscle, reflex or clinical clue. Free arcade game for physiotherapy students with a leaderboard." ur="Reedh mein daudein aur har jild, muscle, reflex ya clinical clue ke liye sahi spinal level chunein. Physiotherapy students ke liye free arcade game." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <DermatomeDashLoader />
    </div>
  );
}
