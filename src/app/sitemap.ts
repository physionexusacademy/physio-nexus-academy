import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import { trainingHistory } from "@/lib/training-history";
import { loadTechniques, loadWorldApproaches } from "@/lib/manual-therapy-world-loader";
import { loadRegionIndex } from "@/lib/manual-therapy-chapter-loader";
import { loadConditionCatalog } from "@/lib/conditions/catalog";
import foundations from "@/lib/conditions/generated/foundations.json";
import disabledFeatures from "../../disabled-features.json";
import { atlasPublished, clinicalVisualAtlas } from "@/lib/clinical-visual-atlas";
import { getAllCitySlugs } from "@/lib/locations";
import { loadConceptLessons } from "@/lib/teacher/lesson-index";
import { loadTeacherPaths } from "@/lib/teacher/paths";
import { subjects } from "@/lib/teacher/subjects";
import { skillIndex } from "@/lib/skills/catalog";
import { handouts } from "@/lib/handouts";
import { loadCourses } from "@/lib/courses/catalog";
import universityRoutes from "@/lib/university/generated/routes.json";

const routes = [
  "",
  "/learn",
  "/skills",
  "/courses",
  "/virtual-patient",
  "/rehabverse",
  "/rehabverse/library",
  "/account",
  "/about",
  "/founder",
  "/workshops",
  "/training",
  "/verify",
  "/resources",
  "/conditions",
  "/manual-therapy",
  "/manual-therapy/regions",
  "/msk-special-tests",
  "/daily-challenge",
  "/leagues",
  "/research",
  "/patient-services",
  "/symptom-checker",
  "/health-calculators",
  "/mock-exam",
  "/exam-prep",
  "/study-plan",
  "/exercise-builder",
  "/health-calculators/bmi",
  "/health-calculators/clinical",
  "/mystery",
  "/games",
  "/games/nerve-runner",
  "/healthacon",
  "/healthacon/learn",
  "/rehab-games",
  "/rehab-games/star-catcher",
  "/rehab-games/balloon-neck",
  "/rehab-games/surf-lean",
  "/rehab-games/beam-ducker",
  "/rehab-games/tightrope",
  "/rehab-games/side-kick",
  "/rehab-games/march-parade",
  "/rehab-games/piano-pinch",
  "/rehab-games/fist-fireworks",
  "/rehab-games/kegel-elevator",
  "/rehab-games/flick-beat",
  "/games/red-flag-rush",
  "/games/fracture-lane",
  "/games/dermatome-dash",
  "/games/boss-battle",
  "/games/neuro-clinic",
  "/games/muscle-snap",
  "/games/special-test-master",
  "/games/clinic-tycoon",
  "/games/chain-reaction",
  "/body-lab",
  "/body-lab/gait",
  "/body-lab/movement",
  "/body-lab/rom",
  "/body-lab/tests",
  "/body-lab/manual",
  "/health-calculators/posture/scan",
  "/anatomy-explorer",
  "/handouts",
  "/appointment",
  "/home-visit",
  "/contact",
  "/faq",
  "/locations",
  "/feedback",
  "/legal/privacy",
  "/legal/terms",
  "/legal/disclaimer",
  ...(atlasPublished ? ["/clinical-visual-atlas"] : []),
];

const base = "https://physionexusacademy.com";

// Honest <lastmod> dates: the day each part of the site last changed in a release. Google ignores sitemaps whose dates are always
// "today", so these are fixed per section and only move when that section's content actually changes (update them with the content).
const day = (iso: string) => new Date(`${iso}T00:00:00+05:00`);
const EXACT_UPDATED: Record<string, Date> = {
  "": day("2026-11-29"), "/learn": day("2026-11-29"), "/academia": day("2026-11-29"), "/skills": day("2026-11-14"), "/courses": day("2026-12-08"), "/virtual-patient": day("2026-11-13"),
  "/rehabverse": day("2026-11-29"), "/rehabverse/library": day("2026-11-13"), "/account": day("2026-11-14"), "/leagues": day("2026-11-14"),
  "/daily-challenge": day("2026-11-14"), "/symptom-checker": day("2026-11-14"), "/conditions": day("2026-11-13"), "/msk-special-tests": day("2026-11-13"),
  "/contact": day("2026-11-13"), "/appointment": day("2026-11-13"), "/home-visit": day("2026-11-13"), "/research": day("2026-11-13"), "/resources": day("2026-11-13"),
  "/about": day("2026-11-12"), "/founder": day("2026-11-12"), "/faq": day("2026-11-12"), "/workshops": day("2026-11-12"), "/manual-therapy": day("2026-11-27"),
  "/legal/privacy": day("2026-11-14"), "/legal/terms": day("2026-11-07"), "/legal/disclaimer": day("2026-11-07"),
  "/patient-services": day("2026-11-07"), "/training": day("2026-11-07"), "/verify": day("2026-11-07"),
   "/clinical-visual-atlas": day("2026-11-13"),
  "/manual-therapy/regions": day("2026-11-03"),
};
const SECTION_UPDATED: [string, Date][] = [
  ["/learn/", day("2026-11-29")], ["/academia/", day("2026-11-29")], ["/skills/", day("2026-11-14")], ["/courses/", day("2026-12-08")], ["/conditions/", day("2026-11-13")], ["/clinical-visual-atlas/", day("2026-11-13")],
  ["/manual-therapy/", day("2026-11-27")], ["/locations/", day("2026-11-03")], ["/training/", day("2026-11-03")],
];
function lastModifiedFor(url: string): Date | undefined {
  const path = url.replace(base, "");
  if (path in EXACT_UPDATED) return EXACT_UPDATED[path];
  return SECTION_UPDATED.find(([prefix]) => path.startsWith(prefix))?.[1];
}

function getRoutePriority(route: string): number {
  if (route === "") return 1;
  if (route === "/home-visit" || route === "/appointment") return 0.9;
  if (route === "/learn" || route === "/skills" || route === "/virtual-patient") return 0.95;
  return 0.7;
}

/**
 * Built once at deploy time and served as a static file. It used to be rendered on every request (it read the visitor's cookies), which listed
 * ~900 addresses from several large indexes each time: search engines and crawlers fetch it constantly, and that is the kind of work that
 * runs into the Worker's CPU limit. The published workshops are read when the site is built, so a new workshop appears in it after the next deploy.
 */
export const dynamic = "force-static";

// Features switched off in disabled-features.json (temporary, to free Worker space) are left out of the sitemap.
const disabledPrefixes = disabledFeatures.disabled.flatMap((name) => (disabledFeatures.features as Record<string, { sitemapPrefixes: string[] }>)[name]?.sitemapPrefixes ?? []);
const isDisabledUrl = (url: string) => disabledPrefixes.some((prefix) => { const path = url.replace(/^https?:\/\/[^/]+/, ""); return path === prefix || path.startsWith(prefix + "/"); });

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const conceptLessonMetas = await loadConceptLessons();
  const regionIndex = await loadRegionIndex();
  if (!regionIndex) throw new Error("Regional manual therapy index is missing: run npm run build:manual-therapy-data");
  const regionalManualApplications = regionIndex.items.filter((item) => item.listed);
  let workshops: { slug: string; updated_at: string | null }[] = [];
  try {
    if (isDisabledUrl("/workshops")) throw new Error("workshops are switched off");
    const { data } = await createPublicClient().from("workshops").select("slug, updated_at").eq("status", "published");
    workshops = data ?? [];
  } catch {
    workshops = []; // no database at build time: the workshop pages are simply left out until the next deploy
  }

  const courseRoutes = (await loadCourses()).map((c) => `/courses/${c.slug}`);
  const staticRoutes: MetadataRoute.Sitemap = [...routes.slice(0, routes.indexOf("/courses") + 1), ...courseRoutes, ...routes.slice(routes.indexOf("/courses") + 1)].map((route) => ({
    url: `${base}${route}`,
    changeFrequency: "weekly",
    priority: getRoutePriority(route),
  }));

  const cityRoutes: MetadataRoute.Sitemap = getAllCitySlugs().map((slug) => ({
    url: `${base}/locations/${slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const workshopRoutes: MetadataRoute.Sitemap = workshops
    .filter((workshop) => typeof workshop.slug === "string" && workshop.slug.length > 0)
    .map((workshop) => {
      const updatedAt = workshop.updated_at ? new Date(workshop.updated_at) : undefined;
      const lastModified = updatedAt && !Number.isNaN(updatedAt.getTime()) ? updatedAt : undefined;

      return {
        url: `${base}/workshops/${encodeURIComponent(workshop.slug)}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      };
    });

  const trainingRoutes: MetadataRoute.Sitemap = trainingHistory.map((item) => ({
    url: `${base}/training/${encodeURIComponent(item.slug)}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const manualTherapyRoutes: MetadataRoute.Sitemap = [
    ...(await loadTechniques()).map((item) => ({
      url: `${base}/manual-therapy/${encodeURIComponent(item.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
    ...(await loadWorldApproaches()).map((item) => ({
      url: `${base}/manual-therapy/${encodeURIComponent(item.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
  ];

  const conditionRoutes: MetadataRoute.Sitemap = (await loadConditionCatalog()).map((item) => ({
    url: `${base}/conditions/${encodeURIComponent(item.slug)}`,
    changeFrequency: "monthly" as const,
    priority: 0.84,
  }));

  const foundationRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/conditions/foundations`, changeFrequency: "monthly" as const, priority: 0.8 },
    ...(foundations as { slug: string }[]).map((f) => ({ url: `${base}/conditions/foundations/${encodeURIComponent(f.slug)}`, changeFrequency: "monthly" as const, priority: 0.78 })),
  ];

  const handoutRoutes: MetadataRoute.Sitemap = handouts.map((item) => ({
    url: `${base}/handouts/${encodeURIComponent(item.slug)}`,
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  const regionalManualRoutes: MetadataRoute.Sitemap = regionalManualApplications.map((item) => ({
    url: `${base}/manual-therapy/regions/${encodeURIComponent(item.slug)}`,
    changeFrequency: "monthly" as const,
    priority: 0.82,
  }));


  const atlasRoutes: MetadataRoute.Sitemap = clinicalVisualAtlas
    .filter((item) => item.assetReady)
    .map((item) => ({
      url: `${base}/clinical-visual-atlas/${encodeURIComponent(item.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.84,
    }));

  const teacherRoutes: MetadataRoute.Sitemap = [
    ...conceptLessonMetas.map((lesson) => ({
      url: `${base}/learn/${encodeURIComponent(lesson.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    { url: `${base}/academia`, changeFrequency: "monthly" as const, priority: 0.9 },
    ...universityRoutes.years.map((n) => ({ url: `${base}/academia/year/${n}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...subjects.map((subject) => ({
      url: `${base}/learn/subjects/${subject.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    ...(await loadTeacherPaths()).map((path) => ({
      url: `${base}/learn/paths/${encodeURIComponent(path.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.88,
    })),
    ...skillIndex.map((skill) => ({
      url: `${base}/skills/${encodeURIComponent(skill.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
  ];

  const sitemapEntries: MetadataRoute.Sitemap = [
    ...staticRoutes,
    ...teacherRoutes,
    ...cityRoutes,
    ...workshopRoutes,
    ...trainingRoutes,
    ...conditionRoutes,
    ...foundationRoutes,
    ...handoutRoutes,
    ...manualTherapyRoutes,
    ...regionalManualRoutes,
    ...atlasRoutes,
  ];

  // Keep each canonical URL only once if content collections overlap.
  const uniqueEntries = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of sitemapEntries) {
    if (isDisabledUrl(entry.url)) continue;
    if (!uniqueEntries.has(entry.url)) uniqueEntries.set(entry.url, entry);
  }

  return [...uniqueEntries.values()].map((entry) => ({ ...entry, lastModified: entry.lastModified ?? lastModifiedFor(entry.url) }));
}
