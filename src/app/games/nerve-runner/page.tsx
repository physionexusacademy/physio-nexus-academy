import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { NerveRunnerLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/nerve-runner";

export const metadata: Metadata = {
  title: "Nerve Runner | Physiotherapy Learning Game",
  description: "Run down the nerve and steer to the right peripheral nerve for each muscle or clinical sign. Free arcade game for physiotherapy students with a leaderboard.",
  keywords: ["physiotherapy game", "Nerve Runner", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Nerve Runner | Physio Nexus Academy", description: "Run down the nerve and steer to the right peripheral nerve for each muscle or clinical sign. Free arcade game for physiotherapy students with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Nerve Runner | Physio Nexus Academy", description: "Run down the nerve and steer to the right peripheral nerve for each muscle or clinical sign. Free arcade game for physiotherapy students with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Run the nerve. Pick the right one." ur="Nerve mein daudein. Sahi nerve chunein." /></h1>
        <p><Ur en="Run down the nerve and steer to the right peripheral nerve for each muscle or clinical sign. Free arcade game for physiotherapy students with a leaderboard." ur="Muscle ya clinical sign ke liye sahi nerve chunein aur nerve ke andar daudein. Physiotherapy students ke liye free arcade game, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <NerveRunnerLoader />
    </div>
  );
}
