import "server-only";
import { readStaticJson } from "@/lib/static-json";
import type { TeacherPath } from "./types";

/** The PNA Teacher learning paths, read from public/teacher-data/paths.json (written by `npm run build:teacher-data` from paths-data.ts) so they stay out of the Worker bundle. */
export async function loadTeacherPaths(): Promise<TeacherPath[]> {
  const paths = await readStaticJson<TeacherPath[]>("/teacher-data/paths.json");
  if (!paths?.length) throw new Error("public/teacher-data/paths.json is missing or empty (run npm run build:teacher-data)");
  return paths;
}

export async function getTeacherPath(slug: string): Promise<TeacherPath | undefined> {
  return (await loadTeacherPaths()).find((path) => path.slug === slug);
}
