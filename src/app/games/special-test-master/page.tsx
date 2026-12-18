import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { SpecialTestMasterLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/special-test-master";
const description = "Name the orthopaedic special test from a clinical clue, a positive sign, an interpretation or the technique. Beat the clock, build streaks and climb from Student to Master. Free.";

export const metadata: Metadata = {
  title: "Special Test Master | Physiotherapy Learning Game",
  description,
  keywords: ["physiotherapy game", "Special Test Master", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Special Test Master | Physio Nexus Academy", description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Special Test Master | Physio Nexus Academy", description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Name that special test." ur="Special test ka naam batayein." /></h1>
        <p><Ur en={description} ur="Clinical clue, positive nishani, matlab ya tareeqa dekh kar special test ka naam batayein. Waqt se pehle jawab dein, streak banayein aur Student se Master tak pohanchein. Free." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <SpecialTestMasterLoader />
    </div>
  );
}
