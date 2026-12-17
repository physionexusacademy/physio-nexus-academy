import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Ur } from "@/components/Ur";
import MysteryClient from "./MysteryClient";
import "./mystery.css";

const url = "https://physionexusacademy.com/mystery";

export const metadata: Metadata = {
  title: "Mystery Patient | Daily Physiotherapy Diagnosis Game",
  description: "A new physiotherapy mystery every day. Read one clue at a time, guess the diagnosis in six tries and share your result on WhatsApp. Free, from Physio Nexus Academy.",
  keywords: ["physiotherapy game", "guess the diagnosis", "daily physiotherapy quiz", "clinical reasoning game", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Mystery Patient | Physio Nexus Academy", description: "One physiotherapy mystery a day. Fewer clues used means a better score.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  twitter: { card: "summary_large_image", title: "Mystery Patient | Physio Nexus Academy", description: "One physiotherapy mystery a day. Fewer clues used means a better score.", images: ["https://physionexusacademy.com/images/pna-logo.png"] },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="my-page">
      <header className="my-hero">
        <p className="my-eyebrow"><Search aria-hidden="true" /> <Ur en="PNA Mystery Patient" ur="PNA Mystery Patient" /></p>
        <h1><Ur en="Can you diagnose today's patient?" ur="Kya aap aaj ke mareez ki tashkhees kar sakte hain?" /></h1>
        <p><Ur en="One new case every day. You get one clue at a time, six in all. Guess early for a better score, keep your streak alive and challenge your friends on WhatsApp. A game for learning, not a medical tool." ur="Roz aik naya case. Aap ko aik waqt mein aik clue milta hai, kul chhe. Jaldi sahi guess karein to behtar score, streak qaim rakhein aur doston ko WhatsApp par challenge karein. Seekhne ka khel hai, tibbi tool nahi." /></p>
      </header>
      <MysteryClient />
    </div>
  );
}
