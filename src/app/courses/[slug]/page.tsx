import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { courseBySlug, loadCourses, moduleHref } from "@/lib/courses/catalog";
import { CourseExam } from "./CourseExam";
import { CourseProgress } from "./CourseProgress";
import "../courses.css";

/** Cut at a word boundary (never mid-word, never after a joining word); keeps the "Title: subtitle" keywords. */
function wordClip(t: string, n: number): string {
  if (t.length <= n) return t;
  let out = t.slice(0, n + 1);
  const comma = out.lastIndexOf(",");
  out = out.slice(0, comma >= 24 ? comma : Math.max(out.lastIndexOf(" "), 24));
  return out.replace(/(?:[\s,;:—–-]+(?:and|or|the|a|an|of|to|in|on|for|with|from|vs))+$/i, "").replace(/[\s,;:—–-]+$/, "");
}

export const dynamicParams = false;
export const generateStaticParams = async () => (await loadCourses()).map((c) => ({ slug: c.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await courseBySlug((await params).slug);
  if (!c) return {};
  const clip = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);
  return {
    title: wordClip(c.title, 58),
    description: clip(`${c.tagline} ${c.modules.length} lessons, a timed exam (${c.passPercent}%) and a verifiable PNA certificate.`, 158),
    alternates: { canonical: `https://physionexusacademy.com/courses/${c.slug}` },
  };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = await courseBySlug((await params).slug);
  if (!c) notFound();
  const site = "https://physionexusacademy.com";
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Course",
      name: c.title,
      description: c.tagline,
      url: `${site}/courses/${c.slug}`,
      educationalLevel: c.level,
      inLanguage: ["en", "ur-Latn"],
      isAccessibleForFree: true,
      provider: { "@type": "EducationalOrganization", name: "Physio Nexus Academy", url: site },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: c.hours },
      hasPart: c.modules.slice(0, 60).map((m) => ({ "@type": "LearningResource", name: m.title, url: `${site}${moduleHref(m)}` })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: "Courses", item: `${site}/courses` },
        { "@type": "ListItem", position: 3, name: c.title, item: `${site}/courses/${c.slug}` },
      ],
    },
  ];
  return (
    <main className="cc-wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <p className="cc-kicker"><Link href="/courses">PNA Certified Courses</Link></p>
      <h1 className="cc-h1">{c.title}</h1>
      <p className="cc-lead">{c.tagline}</p>
      <p className="cc-meta">{c.level} · {c.hours}</p>
      <p className="cc-meta"><b>How this works:</b> 1) finish the {c.modules.length} modules below, 2) take the timed exam, 3) score {c.passPercent}% or more to get your certificate.</p>

      <h2 className="cc-h1" style={{ fontSize: 22, marginTop: 28 }}>Step 1 — Learn ({c.modules.length} modules)</h2>
      <ol className="cc-mods" data-course-lessons={c.modules.map((m) => m.lesson ?? "").join(",")}>
        {c.modules.map((m, i) => (
          <li key={moduleHref(m)} data-cc-lesson={m.lesson ?? ""}>
            <span className="n">{i + 1}</span>
            <div><Link href={moduleHref(m)}>{m.title}</Link><p>{m.blurb}</p></div>
          </li>
        ))}
      </ol>
      <CourseProgress firstHref={moduleHref(c.modules[0])} courseSlug={c.slug} />

      <h2 className="cc-h1" id="exam" style={{ fontSize: 22, marginTop: 28 }}>Step 2 — Take the exam and get your certificate</h2>
      <div className="cc-rules">
        <span>⏱ Every question has <b>{c.secondsPerQuestion} seconds</b>. When time ends, it moves on.</span>
        <span>✅ You need <b>{c.passPercent}%</b> to earn the certificate.</span>
        <span>🔁 If you do not pass, you can try again.</span>
        <span>🔐 You need a free My PNA account, so your certificate is saved to you.</span>
        <span>🎓 Pass, and your certificate appears right here, with its ID. It stays on this page whenever you sign in.</span>
      </div>
      <CourseExam slug={c.slug} title={c.title} />
    </main>
  );
}
