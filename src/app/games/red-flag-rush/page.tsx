import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { RedFlagRushLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/red-flag-rush";

export const metadata: Metadata = {
  title: "Red Flag Rush | Physiotherapy Learning Game",
  description: "Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here. Free arcade game for physiotherapy students with a leaderboard.",
  keywords: ["physiotherapy game", "Red Flag Rush", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Red Flag Rush | Physio Nexus Academy", description: "Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here. Free arcade game for physiotherapy students with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Red Flag Rush | Physio Nexus Academy", description: "Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here. Free arcade game for physiotherapy students with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Spot the red flag. Triage fast." ur="Spot the red flag. Triage fast." /></h1>
        <p><Ur en="Triage at speed: for each patient story steer into emergency today, doctor this week, or safe to treat here. Free arcade game for physiotherapy students with a leaderboard." ur="Tez triage: har mareez ki kahani ke liye aaj emergency, is hafte doctor, ya yahan ilaaj chunein. Physiotherapy students ke liye free arcade game." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <RedFlagRushLoader />
    </div>
  );
}
