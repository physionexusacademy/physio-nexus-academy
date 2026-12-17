import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { NeuroClinicLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/neuro-clinic";

export const metadata: Metadata = {
  title: "Neuro Clinic | Physiotherapy Learning Game",
  description: "Examine a 3D patient: test muscle power (myotomes), pin-prick at key dermatome points and tendon reflexes to find the nerve root level. Free, with a leaderboard.",
  keywords: ["physiotherapy game", "Neuro Clinic", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Neuro Clinic | Physio Nexus Academy", description: "Examine a 3D patient: test muscle power (myotomes), pin-prick at key dermatome points and tendon reflexes to find the nerve root level. Free, with a leaderboard.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Neuro Clinic | Physio Nexus Academy", description: "Examine a 3D patient: test muscle power (myotomes), pin-prick at key dermatome points and tendon reflexes to find the nerve root level. Free, with a leaderboard.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Examine. Deduce. Find the level." ur="Muaina karein. Nateeja nikalein. Level dhoondein." /></h1>
        <p><Ur en="Examine a 3D patient: test muscle power (myotomes), pin-prick at key dermatome points and tendon reflexes to find the nerve root level. Free, with a leaderboard." ur="3D mareez ka muaina karein: muscle ki taqat (myotomes), key dermatome points par pin aur tendon reflexes se nerve root level dhoondein. Free, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <NeuroClinicLoader />
    </div>
  );
}
