import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { MuscleSnapLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/muscle-snap";
const description = "Beat the clock on a 3D patient: tap where each muscle starts and ends, or name its action. Combos, lives and a leaderboard. Free.";

export const metadata: Metadata = {
  title: "Muscle Snap | Physiotherapy Learning Game",
  description,
  keywords: ["physiotherapy game", "Muscle Snap", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Muscle Snap | Physio Nexus Academy", description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Muscle Snap | Physio Nexus Academy", description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Snap to the muscle." ur="Muscle tak pohanchein, jaldi se." /></h1>
        <p><Ur en={description} ur="3D mareez par waqt se pehle tap karein ke har muscle kahan se shuru aur kahan khatam hota hai, ya uska action batayein. Combo, lives aur leaderboard. Free." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <MuscleSnapLoader />
    </div>
  );
}
