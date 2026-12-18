import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { FractureLaneLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/fracture-lane";

export const metadata: Metadata = {
  title: "Fracture Fast-Lane | Physiotherapy Learning Game",
  description: "Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue. Free arcade game for physiotherapy students with a leaderboard.",
  keywords: ["physiotherapy game", "Fracture Fast-Lane", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Fracture Fast-Lane | Physio Nexus Academy", description: "Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue. Free arcade game for physiotherapy students with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Fracture Fast-Lane | Physio Nexus Academy", description: "Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue. Free arcade game for physiotherapy students with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Name the fracture. Fast." ur="Name the fracture. Fast." /></h1>
        <p><Ur en="Speed through the bone corridor and steer to the right fracture for each injury, mechanism or X-ray clue. Free arcade game for physiotherapy students with a leaderboard." ur="Haddi ke corridor mein daudein aur har chot, mechanism ya X-ray clue ke liye sahi fracture chunein. Physiotherapy students ke liye free arcade game." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <FractureLaneLoader />
    </div>
  );
}
