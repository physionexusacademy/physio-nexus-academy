import type { Metadata } from "next";
import { Hand } from "lucide-react";
import CoachTool from "@/components/bodylab/CoachTool";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import "../body-lab.css";

const url = "https://physionexusacademy.com/body-lab/manual";
export const metadata: Metadata = {
  title: "Manual Therapy Practice Coach: Posture, Set-up and Rhythm | Body Lab",
  description: "Practise manual therapy with live camera feedback: your own posture and body mechanics, the patient's set-up position, and the rhythm of a mobilisation oscillation. The camera checks position and timing, never force.",
  keywords: ["manual therapy practice", "mobilisation rhythm", "therapist posture", "physiotherapy student practice", "Maitland oscillation", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Manual Therapy Practice Coach | Physio Nexus Academy Body Lab", description: "Live camera feedback on posture, set-up and rhythm for manual therapy practice.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><Hand aria-hidden="true" /> <Ur en="Body Lab · Manual therapy practice" ur="Body Lab · Manual therapy practice" /></p>
        <h1><Ur en="Practise manual therapy and get told what to fix" ur="Manual therapy practice karein aur jaanein kya theek karna hai" /></h1>
        <p><Ur en="Check your own posture, the patient's set-up position and the rhythm of a mobilisation oscillation. The camera sees body position and timing only. It cannot feel or measure the force, the grade or the end-feel, so your teacher or clinician still checks those." ur="Apni posture, marez ki set-up position aur mobilisation oscillation ki rhythm check karein. Camera sirf jism ki position aur timing dekhta hai. Woh zor, grade ya end-feel mehsoos ya nap nahi sakta, in ko aap ka teacher ya clinician hi check karta hai." /></p>
      </header>
      <div className="bl-wrap"><CoachTool kind="manual" /></div>
    </div>
  );
}
