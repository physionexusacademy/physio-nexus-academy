import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { ReflexHammerLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/reflex-hammer";

export const metadata: Metadata = {
  title: "Reflex Hammer | Physiotherapy Learning Game",
  description: "Tap the right tendon, time your strike, then grade the reflex from 0 to 4+. Learn deep tendon reflexes, roots and UMN versus LMN signs. Free, with a leaderboard.",
  keywords: ["physiotherapy game", "Reflex Hammer", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Reflex Hammer | Physio Nexus Academy", description: "Tap the right tendon, time your strike, then grade the reflex from 0 to 4+. Learn deep tendon reflexes, roots and UMN versus LMN signs. Free, with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Reflex Hammer | Physio Nexus Academy", description: "Tap the right tendon, time your strike, then grade the reflex from 0 to 4+. Learn deep tendon reflexes, roots and UMN versus LMN signs. Free, with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Strike. Watch. Grade the reflex." ur="Strike karein. Dekhein. Reflex grade karein." /></h1>
        <p><Ur en="Tap the right tendon, time your strike, then grade the reflex from 0 to 4+. Learn deep tendon reflexes, roots and UMN versus LMN signs. Free, with a leaderboard." ur="Sahi tendon par tap karein, waqt par strike karein, phir reflex ko 0 se 4+ grade dein. Deep tendon reflexes, roots aur UMN/LMN seekhein. Free, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <ReflexHammerLoader />
    </div>
  );
}
