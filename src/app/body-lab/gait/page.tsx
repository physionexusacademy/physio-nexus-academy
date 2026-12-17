import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import { Footprints } from "lucide-react";
import { Ur } from "@/components/Ur";
import GaitTool from "./GaitTool";
import "../body-lab.css";

const url = "https://physionexusacademy.com/body-lab/gait";
export const metadata: Metadata = {
  title: "Gait Check With Your Phone | Body Lab",
  description: "Free gait screening with your phone camera or an uploaded video: cadence, pelvic tilt, trunk sway and foot-lift difference, with possible contributing factors and a PDF. Screening aid, nothing uploaded.",
  keywords: ["gait analysis", "gait analysis app", "Trendelenburg gait", "walking analysis physiotherapy", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Gait Check | Physio Nexus Academy Body Lab", description: "Free phone-camera gait screening with a PDF of the result.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><Footprints aria-hidden="true" /> <Ur en="Body Lab · Gait check" ur="Body Lab · Chaal ka jaiza" /></p>
        <h1><Ur en="Check how you walk, with your phone" ur="Phone se apni chaal check karein" /></h1>
        <p><Ur en="Record yourself walking, or upload a video. The camera reads body points on your device and shows pelvic tilt, trunk sway, step rhythm and left-right differences, then lists what could be contributing. It is a screening aid, not a diagnosis." ur="Chalte hue apni recording karein, ya video upload karein. Camera aap ke device par jism ke points parhta hai aur pelvis ka jhukao, trunk ka hilna, qadam ki raftaar aur dayen-bayen ka farq dikhata hai, phir mumkina wajoohaat batata hai. Yeh screening ka zariya hai, tashkhees nahi." /></p>
      </header>
      <div className="bl-wrap"><GaitTool /></div>
    </div>
  );
}
