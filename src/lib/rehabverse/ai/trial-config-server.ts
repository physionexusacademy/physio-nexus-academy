import "server-only";

/** Step 2 binds this to the frozen AI configuration. Until then it reports no problem, so this commit changes no behaviour. */
export async function aiConfigProblem(): Promise<{ reason: string; version: number | null } | null> {
  return null;
}
