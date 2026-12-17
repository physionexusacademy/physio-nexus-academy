import type { Metadata } from "next";
import { Ruler } from "lucide-react";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import RomTool from "./RomTool";
import "../body-lab.css";

const url = "https://physionexusacademy.com/body-lab/rom";
export const metadata: Metadata = {
  title: "Range of Motion Check With Your Phone | Body Lab",
  description: "Free joint range-of-motion screen with your phone camera or a video: knee, elbow, shoulder, hip and trunk, compared with the usual range, with possible limiting factors and a PDF. A screening aid, nothing uploaded.",
  keywords: ["range of motion", "goniometer app", "knee flexion measurement", "shoulder abduction range", "joint ROM", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Range of Motion | Physio Nexus Academy Body Lab", description: "Free phone-camera joint range-of-motion screen with a PDF of the result.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><Ruler aria-hidden="true" /> <Ur en="Body Lab · Range of motion" ur="Body Lab · Joint ki range" /></p>
        <h1><Ur en="Measure how far a joint moves, with your phone" ur="Phone se napein ke joint kitna hilta hai" /></h1>
        <p><Ur en="Pick a joint and a side, do the movement slowly, and the camera reads the angle on your device and compares it with the usual range. It is a screening estimate (about 6 degrees of error), not a replacement for a goniometer or a clinician." ur="Joint aur taraf chunein, harkat dheere karein, aur camera aap ke device par angle parh kar aam range se muqabla karta hai. Yeh screening ka andaza hai (taqriban 6 degree ghalti), goniometer ya clinician ka mutabadil nahi." /></p>
      </header>
      <div className="bl-wrap"><RomTool /></div>
    </div>
  );
}
