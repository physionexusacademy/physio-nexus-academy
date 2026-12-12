/**
 * PNA Academia: one prebuilt route for the campus (/academia) and the five years (/academia/year/<n>). Each course is a full section of
 * its year's page (/academia/year/<n>#dpt-101), so there are six prebuilt pages, not forty-six: every prebuilt page adds entries to the
 * manifests that the Cloudflare worker carries. The curriculum is read from disk at build time (src/lib/university/load.ts), never bundled.
 */
import { fitDescription } from "@/lib/seo/text";
import { DEFAULT_OG_IMAGES, DEFAULT_TWITTER_IMAGES } from "@/lib/seo/og";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookMarked, BookOpenCheck, CheckCircle2, Clock3, Layers, PersonStanding, PlayCircle, Target, Trophy } from "lucide-react";
import { courseStats, loadCurriculum, yearStats } from "@/lib/university/load";
import { courseSlug, roman, type UniCourse, type UniYear } from "@/lib/university/types";
import { Crest } from "@/components/university/Crest";
import { Admission } from "@/components/university/Admission";
import { UniProgress } from "@/components/university/UniProgress";
import { dptYear } from "@/lib/university/year-label";
import { CourseOutline } from "@/components/university/CourseOutline";
import { CourseBody } from "@/components/university/CourseBody";

export const dynamic = "force-static";
export const dynamicParams = false;
type Props = { params: Promise<{ slug?: string[] }> };
const site = "https://physionexusacademy.com";

export async function generateStaticParams() {
  const data = await loadCurriculum();
  return [{ slug: [] }, ...data.years.map((y) => ({ slug: ["year", String(y.n)] }))];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug = [] } = await params;
  if (slug.length === 0) {
    const url = `${site}/academia`;
    return {
      title: { absolute: "PNA Academia: DPT Year 1 to 5, Every Core Subject | PNA" },
      description: "Study the DPT year by year: 47 core courses in the HEC semester order, from Anatomy to Research, with outlines, learning outcomes, textbooks and PNA Teacher lectures. Free.",
      alternates: { canonical: url },
      openGraph: { title: "PNA Academia — 5-Year DPT Learning Programme", description: "DPT Year 1 to 5: every core course, outlined and taught.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
    };
  }
  const y = slug[0] === "year" && slug.length === 2 ? (await loadCurriculum()).years.find((x) => String(x.n) === slug[1]) : undefined;
  if (!y) return {};
  return {
    title: { absolute: `${dptYear(y.n)} (${y.name}) Courses | PNA Academia` },
    description: fitDescription(`DPT Year ${y.n} (${y.tagline.toLowerCase()}): ${y.courses.map((c) => c.title).join(", ")}. Outlines, outcomes, textbooks and lectures.`, "Free DPT course outlines and lectures."),
    alternates: { canonical: `${site}/academia/year/${y.n}` },
  };
}

export default async function UniversityPage({ params }: Props) {
  const { slug = [] } = await params;
  if (slug.length === 0) return <CampusView />;
  if (slug[0] === "year" && slug.length === 2) return <YearView n={slug[1]} />;
  notFound();
}

async function CampusView() {
  const data = await loadCurriculum();
  const stats = data.years.map(yearStats);
  const total = { courses: stats.reduce((a, s) => a + s.courses, 0), topics: stats.reduce((a, s) => a + s.topics, 0), ready: stats.reduce((a, s) => a + s.ready, 0) };
  const ld = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: "PNA Academia: 5-Year DPT Learning Programme (Physio Nexus Academy)",
    description: "A free learning resource that follows the DPT syllabus, Year 1 to 5. Not a degree-awarding institution.",
    provider: { "@type": "Organization", name: "Physio Nexus Academy", url: "https://physionexusacademy.com" },
    url: `${site}/academia`,
  };
  return (
    <div className="uni-campus">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="uni-hero">
        <div className="uni-hero-sky" aria-hidden="true" />
        <div className="uni-wrap uni-hero-grid">
          <div className="uni-hero-copy">
            <Crest size={104} className="uni-hero-crest" />
            <p className="uni-kicker">Physio Nexus Academy presents</p>
            <h1 className="uni-display">PNA Academia</h1>
            <p className="uni-hero-school">5-Year DPT Learning Programme</p>
            <p className="uni-hero-lead">
              Five years. Every core subject, from your first anatomy lecture to your final research project — outlined like the world&apos;s best
              universities, and taught step by step by the PNA Teacher.
            </p>
            <p className="uni-hero-note">A free learning resource that follows the DPT syllabus. It is not a university and does not award degrees.</p>
            <dl className="uni-hero-stats">
              <div><dt>Years</dt><dd>{data.years.length}</dd></div>
              <div><dt>Courses</dt><dd>{total.courses}</dd></div>
              <div><dt>Topics</dt><dd>{total.topics}</dd></div>
              <div><dt>Lectures ready</dt><dd>{total.ready}</dd></div>
            </dl>
          </div>
          <Admission years={data.years.map((y) => ({ n: y.n, name: y.name }))} />
        </div>
        <div className="uni-arches" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</div>
      </section>

      <section className="uni-wrap uni-section" aria-labelledby="uni-years">
        <p className="uni-kicker">The academic journey</p>
        <h2 id="uni-years" className="uni-h2">Five halls, one path to becoming a physiotherapist</h2>
        <div className="uni-halls">
          {data.years.map((y, i) => {
            const lessons = [...new Set(y.courses.flatMap((c) => c.units.flatMap((u) => u.topics.flatMap((t) => (t.lesson ? [t.lesson] : [])))))];
            return (
              <a key={y.n} href={`/academia/year/${y.n}`} className="uni-hall" style={{ ["--hall" as string]: y.colour }} data-uni-lessons={lessons.join(",")}>
                <span className="uni-hall-arch" aria-hidden="true"><span className="uni-hall-num">{roman(y.n)}</span></span>
                <span className="uni-hall-year">{y.name}</span>
                <strong className="uni-hall-name">{dptYear(y.n)}</strong>
                <span className="uni-hall-tag">{y.tagline}</span>
                <span className="uni-hall-meta">{stats[i].courses} courses · {stats[i].topics} topics</span>
                <span className="uni-prog"><span className="uni-prog-bar"><i /></span><span className="uni-prog-n">{lessons.length} lectures</span></span>
                <span className="uni-hall-enter">Enter <ArrowRight size={15} aria-hidden="true" /></span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="uni-wrap uni-section" aria-labelledby="uni-how">
        <p className="uni-kicker">How you study here</p>
        <h2 id="uni-how" className="uni-h2">Every topic, four ways in</h2>
        <div className="uni-ways">
          {[
            { Icon: BookOpenCheck, t: "Lecture", d: "The PNA Teacher explains each topic step by step, with checks, visuals and Roman Urdu.", href: "/learn" },
            { Icon: PersonStanding, t: "Practise", d: "Examine 3D patients and train each clinical skill in the Skills Lab and the Virtual Patient.", href: "/skills" },
            { Icon: Layers, t: "Revise", d: "Flashcards come back just before you would forget them.", href: "/learn/review" },
            { Icon: Trophy, t: "Test yourself", d: "Five clinical questions a day, with weekly leagues.", href: "/daily-challenge" },
          ].map(({ Icon, t, d, href }) => (
            <a key={t} href={href} className="uni-way"><span className="uni-way-icon"><Icon size={22} aria-hidden="true" /></span><strong>{t}</strong><span>{d}</span></a>
          ))}
        </div>
        <p className="uni-basis">{data.basis} Topics marked &ldquo;in preparation&rdquo; are being written and reviewed by Dr. Sajjad Raza PT.</p>
      </section>
      <UniProgress />
    </div>
  );
}

async function YearView({ n }: { n: string }) {
  const data = await loadCurriculum();
  const y = data.years.find((x) => String(x.n) === n);
  if (!y) notFound();
  const s = yearStats(y);
  const sems = [...new Set(y.courses.map((c) => c.sem))].sort((a, b) => a - b);
  const prev = data.years.find((x) => x.n === y.n - 1);
  const next = data.years.find((x) => x.n === y.n + 1);
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${dptYear(y.n)} (${y.name})`,
    itemListElement: y.courses.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Course",
        name: c.title,
        courseCode: c.code,
        description: c.summary,
        url: `${site}/academia/year/${y.n}#${courseSlug(c.code)}`,
        provider: { "@type": "Organization", name: "Physio Nexus Academy", url: site },
      },
    })),
  };
  return (
    <div className="uni-year" style={{ ["--hall" as string]: y.colour }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="uni-year-head">
        <div className="uni-wrap">
          <nav className="uni-crumbs" aria-label="Breadcrumb"><a href="/academia">PNA Academia</a><span aria-hidden="true">/</span><span>{dptYear(y.n)}</span></nav>
          <div className="uni-year-title">
            <span className="uni-year-roman" aria-hidden="true">{roman(y.n)}</span>
            <div>
              <p className="uni-kicker">{y.name} · Doctor of Physical Therapy</p>
              <h1 className="uni-display uni-display-sm">{dptYear(y.n)}</h1>
              <p className="uni-year-tag">{y.tagline}</p>
            </div>
          </div>
          <p className="uni-year-meta">{s.courses} courses · {s.topics} topics · {s.ready} lectures ready</p>
        </div>
      </header>
      <div className="uni-wrap uni-section">
        {sems.map((sem) => (
          <section key={sem} className="uni-sem" aria-labelledby={`sem-${sem}`}>
            <h2 id={`sem-${sem}`} className="uni-sem-title"><span>Semester {sem}</span></h2>
            <div className="uni-courses">
              {y.courses.filter((c) => c.sem === sem).map((c) => {
                const cs = courseStats(c);
                return (
                  <a key={c.code} href={`#${courseSlug(c.code)}`} className="uni-course" data-uni-lessons={cs.lessons.join(",")}>
                    <span className="uni-course-top"><span className="uni-code">{c.code}</span><span className="uni-cr">{c.cr} credits</span></span>
                    <strong className="uni-course-title">{c.title}</strong>
                    <span className="uni-course-kind">{c.kind}</span>
                    <span className="uni-course-sum">{c.summary}</span>
                    <span className="uni-prog"><span className="uni-prog-bar"><i /></span><span className="uni-prog-n">{cs.ready} of {cs.topics} topics have a lecture</span></span>
                    <span className="uni-hall-enter">Open course <ArrowRight size={15} aria-hidden="true" /></span>
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {y.courses.map((c) => <CourseSection key={c.code} year={y} course={c} />)}
      <div className="uni-wrap">
        <nav className="uni-pager" aria-label="Other years">
          {prev ? <a href={`/academia/year/${prev.n}`}><ArrowLeft size={16} aria-hidden="true" /> {dptYear(prev.n)}</a> : <a href="/academia"><ArrowLeft size={16} aria-hidden="true" /> Campus</a>}
          {next ? <a href={`/academia/year/${next.n}`}>{dptYear(next.n)} <ArrowRight size={16} aria-hidden="true" /></a> : <span />}
        </nav>
      </div>
      <UniProgress />
    </div>
  );
}

function CourseSection({ year: y, course: c }: { year: UniYear; course: UniCourse }) {
  const cs = courseStats(c);
  const id = courseSlug(c.code);
  return (
    <section id={id} className="uni-coursesec" aria-labelledby={`${id}-title`}>
      <div className="uni-wrap">
        <header className="uni-course-head">
          <p className="uni-course-facts"><span className="uni-code">{c.code}</span><span>Semester {c.sem}</span><span>{c.cr} credit hours</span><span>{c.kind}</span></p>
          <h2 id={`${id}-title`} className="uni-coursesec-title">{c.title}</h2>
          <p className="uni-course-lead">{c.summary}</p>
          <div className="uni-prog uni-prog-lg" data-uni-lessons={cs.lessons.join(",")}>
            <span className="uni-prog-bar"><i /></span>
            <span className="uni-prog-n">{cs.ready} of {cs.topics} topics have a lecture</span>
          </div>
        </header>
        <CourseBody id={id} units={c.units.length} topics={cs.topics}>
        <div className="uni-course-grid">
          <div>
            <h3 className="uni-h3">Course outline</h3>
            <CourseOutline
              units={c.units.map((u) => ({
                title: u.title,
                ready: u.topics.filter((t) => t.href).length,
                total: u.topics.length,
                preview: u.topics.slice(0, 3).map((t) => t.t),
                body: (
                  <ul className="uni-topics">
                    {u.topics.map((t) => (
                      <li key={t.t} className="uni-topic" {...(t.lesson ? { "data-uni-lesson": t.lesson } : {})}>
                        {t.href ? (
                          <a href={t.href} className="uni-topic-link">
                            <span className="uni-topic-icon" aria-hidden="true"><PlayCircle size={18} className="uni-ic-play" /><CheckCircle2 size={18} className="uni-ic-done" /></span>
                            <span className="uni-topic-t">{t.t}</span>
                            <span className="uni-topic-state">Lecture <ArrowRight size={14} aria-hidden="true" /></span>
                          </a>
                        ) : (
                          <span className="uni-topic-link is-soon">
                            <span className="uni-topic-icon" aria-hidden="true"><Clock3 size={18} /></span>
                            <span className="uni-topic-t">{t.t}</span>
                            <span className="uni-topic-state">In preparation</span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ),
              }))}
            />
          </div>
          <aside className="uni-aside">
            <section className="uni-panel" aria-label={`${c.code} learning outcomes`}>
              <h4 className="uni-h4"><Target size={17} aria-hidden="true" /> By the end you can</h4>
              <ul>{c.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
            </section>
            <section className="uni-panel" aria-label={`${c.code} textbooks`}>
              <h4 className="uni-h4"><BookMarked size={17} aria-hidden="true" /> Recommended textbooks</h4>
              <ul>{c.texts.map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
            <section className="uni-panel" aria-label="Practise and revise">
              <h4 className="uni-h4">Practise and revise</h4>
              <p className="uni-panel-links">
                <a href="/skills">Skills Lab</a><a href="/virtual-patient">Virtual Patient</a><a href="/learn/review">Flashcards</a><a href="/daily-challenge">Daily Challenge</a>
              </p>
            </section>
            <a className="uni-backtop" href={`/academia/year/${y.n}`}>↑ All Year {y.n} courses</a>
          </aside>
        </div>
        </CourseBody>
      </div>
    </section>
  );
}
