import type { Metadata } from "next";
import { DEFAULT_OG_IMAGES, DEFAULT_TWITTER_IMAGES } from "@/lib/seo/og";
import Link from "next/link";
import { ArrowRight, Calculator, HeartPulse, Layers, ScanLine } from "lucide-react";

import { ReviewedBy } from "@/components/ReviewedBy";
const url = "https://physionexusacademy.com/health-calculators";

export const metadata: Metadata = {
  title: "Health and Clinical Calculators | Physio Nexus Academy",
  description:
    "Free BMI, heart rate zone, waist-hip ratio, one-rep max, daily energy and outcome-change calculators from Physio Nexus Academy, in your browser.",
  alternates: { canonical: url },
  openGraph: { title: "Health and Clinical Calculators | Physio Nexus Academy", description: "BMI, heart rate zones, waist-hip ratio, one-rep max, daily energy, outcome change and a 3D posture scan.", url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

type Tool = { href: string; icon: typeof Calculator; title: string; text: string; tag: string; fullLoad?: boolean };

/** 3D and camera tools: they work on a body, not on numbers you type in. */
const bodyTools: Tool[] = [
  {
    href: "/health-calculators/posture/scan",
    icon: ScanLine,
    title: "Full Posture Scan (3D)",
    text: "Four phone views (front, side, back and a forward bend) shown on an illustrative 3D skeleton, each number with its margin of error. Read on your device; nothing is uploaded.",
    tag: "Uses your camera",
    fullLoad: true,
  },
  {
    href: "/anatomy-lens",
    icon: Layers,
    title: "Anatomy Lens",
    text: "Take a photo of any part of your body and see real 3D anatomy (bones, muscles, tendons, nerves) drawn on it, every structure named. Your photo stays on your phone.",
    tag: "Draws on your photo",
  },
  {
    href: "/anatomy-explorer",
    icon: Layers,
    title: "3D Body Explorer",
    text: "Turn a whole 3D body, show or hide bones, muscles, tendons, ligaments, nerves and arteries, isolate any structure, and tap a part to see its common problems and treatment approach.",
    tag: "Whole body in 3D",
    fullLoad: true,
  },
];

/** The calculators, one card each, opening straight on that calculator. */
const calculators: Tool[] = [
  { href: "/health-calculators/clinical#heart", icon: HeartPulse, title: "Heart rate zones", text: "Target heart rates for exercise (Karvonen), from age and resting pulse.", tag: "Exercise" },
  { href: "/health-calculators/clinical#rm", icon: Calculator, title: "One-rep max", text: "Estimate the heaviest load for one repetition and plan training percentages.", tag: "Strength" },
  { href: "/health-calculators/clinical#change", icon: Calculator, title: "Outcome change (MCID)", text: "Did a pain or function score change enough to matter? Checked against the minimal important change.", tag: "Outcomes" },
  { href: "/health-calculators/bmi", icon: Calculator, title: "BMI", text: "Body Mass Index with clear adult categories and age-aware notes for adolescents.", tag: "Body size" },
  { href: "/health-calculators/clinical#whr", icon: Calculator, title: "Waist-hip ratio", text: "A quick check of abdominal fat risk.", tag: "Body size" },
  { href: "/health-calculators/clinical#energy", icon: Calculator, title: "Daily energy", text: "Resting and daily calorie needs.", tag: "Nutrition" },
];

function ToolCard({ tool }: { tool: Tool }) {
  const body = (
    <>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-700 text-white"><tool.icon className="h-5 w-5" aria-hidden="true" /></span>
      <h3 className="mt-3 text-xl font-bold text-navy-800 group-hover:text-teal-800">{tool.title}</h3>
      <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">{tool.text}</p>
      <span className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-teal-700">{tool.tag} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" /></span>
    </>
  );
  const cls = "group nx-holo flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm";
  return tool.fullLoad || tool.href.includes("#") ? <a href={tool.href} className={cls}>{body}</a> : <Link href={tool.href} className={cls}>{body}</Link>;
}

export default function HealthCalculatorsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal-700">Free tools</p>
      <h1 className="mt-2 text-3xl font-bold text-navy-800 sm:text-4xl">Health and clinical calculators</h1>
<div className="mt-3 "><ReviewedBy tone="light" /></div>
      <p className="mt-3 max-w-2xl text-slate-600">Everything is calculated in your browser: nothing is sent or stored. They are teaching and screening aids and never replace a clinician&apos;s judgement.</p>
      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2 text-sm font-bold">
        <a href="#calculators" className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-teal-800">Calculators (6)</a>
        <a href="#body-tools" className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-teal-800">Posture and 3D body tools (3)</a>
      </nav>
      <h2 id="calculators" className="mt-8 scroll-mt-24 text-2xl font-bold text-navy-800">Calculators</h2>
      <p className="mt-1 text-sm text-slate-600">Type in a few numbers and get the result at once.</p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {calculators.map((tool) => (<li key={tool.href}><ToolCard tool={tool} /></li>))}
      </ul>
      <h2 id="body-tools" className="mt-10 scroll-mt-24 text-2xl font-bold text-navy-800">Posture and 3D body tools</h2>
      <p className="mt-1 text-sm text-slate-600">Use your phone camera or a 3D body instead of typing numbers.</p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {bodyTools.map((tool) => (<li key={tool.href}><ToolCard tool={tool} /></li>))}
      </ul>
    </main>
  );
}
