import type { Metadata } from "next";
import { NexusHero } from "@/components/nexus/NexusHero";
import { FeedbackForm } from "./FeedbackForm";
import { GOOGLE_REVIEW_URL } from "@/lib/site-config";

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
        <div className="mx-auto max-w-2xl space-y-6">
          <FeedbackForm />
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
            Would you also like to review us publicly on Google? It helps other learners and patients find PNA.{" "}
            <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-700 underline-offset-2 hover:underline">Write a Google review</a>
          </p>
        </div>
      </div>
    </>
  );
}
