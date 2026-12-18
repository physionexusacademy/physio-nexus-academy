import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { MarchParadeLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/march-parade";

export const metadata: Metadata = {
  title: "March Parade | Camera Exercise Game",
  description: "March on the spot and lift your knees to the drum. A hip flexion exercise game that measures knee lift with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "March Parade", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "March Parade | Physio Nexus Academy", description: "March on the spot and lift your knees to the drum. A hip flexion exercise game that measures knee lift with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "March Parade | Physio Nexus Academy", description: "March on the spot and lift your knees to the drum. A hip flexion exercise game that measures knee lift with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Lift your knees. Join the parade." ur="Lift your knees. Join the parade." /></h1>
        <p><Ur en="March on the spot and lift your knees to the drum. A hip flexion exercise game that measures knee lift with your camera. Free, runs in your browser." ur="Jagah par march karein aur dhol par ghutne uthayein. Hip flexion ki exercise game jo camera se ghutne ki uchai napti hai. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <MarchParadeLoader />
    </div>
  );
}
