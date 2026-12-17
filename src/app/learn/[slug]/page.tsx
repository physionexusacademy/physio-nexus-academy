import { fitDescription, fitTitle } from "@/lib/seo/text";
import { DEFAULT_OG_IMAGES, DEFAULT_TWITTER_IMAGES } from "@/lib/seo/og";
import { withSeoOverride } from "@/lib/seo/overrides";
import { ReviewedBy } from "@/components/ReviewedBy";
import { CourseBanner } from "@/components/courses/CourseBanner";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock3, GraduationCap, Layers, Target } from "lucide-react";
import { getLessonMeta, loadConceptLessons, loadLessonIndex } from "@/lib/teacher/lesson-index";
import { areaName, explorerHref, forLecture } from "@/lib/anatomy-explorer/links";
import { relatedLessons } from "@/lib/teacher/related-lessons";
import { RelatedLessons } from "@/components/teacher/RelatedLessons";
import { BookTrail } from "@/components/university/BookTrail";
import { LessonPlayer } from "@/components/teacher/LessonPlayer";
import type { TeacherLesson } from "@/lib/teacher/types";
import { conditionsLinkingTo } from "@/lib/related";
import { LessonReadableText, loadLessonBody, lessonFaq } from "@/components/teacher/LessonReadableText";
import { UsedInConditions } from "@/components/related/RelatedPanel";

const siteUrl = "https://physionexusacademy.com";

export async function generateStaticParams() {
  return (await loadConceptLessons()).map((lesson) => ({ slug: lesson.slug }));
}

// Cloudflare (OpenNext) has no incremental cache configured, so pages must be
// renderable on demand. `false` makes the Worker return 404 for every slug.
// Unknown slugs still 404 through notFound() below.
export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lesson = await getLessonMeta(slug);
  if (!lesson || lesson.kind !== "concept") return {};
  const url = `${siteUrl}/learn/${lesson.slug}`;
  // "By the end, you'll …" wastes 19 characters of the snippet: state the promise directly.
  const goal = lesson.goal.en.replace(/^By the end,?\s+you['’]ll\s+/i, "You'll ");
  const description = fitDescription(`${lesson.hook.en} ${goal}`, "A step-by-step PNA Teacher lesson in English and Roman Urdu.");
  return withSeoOverride(`/learn/${lesson.slug}`, {
    title: { absolute: `${fitTitle(lesson.title, 40)} | PNA Teacher` },
    description,
    alternates: { canonical: url },
    openGraph: { title: `${lesson.title} — Explained Simply`, description, url, type: "article", siteName: "Physio Nexus Academy", locale: "en_PK", images: DEFAULT_OG_IMAGES },
    twitter: { card: "summary_large_image", title: `${lesson.title} — Explained Simply`, description, images: DEFAULT_TWITTER_IMAGES },
  });
}

export default async function TeacherLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Manual Therapy chapters are taught inside their own encyclopedia page.
  const lesson = await getLessonMeta(slug);
  if (lesson?.kind === "manual") permanentRedirect(`/manual-therapy/${slug}#pna-teacher`);
  if (!lesson) notFound();

  const body = await loadLessonBody(lesson.slug);
  const faq = lessonFaq(body);
  const faqLd = faq.length
    ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }
    : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["LearningResource", "MedicalWebPage"],
    about: { "@type": "MedicalEntity", name: lesson.title },
    name: lesson.title,
    description: lesson.goal.en,
    url: `${siteUrl}/learn/${lesson.slug}`,
    learningResourceType: "Interactive lesson",
    educationalLevel: lesson.level,
    audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: lesson.bestFor },
    timeRequired: `PT${lesson.minutes}M`,
    inLanguage: ["en", "ur-Latn"],
    isAccessibleForFree: true,
    teaches: lesson.summaryEn,
    provider: { "@type": "EducationalOrganization", name: "Physio Nexus Academy", url: siteUrl },
  };

  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "PNA Teacher", item: `${siteUrl}/learn` },
      { "@type": "ListItem", position: 3, name: lesson.title, item: `${siteUrl}/learn/${lesson.slug}` },
    ],
  };
  const related = relatedLessons(lesson, await loadLessonIndex());
  const bodyView = forLecture(lesson.title, lesson.area);

  return (
    <div className="container-content pb-16 pt-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {faqLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-3xl">
        <Link href="/learn" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-800">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> PNA Teacher
        </Link>
        <BookTrail slug={lesson.slug} where="top" />
        <header className="mt-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal-700">{lesson.area}</p>
          <h1 className="mt-1.5 text-3xl font-bold leading-tight text-navy-800 sm:text-4xl">{lesson.title}</h1>
          <ReviewedBy className="mt-2" />
          <p className="mt-3 text-base leading-7 text-slate-600 sm:text-lg">{lesson.hook.en}</p>
          <ul className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-slate-200">
              <Clock3 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" /> {lesson.minutes} min
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-slate-200">
              <GraduationCap className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" /> {lesson.bestFor}
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-slate-200">
              <Target className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" /> {lesson.checks} checks
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-slate-200">
              <Layers className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" /> {lesson.flashcardCount} flashcards
            </li>
          </ul>
        </header>
      </div>


      <div className="mt-6">
        <LessonPlayer meta={lesson} />
      </div>
      <LessonReadableText body={body} />
      <CourseBanner lessonSlug={lesson.slug} />
      <BookTrail slug={lesson.slug} where="bottom" />
      <div className="mx-auto mt-8 max-w-3xl space-y-4">
        {bodyView?.area ? (
          <a href={explorerHref(bodyView)} className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-bold text-teal-900 hover:border-teal-400">
            <span>See the {areaName(bodyView.area)} in the 3D body: rotate it, hide layers, tap any structure</span>
            <ArrowRight className="h-4 w-4 flex-none" aria-hidden="true" />
          </a>
        ) : null}
        <RelatedLessons lessons={related} area={lesson.area} />
        <UsedInConditions links={await conditionsLinkingTo(lesson.href)} title="Use this lesson with these conditions" />
      </div>
    </div>
  );
}
