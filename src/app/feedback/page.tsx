import type { Metadata } from "next";
import { NexusHero } from "@/components/nexus/NexusHero";
import { FeedbackForm } from "./FeedbackForm";

export const metadata: Metadata = {
  title: "Share your experience | Physio Nexus Academy",
  description: "Tell us what Physio Nexus Academy was like for you: what helped and what we should improve.",
  alternates: { canonical: "https://physionexusacademy.com/feedback" },
  robots: { index: false, follow: true },
};

export default function FeedbackPage() {
  return (
    <>
      <NexusHero
        kicker="Your voice"
        title={<>Share your <span className="nx-gradient-text">experience</span></>}
        lead="A few honest sentences help the next student, physiotherapist or patient decide, and show us what to improve."
        crumbs={[{ label: "Feedback" }]}
      />
      <div className="container-content section-padding !pt-10">
        <div className="mx-auto max-w-2xl"><FeedbackForm /></div>
      </div>
    </>
  );
}
