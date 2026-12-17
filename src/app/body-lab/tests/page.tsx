import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import CoachTool from "@/components/bodylab/CoachTool";
import { Ur } from "@/components/Ur";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import "../body-lab.css";

const url = "https://physionexusacademy.com/body-lab/tests";
export const metadata: Metadata = {
  title: "Special Test Coach: SLR, Hawkins, Neer, Thomas, Lachman, FABER | Body Lab",
  description: "Practise orthopaedic special tests with live camera feedback on the position and angles each test needs (SLR, Hawkins-Kennedy, Neer, Thomas, Lachman, FABER), with what a positive result means and a PDF. For practice and learning.",
  keywords: ["special tests physiotherapy", "SLR test", "Hawkins Kennedy test", "Neer test", "Thomas test", "Lachman test", "FABER test", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Special Test Coach | Physio Nexus Academy Body Lab", description: "Live camera feedback while you practise orthopaedic special tests.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><Stethoscope aria-hidden="true" /> <Ur en="Body Lab · Special-test coach" ur="Body Lab · Special test coach" /></p>
        <h1><Ur en="Practise special tests with live camera feedback" ur="Camera ki live rehnumai ke sath special tests practice karein" /></h1>
        <p><Ur en="Pick a test, take the position, and a live checklist shows whether the angles are right and what to adjust. Afterwards you see what a positive result means. The camera checks position and angles only: it cannot judge pain, end-feel or whether a real patient's test is positive." ur="Test chunein, position lein, aur live checklist dikhati hai ke angles sahi hain ya nahi aur kya theek karna hai. Baad mein dekhein ke positive nateeje ka kya matlab hai. Camera sirf position aur angles check karta hai: dard, end-feel ya asli marez ka test positive hai ya nahi, yeh nahi parakh sakta." /></p>
      </header>
      <div className="bl-wrap"><CoachTool kind="test" /></div>
    </div>
  );
}
