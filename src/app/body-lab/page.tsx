import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import { Activity } from "lucide-react";
import { Ur } from "@/components/Ur";
import BodyLabClient from "./BodyLabClient";
import "./body-lab.css";

const url = "https://physionexusacademy.com/body-lab";

export const metadata: Metadata = {
  title: "Body Lab | Free Posture, Gait and Movement Screening",
  description: "PNA Body Lab: free phone-camera posture scan, gait, movement and range-of-motion screening. Pick one tool or several and download a PDF of only the results you choose. Nothing is uploaded.",
  keywords: ["posture scan", "gait analysis", "movement screen", "range of motion", "physiotherapy tools", "Physio Nexus Academy"],
  alternates: { canonical: url },
  openGraph: { title: "Body Lab | Physio Nexus Academy", description: "Free phone-camera posture, gait and movement screening with a PDF of the results you choose.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <div className="bl-page">
      <header className="bl-hero">
        <p className="bl-eyebrow"><Activity aria-hidden="true" /> <Ur en="PNA Body Lab" ur="PNA Body Lab" /></p>
        <h1><Ur en="Screen posture and movement with your phone camera" ur="Apne phone camera se posture aur harkat ki screening karein" /></h1>
        <p><Ur en="Use one tool or several, then download a PDF of only the results you pick. It is a learning and screening aid, not a diagnosis. Everything runs on your device and nothing is uploaded." ur="Aik ya kai tools use karein, phir sirf chune hue nateejon ki PDF download karein. Yeh seekhne aur screening ka zariya hai, tashkhees nahi. Sab kuch aap ke device par chalta hai, kuch upload nahi hota." /></p>
      </header>
      <BodyLabClient />
    </div>
  );
}
