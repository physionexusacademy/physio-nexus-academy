import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Ur } from "@/components/Ur";
import { ClinicTycoonLoader } from "@/components/games/Loaders";
import "../games.css";

const url = "https://physionexusacademy.com/games/clinic-tycoon";
const description = "Run your own physiotherapy clinic for 14 days. Choose evidence-based treatments, spot red flags, earn reputation and upgrade your clinic. Free, with a leaderboard.";

export const metadata: Metadata = {
  title: "Clinic Tycoon | Physiotherapy Learning Game",
  description,
  keywords: ["physiotherapy game", "Clinic Tycoon", "physiotherapy students", "learn anatomy by playing", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Clinic Tycoon | Physio Nexus Academy", description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Clinic Tycoon | Physio Nexus Academy", description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Gamepad2 aria-hidden="true" /> <Ur en="PNA Games" ur="PNA Games" /></p>
        <h1><Ur en="Build the best clinic." ur="Sab se behtareen clinic banayein." /></h1>
        <p><Ur en={description} ur="14 din apna physiotherapy clinic chalayein. Saboot par mabni ilaaj chunein, red flags pehchanein, reputation kamayein aur clinic upgrade karein. Free, leaderboard ke saath." /></p>
        <Link className="gm-back" href="/games"><Ur en="All games" ur="Tamam games" /></Link>
      </header>
      <ClinicTycoonLoader />
    </div>
  );
}
