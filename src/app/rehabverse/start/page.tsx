import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { IntakeAssistantLoader } from "@/components/rehabverse/IntakeAssistantLoader";
import { WomenIntakeLoader } from "@/components/rehabverse/WomenIntakeLoader";
import { IntakeWizardLoader } from "@/components/rehabverse/IntakeWizardLoader";
import { aiAssistAllowed } from "@/lib/rehabverse/ai-access";
import { requirePatient } from "@/lib/rehabverse/guard";

export const metadata: Metadata = { title: "Symptom assessment", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OPEN = ["submitted", "needs_clinical_assessment", "in_review", "cleared_for_programme"];

export default async function StartPage({ searchParams }: { searchParams: Promise<{ pathway?: string }> }) {
  const { pathway } = await searchParams;
  const overview = await requirePatient();
  // One open assessment at a time: if one is waiting, or a programme exists, go to the dashboard.
  const assessments = overview.assessments ?? [];
  const live = overview.programme && ["active", "paused"].includes(overview.programme.status);
  const drafting = !overview.programme && assessments[0]?.status === "programme_created"; // programme being prepared
  if (live || drafting || assessments.some((a) => OPEN.includes(a.status))) redirect("/rehabverse/me");
  // A patient whose physiotherapist switched the AI assistant on talks with it (and can always choose the normal form); everyone else sees the form, unchanged.
  const assistant = await aiAssistAllowed();
  // Opt-in women's health start (?pathway=women): a private tap-only step first, then the same assessment. The default start is unchanged.
  if (pathway === "women") return <div className="container-content pb-16 pt-6 sm:pt-10"><WomenIntakeLoader assistant={assistant} ageYears={overview.patient?.age_years} /></div>;
  return (
    <div className="container-content pb-16 pt-6 sm:pt-10">
      {assistant ? <IntakeAssistantLoader ageYears={overview.patient?.age_years} /> : <IntakeWizardLoader ageYears={overview.patient?.age_years} />}
    </div>
  );
}
