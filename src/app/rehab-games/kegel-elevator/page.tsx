import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import { KegelElevatorLoader } from "@/components/games/Loaders";
import "../../games/games.css";

const url = "https://physionexusacademy.com/rehab-games/kegel-elevator";

export const metadata: Metadata = {
  title: "Kegel Elevator | Pelvic Floor Exercise Game",
  description: "A guided pelvic floor hold game: squeeze and lift gently as the lift rises, let go as it comes down. It guides timing and breathing only. Free, runs in your browser.",
  keywords: ["rehab games", "physiotherapy exercise game", "pelvic floor exercise game", "Kegel game", "Kegel Elevator", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Kegel Elevator | Physio Nexus Academy", description: "A guided pelvic floor hold game: squeeze and lift gently as the lift rises, let go as it comes down. It guides timing and breathing only. Free, runs in your browser.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Kegel Elevator | Physio Nexus Academy", description: "A guided pelvic floor hold game: squeeze and lift gently as the lift rises, let go as it comes down. It guides timing and breathing only. Free, runs in your browser.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="gm-page">
      <header className="gm-hero">
        <p className="gm-eyebrow"><Activity aria-hidden="true" /> <Ur en="Rehab Games" ur="Rehab Games" /></p>
        <h1><Ur en="Squeeze, lift and hold. Raise the lift." ur="Dabayein, upar khinchein aur hold karein. Lift ko upar le jayein." /></h1>
        <p><Ur en="A guided pelvic floor hold game: squeeze and lift gently as the lift rises, let go as it comes down. It guides timing and breathing only. Free, runs in your browser." ur="Aik taang par balance karein aur gend ko rassi par rakhein. Camera se aap ka hilna napne wali balance game. Free, browser mein chalti hai." /></p>
        <Link className="gm-back" href="/rehab-games"><Ur en="All Rehab Games" ur="Tamam Rehab Games" /></Link>
      </header>
      <KegelElevatorLoader />
    </div>
  );
}
