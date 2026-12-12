import type { Metadata } from "next";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { MockExam } from "@/components/tools/MockExam";

const url = "https://physionexusacademy.com/mock-exam";
export const metadata: Metadata = {
  title: "Physiotherapy Mock Exam | Physio Nexus Academy",
  description: "Timed physiotherapy mock exams by topic: pick a topic and length, get a score, your weak topics and the exact lesson to revise. Free from Physio Nexus Academy.",
  alternates: { canonical: url },
  openGraph: { title: "Physiotherapy Mock Exam | PNA", description: "Timed topic-wise mock exams with weak-topic revision links.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <MockExam />;
}
