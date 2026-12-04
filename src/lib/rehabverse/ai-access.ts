import "server-only";
import { rpc } from "./api";
import { aiConfigProblem } from "./ai/trial-config-server";

/**
 * What the screens use to decide whether to DRAW the AI features (the real check is the central gate, ai-gate.ts, which every AI action calls):
 *   1. the global kill switch (set REHAB_AI_ENABLED=0 in the environment to stop every AI feature at once), and
 *   2. the frozen AI configuration (a valid, registered version; see ai/trial-config.ts), and
 *   3. the signed-in patient's own switch, which only the admin can turn on (database function rehab_ai_enabled).
 * Hiding a button is never enough; call this at the top of every AI route and action.
 */
export const aiGloballyEnabled = () => process.env.REHAB_AI_ENABLED !== "0";

export async function aiAssistAllowed(): Promise<boolean> {
  if (!aiGloballyEnabled()) return false;
  if (await aiConfigProblem()) return false;   // no valid frozen AI configuration: the AI is not offered (the server gate refuses it too)
  try {
    return (await rpc<boolean>("rehab_ai_enabled")) === true;
  } catch {
    return false;
  }
}
