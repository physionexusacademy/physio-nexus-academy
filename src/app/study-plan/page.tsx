import type { Metadata } from "next";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { StudyPlan } from "@/components/tools/StudyPlan";

const url = "https://physionexusacademy.com/study-plan";
export const metadata: Metadata = {
  title: "Personal Physiotherapy Study Plan | Physio Nexus Academy",
  description: "Tell us your goal, weeks and daily time, and get a day-by-day physiotherapy study plan with the right PNA lessons, skills practice, mock exams and revision. Free.",
  alternates: { canonical: url },
  openGraph: { title: "Personal Physiotherapy Study Plan | PNA", description: "A day-by-day plan built from your goal and your time.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return <StudyPlan />;
}
