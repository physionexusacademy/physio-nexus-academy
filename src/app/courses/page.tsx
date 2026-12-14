import type { Metadata } from "next";
import Link from "next/link";
import { loadCourses } from "@/lib/courses/catalog";
import { MyCertificates } from "./MyCertificates";
import "./courses.css";

export const metadata: Metadata = {
  title: "PNA Certified Courses — Learn, Get Tested, Get Certified",
  description: "Free online physiotherapy courses from Physio Nexus Academy. Finish the lessons, pass a timed 30-seconds-per-question exam with 75% and earn a certificate you can verify online.",
  alternates: { canonical: "https://physionexusacademy.com/courses" },
};

export default async function CoursesPage() {
  return (
    <main className="cc-wrap">
      <p className="cc-kicker">PNA Certified Courses</p>
      <h1 className="cc-h1">Learn it. Prove it. Get certified.</h1>
      <p className="cc-lead">Each course is a short path of PNA Teacher lessons that ends with a timed exam. Score 75% or more and you earn a PNA certificate with its own ID that anyone can check on our verify page.</p>
      <MyCertificates />
      <h2 className="cc-h1" style={{ fontSize: 22, marginTop: 24 }}>How it works</h2>
      <ol className="cc-mods">
        <li><span className="n">1</span><div><b>Pick a course</b><p>Open any course below. Each one is a short list of lessons (modules) in the order you should study them.</p></div></li>
        <li><span className="n">2</span><div><b>Finish every lesson</b><p>Open a module, go through it to the end. The course page ticks the lessons you have finished, and shows a Continue button.</p></div></li>
        <li><span className="n">3</span><div><b>Take the timed exam</b><p>20 questions, 30 seconds each. Sign in with a free My PNA account first, and type your name exactly as it should appear on the certificate. You can retry if you do not pass.</p></div></li>
        <li><span className="n">4</span><div><b>Get your certificate</b><p>Score 75% or more and the certificate appears on the same page, with its own ID. It stays saved to your account and under &quot;My certificates&quot; above. Print it or save it as PDF, and anyone can check it on the <Link href="/verify">verify page</Link>.</p></div></li>
      </ol>
      <h2 className="cc-h1" style={{ fontSize: 22, marginTop: 24 }}>Courses</h2>
      {(await loadCourses()).map((c) => (
        <Link key={c.slug} href={`/courses/${c.slug}`} className="cc-card">
          <h2>{c.title}</h2>
          <p>{c.tagline}</p>
          <p className="cc-meta">{c.level} · {c.modules.length} modules · {c.hours}</p>
        </Link>
      ))}
      <p className="cc-meta">Course certificates confirm that you completed a PNA course and passed its exam. They are not a degree, a licence or a council registration.</p>
    </main>
  );
}
