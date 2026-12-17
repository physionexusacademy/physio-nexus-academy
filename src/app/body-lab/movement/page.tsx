import type { Metadata } from "next";
import { PersonStanding } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import MovementTool from "./MovementTool";
import "../body-lab.css";

const url = "https://physionexusacademy.com/body-lab/movement";
export const metadata: Metadata = {
  title: "Movement Screen: Squat and Single-Leg Stance | Body Lab",
  description: "Free squat and single-leg balance screen with your phone camera or a video: knee drift, hip shift, depth, hold time and pelvic drop, with possible contributing factors and a PDF. A screening aid, nothing uploaded.",
  keywords: ["squat assessment", "knee valgus", "single leg stance test", "movement screen", "Trendelenburg", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Movement Screen | Physio Nexus Academy Body Lab", description: "Free phone-camera squat and single-leg screen with a PDF of the result.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><PersonStanding aria-hidden="true" /> <Ur en="Body Lab · Movement screen" ur="Body Lab · Harkat ka jaiza" /></p>
        <h1><Ur en="Screen a squat or a one-leg stance" ur="Squat ya ek taang par khade hone ka jaiza lein" /></h1>
        <p><Ur en="Do the movement in front of your phone, or upload a video. The camera measures knee drift, hip shift, squat depth, hold time and pelvic drop on your device, then lists what could be contributing and which PNA lesson to read. A screening aid, not a diagnosis." ur="Phone ke samne harkat karein, ya video upload karein. Camera aap ke device par knee ka andar jana, hip shift, squat ki gehrai, hold ka waqt aur pelvis ka girna napta hai, phir mumkina wajoohaat aur PNA ka lesson batata hai. Screening ka zariya hai, tashkhees nahi." /></p>
      </header>
      <div className="bl-wrap"><MovementTool /></div>
    </div>
  );
}
