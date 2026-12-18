import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { JourneyLoader } from "@/components/healthacon/JourneyLoader";

const url = "https://physionexusacademy.com/healthacon";
const title = "RehabVerse Home | AI-assisted telerehabilitation for women and stroke patients in Pakistan";
const description = "A demo of RehabVerse Home: women after delivery, before pregnancy and stroke patients get therapist-led rehab at home, with an AI assistant that only helps. The physiotherapist diagnoses, writes the programme and releases each day.";

export const metadata: Metadata = {
  title, description,
  keywords: ["telerehabilitation Pakistan", "AI physiotherapy", "postnatal exercises", "stroke rehabilitation at home", "women physiotherapy Pakistan", "RehabVerse"],
  alternates: { canonical: url },
  openGraph: { title, description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title, description, images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <main className="hc-page">
      <header className="hc-hero">
        <p className="hc-eyebrow">PNA RehabVerse · HealthaCon demo</p>
        <h1>Rehab at home, led by a physiotherapist, helped by AI.</h1>
        <p className="hc-lead">Many women in Pakistan cannot visit a clinic every day: family duties, restrictions, no female expert nearby. Stroke patients cannot afford daily visits or home physio. RehabVerse Home brings the therapist to them, with an AI assistant that <b>only helps</b>.</p>
        <ul className="hc-rules">
          <li><b>The physiotherapist</b> diagnoses, writes the programme and releases every next day.</li>
          <li><b>The AI</b> asks the history, explains the exercises and organises the feedback. It never diagnoses or prescribes.</li>
          <li><b>Warning signs</b> stop the programme and alert the therapist first.</li>
        </ul>
        <div className="hc-cta"><a href="#demo" className="go">Try it in 3 minutes</a><Link href="/rehabverse" className="alt">About RehabVerse</Link></div>
        <p className="hc-fine">Demo patients are invented and nothing here is saved. Exercise content is original and has not been clinician-reviewed. Camera angles are estimates, not measurements. This is exercise support, not a diagnosis or treatment.</p>
      </header>
      <JourneyLoader />
    </main>
  );
}
