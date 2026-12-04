import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudyLoader } from "@/components/rehabverse/StudyLoader";
import { rpc } from "@/lib/rehabverse/api";
import { requirePatient } from "@/lib/rehabverse/guard";
import type { MyStudy } from "@/app/rehabverse/study-actions";

export const metadata: Metadata = { title: "The research study", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The study screen for a participant. Anyone who is not in the study is sent back; nothing here depends on the group. */
export default async function StudyRoute() {
  const { patient } = await requirePatient();
  const study = await rpc<MyStudy>("rehab_my_study").catch(() => ({ in_study: false }) as MyStudy);
  if (!study.in_study) redirect("/rehabverse/me");
  return <StudyLoader study={study} language={(patient as { preferred_language?: string }).preferred_language === "ru" ? "ru" : "en"} />;
}
