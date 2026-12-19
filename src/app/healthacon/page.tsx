import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { JourneyLoader } from "@/components/healthacon/JourneyLoader";

const url = "https://physionexusacademy.com/healthacon";
const title = "RehabVerse Home | AI-assisted telerehabilitation for women in Pakistan";
const description = "A demo of RehabVerse Home: women with pelvic floor problems, before pregnancy, after delivery or after a hysterectomy get therapist-led rehab at home, with an AI assistant that only helps. The physiotherapist diagnoses, writes the programme and releases each day.";

export const metadata: Metadata = {
  title, description,
  keywords: ["telerehabilitation Pakistan", "AI physiotherapy", "postnatal exercises", "Kegel exercises Pakistan", "pelvic floor physiotherapy at home", "women physiotherapy Pakistan", "RehabVerse"],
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
        <p className="hc-lead">Many women in Pakistan cannot visit a clinic every day: family duties, restrictions, no female expert nearby. Pelvic floor problems like leaking urine are common, yet many women feel too shy to ask. RehabVerse Home brings the therapist to them, with an AI assistant that <b>only helps</b>.</p>
        <ul className="hc-rules">
          <li><b>The physiotherapist</b> diagnoses, writes the programme and releases every next day.</li>
          <li><b>The AI</b> asks the history, explains the exercises and organises the feedback. It never diagnoses or prescribes.</li>
          <li><b>Warning signs</b> stop the programme and alert the therapist first.</li>
        </ul>
        <ol className="hc-rules">
          <li><b>1. She joins:</b> makes a free account on <Link href="/rehabverse/register">RehabVerse</Link>, then opens the <Link href="/rehabverse/start?pathway=women">women's health start</Link>: a few private taps (stage including after a hysterectomy, doctor's or surgeon's permission, warning signs), nothing embarrassing is counted.</li>
          <li><b>2. AI asks the history</b> in simple Roman Urdu or English and hands a short summary to the therapist. It never diagnoses.</li>
          <li><b>3. The therapist assesses</b>, writes the impression and chooses the Kegel and core exercises (or a pelvic floor game).</li>
          <li><b>4. She sees her day</b> with a 3D guide, voice in simple Urdu and camera form-check where the camera can help.</li>
          <li><b>5. Daily feedback</b> reaches the therapist with pain, difficulty and a colour: green, amber or red. The therapist then releases the next day.</li>
        </ol>
        <div className="hc-cta"><a href="#demo" className="go">Try it in 3 minutes</a><Link href="/healthacon/learn" className="alt">Women&apos;s health in simple words</Link><Link href="/rehabverse" className="alt">About RehabVerse</Link></div>
        <p className="hc-fine">Demo patients are invented and nothing here is saved. Exercise content is original and has not been clinician-reviewed. Camera angles are estimates, not measurements. This is exercise support, not a diagnosis or treatment.</p>
      </header>
      <JourneyLoader />
    </main>
  );
}
