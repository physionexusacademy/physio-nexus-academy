import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_OG_IMAGES } from "@/lib/seo/og";
import { EDU_CARDS, EDU_REVIEWED } from "@/lib/healthacon/education";

const url = "https://physionexusacademy.com/healthacon/learn";
const title = "Women's pelvic health in simple words | RehabVerse Home";
const description = "Plain English and Roman Urdu cards for women: what the pelvic floor is, how to squeeze the right muscle, daily habits, after delivery, after a hysterectomy, and when to see a doctor.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: url },
  openGraph: { title, description, url, siteName: "Physio Nexus Academy", type: "website", images: DEFAULT_OG_IMAGES },
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <main className="hc-page">
      <header className="hc-hero">
        <p className="hc-eyebrow">PNA RehabVerse · Women&apos;s health</p>
        <h1>Pelvic health, in simple words.</h1>
        <p className="hc-lead">Short cards in English and simple Roman Urdu. Private and gentle: nothing here asks you to count anything.</p>
        {!EDU_REVIEWED ? <p className="hc-fine">These cards are original and have not yet been reviewed by a women&apos;s-health physiotherapist or doctor. They are education, not a diagnosis or treatment.</p> : null}
      </header>
      <section style={{ maxWidth: 760, margin: "0 auto", padding: "0 16px 40px" }}>
        {EDU_CARDS.map((c) => (
          <article key={c.id} id={c.id} style={{ marginBottom: 14, border: "2px solid #e2e8f0", borderRadius: 16, background: "#fff", padding: "14px 16px" }}>
            <h2>{c.en.title}</h2>
            {c.en.body.map((p, i) => <p key={i}>{p}</p>)}
            <h3 lang="ur-Latn" style={{ marginTop: 10 }}>{c.ur.title}</h3>
            {c.ur.body.map((p, i) => <p key={i} lang="ur-Latn">{p}</p>)}
          </article>
        ))}
        <p><Link href="/healthacon">Back to the RehabVerse Home demo</Link> · <Link href="/rehabverse/start?pathway=women">Women&apos;s health start</Link></p>
      </section>
    </main>
  );
}
