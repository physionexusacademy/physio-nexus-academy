import type { Metadata } from "next";
import Link from "next/link";
import { COURSES } from "@/lib/courses/catalog";
import "./courses.css";

export const metadata: Metadata = {
  title: "PNA Certified Courses — Learn, Get Tested, Get Certified",
  description: "Free online physiotherapy courses from Physio Nexus Academy. Finish the lessons, pass a timed 30-seconds-per-question exam with 75% and earn a certificate you can verify online.",
  alternates: { canonical: "https://physionexusacademy.com/courses" },
};

export default function CoursesPage() {
  return (
    <main className="cc-wrap">
      <p className="cc-kicker">PNA Certified Courses</p>
      <h1 className="cc-h1">Learn it. Prove it. Get certified.</h1>
      <p className="cc-lead">Each course is a short path of PNA Teacher lessons that ends with a timed exam. Score 75% or more and you earn a PNA certificate with its own ID that anyone can check on our verify page.</p>
      {COURSES.map((c) => (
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
