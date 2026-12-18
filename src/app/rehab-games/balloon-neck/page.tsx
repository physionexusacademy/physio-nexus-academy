import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { BalloonNeckLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/balloon-neck";

export const metadata: Metadata = {
  title: "Balloon Neck | Camera Exercise Game",
  description: "Turn your head to pop balloons. A gentle neck rotation exercise game that watches your face with your camera. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "camera exercise game", "Balloon Neck", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Balloon Neck | Physio Nexus Academy", description: "Turn your head to pop balloons. A gentle neck rotation exercise game that watches your face with your camera. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Balloon Neck | Physio Nexus Academy", description: "Turn your head to pop balloons. A gentle neck rotation exercise game that watches your face with your camera. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Turn your head. Pop the balloons." ur="Turn your head. Pop the balloons." /></h1>
        <p><Ur en="Turn your head to pop balloons. A gentle neck rotation exercise game that watches your face with your camera. Free, runs in your browser." ur="Sar ghuma kar gubbare phorein. Gardan ghumane ki narm exercise game jo camera se aap ka chehra dekhti hai. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <BalloonNeckLoader />
    </div>
  );
}
