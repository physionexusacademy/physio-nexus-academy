import type { Metadata } from "next";
import "./encyclopedia.css";
import { EditorialManualEncyclopedia } from "@/components/manual-therapy/EditorialManualEncyclopedia";
import { loadTechniques, loadWorldApproaches } from "@/lib/manual-therapy-world-loader";
import { getPublishedManualCoverMap } from "@/lib/manual-therapy-cover-publishing";
import { loadChapterIndex } from "@/lib/manual-therapy-chapter-loader";
import type { ChapterCard } from "@/lib/manual-therapy-chapter-types";

/**
 * One clear group per purpose, in the order a learner should meet them.
 * (Replaces 12 overlapping groups such as "Soft-Tissue Mobilization" vs "Fascial & Soft-Tissue".)
 */
const libraryFamilyOrder = [
  "Joint Mobilization, Traction & Manipulation",
  "Assessment & Clinical Reasoning",
  "Osteopathic & Neuromuscular",
  "Soft-Tissue & Fascial",
  "Instrument & Cupping",
  "Neural & Specialized",
];

const libraryFamilyBySlug: Record<string, string> = {
  "maitland-joint-mobilization": libraryFamilyOrder[0],
  "kaltenborn-evjenth-mobilization": libraryFamilyOrder[0],
  "manual-traction": libraryFamilyOrder[0],
  "mulligan-mobilization-with-movement": libraryFamilyOrder[0],
  "mulligan-snags-nags": libraryFamilyOrder[0],
  "high-velocity-low-amplitude-thrust": libraryFamilyOrder[0],
  "paivm-ppivm-spinal-assessment": libraryFamilyOrder[1],
  "mennell-joint-play": libraryFamilyOrder[1],
  "paris-approach": libraryFamilyOrder[1],
  "mckenzie-mdt": libraryFamilyOrder[1],
  "muscle-energy-technique": libraryFamilyOrder[2],
  "strain-counterstrain": libraryFamilyOrder[2],
  "facilitated-positional-release": libraryFamilyOrder[2],
  "pnf-manual-techniques": libraryFamilyOrder[2],
  "balanced-ligamentous-tension": libraryFamilyOrder[2],
  "spencer-shoulder-sequence": libraryFamilyOrder[2],
  "still-technique": libraryFamilyOrder[2],
  "osteopathic-articulatory": libraryFamilyOrder[2],
  "cyriax-deep-transverse-friction": libraryFamilyOrder[3],
  "soft-tissue-mobilization": libraryFamilyOrder[3],
  "trigger-point-compression": libraryFamilyOrder[3],
  "active-release-style-soft-tissue": libraryFamilyOrder[3],
  "myofascial-release": libraryFamilyOrder[3],
  "fascial-manipulation": libraryFamilyOrder[3],
  "fascial-distortion-model": libraryFamilyOrder[3],
  "rolfing-structural-integration": libraryFamilyOrder[3],
  "bowen-technique": libraryFamilyOrder[3],
  "iastm": libraryFamilyOrder[4],
  "myofascial-decompression-dry-cupping": libraryFamilyOrder[4],
  "neurodynamic-mobilization": libraryFamilyOrder[5],
  "manual-lymphatic-drainage": libraryFamilyOrder[5],
  "scar-mobilization": libraryFamilyOrder[5],
  "osteopathic-lymphatic-pump": libraryFamilyOrder[5],
  "visceral-manipulation": libraryFamilyOrder[5],
  "craniosacral-therapy": libraryFamilyOrder[5],
};

/** The cards of the encyclopedia. The long chapter text is not worker code: each card takes its one-line story, scene and closing line from the static chapter index. */
function buildLibraryItems(cards: Record<string, ChapterCard>, worldManualApproaches: Awaited<ReturnType<typeof loadWorldApproaches>>, manualTherapyTechniques: Awaited<ReturnType<typeof loadTechniques>>) {
  return [
    ...manualTherapyTechniques.map((technique) => {
      const card = cards[technique.slug];
      return {
        slug: technique.slug,
        href: "/manual-therapy/" + technique.slug,
        family: libraryFamilyBySlug[technique.slug] ?? technique.family,
        artFamily: technique.family,
        name: technique.name,
        summary: technique.summary,
        tag: card?.hasDepth ? "2D demo · expert depth" : "Technique",
        story: card?.oneLine ?? card?.storyHeadline ?? "",
        scene: card?.storyScene ?? "",
        closer: card?.closer ?? "",
        evidence: "",
      };
    }),
    ...worldManualApproaches.map((approach) => {
      const card = cards[approach.slug];
      return {
        slug: approach.slug,
        href: "/manual-therapy/" + approach.slug,
        family: libraryFamilyBySlug[approach.slug] ?? "Neural & Specialized",
        artFamily: "Specialized Manual Therapy",
        name: approach.title,
        summary: approach.summary,
        tag: card?.hasDepth ? "2D demo · expert depth" : "World approach",
        story: card?.oneLine ?? approach.headline,
        scene: approach.scene,
        closer: approach.aha,
        evidence: approach.evidenceLabel,
      };
    }),
  ];
}

const url = "https://physionexusacademy.com/manual-therapy";

export const metadata: Metadata = {
  title: "Manual Therapy Encyclopedia — 35+ Techniques",
  description:
    "35+ manual therapy techniques — Maitland, Mulligan, Kaltenborn, MET, myofascial release and more — with setup, hand placement, safety and evidence.",
  keywords: [
    "manual therapy techniques",
    "manual therapy physiotherapy",
    "Maitland mobilization",
    "Mulligan concept",
    "myofascial release",
    "strain counterstrain",
    "Kaltenborn mobilization",
    "muscle energy technique",
    "physiotherapy clinical skills",
    "manual therapy training Pakistan",
    "World Manual Therapy Encyclopedia",
  ],
  openGraph: {
    title: "Manual Therapy Encyclopedia — 35+ Techniques | PNA",
    description:
      "35+ manual therapy techniques — Maitland, Mulligan, Kaltenborn, MET, myofascial release and more — with setup, hand placement, safety and evidence.",
    url,
    siteName: "Physio Nexus Academy",
    type: "website",
    locale: "en_PK",
    images: [
      {
        url: "https://physionexusacademy.com/images/founder-dr-sajjad.jpg",
        width: 1200,
        height: 630,
        alt: "Manual Therapy Encyclopedia",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Manual Therapy Encyclopedia — 35+ Techniques | PNA",
    description:
      "35+ manual therapy techniques — Maitland, Mulligan, Kaltenborn, MET, myofascial release and more — with setup, hand placement, safety and evidence.",
    images: ["https://physionexusacademy.com/images/founder-dr-sajjad.jpg"],
  },
  alternates: {
    canonical: url,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default async function ManualTherapyPage() {
  const index = await loadChapterIndex();
  // Every listed chapter has a card (npm run build:manual-therapy-data); a missing index must fail the build, not publish empty cards.
  if (!index) throw new Error("Manual Therapy chapter index is missing. Run: npm run build:manual-therapy-data");
  const libraryItems = buildLibraryItems(index.cards, await loadWorldApproaches(), await loadTechniques());
  const libraryFamilies = libraryFamilyOrder.filter((name) => libraryItems.some((item) => item.family === name));
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "World Manual Therapy Encyclopedia",
    description: metadata.description,
    url,
    numberOfItems: libraryItems.length,
    isPartOf: {
      "@type": "WebSite",
      name: "Physio Nexus Academy",
      url: "https://physionexusacademy.com",
    },
  };

  return (
    <div
      className="container-content section-padding"
      data-pna-manual-theme="editorial-anatomy-luxe"
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd).replace(/</g, "\\u003c") }} />
      <a
        href="/learn#manual-therapy"
        data-pna-manual-teacher-banner="v1"
        className="mb-6 flex flex-col gap-3 rounded-3xl border border-teal-100 bg-gradient-to-r from-teal-50 via-white to-cyan-50 p-4 shadow-sm transition hover:border-teal-300 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <span className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-navy-700 text-lg text-white" aria-hidden="true">
            🎓
          </span>
          <span>
            <span className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-teal-700">New · PNA Teacher</span>
            <span className="mt-0.5 block text-base font-bold text-navy-800 sm:text-lg">Every technique now teaches you step by step</span>
            <span className="mt-0.5 block text-sm leading-6 text-slate-600">
              Open any chapter and PNA Teacher walks you through it — analogy, safety, steps, a patient case, checks and flashcards, in English or Roman Urdu.
            </span>
          </span>
        </span>
        <span className="inline-flex flex-none items-center justify-center rounded-full bg-teal-700 px-4 py-2.5 text-sm font-bold text-white">
          See my progress →
        </span>
      </a>
      <EditorialManualEncyclopedia
        items={libraryItems}
        families={libraryFamilies}
        visualCovers={getPublishedManualCoverMap()}
      />
    </div>
  );
}
