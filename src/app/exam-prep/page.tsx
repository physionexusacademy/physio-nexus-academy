import type { Metadata } from "next";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { ExamPrep } from "@/components/tools/ExamPrep";

const url = "https://physionexusacademy.com/exam-prep";
export const metadata: Metadata = {
  title: "DHA, SCFHS and Gulf Physiotherapy Licensing Exam Practice | Physio Nexus Academy",
  description: "Free physiotherapy licensing exam practice for DHA, SCFHS (Saudi), MOH UAE, Qatar, Oman and Kuwait: question bank on the official SCFHS blueprint, timed mocks, weak-topic review and a PNA Teacher lesson for every concept.",
  alternates: { canonical: url },
  openGraph: { title: "Physiotherapy Licensing Exam Practice (DHA, SCFHS, Gulf) | PNA", description: "Free question bank, timed mocks and lessons for weak concepts.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <ExamPrep />;
}
