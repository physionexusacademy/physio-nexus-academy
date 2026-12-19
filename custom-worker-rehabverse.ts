/**
 * Cloudflare Worker entry of the STANDALONE RehabVerse product (wrangler.rehabverse.jsonc). It is built from the same code as the PNA site with
 * REHABVERSE_ONLY=1 and shares nothing with it: its own Cloudflare account, its own Supabase project, its own address.
 *
 * - Until the real domain is chosen (REHABVERSE_INDEXABLE is not "1") every response says noindex.
 * - The hourly cron sends RehabVerse follow-up reminders through the same reminder job as the PNA site, but ONLY when this Worker has its own
 *   Supabase address: the job's built-in default address belongs to the PNA site and is never used here.
 * - No members-only gate, no PNA page cache.
 */
// @ts-ignore — built by `opennextjs-cloudflare build`
import openNextWorker from "./.open-next/worker.js";
import { runReminderJob, type ReminderEnv } from "./src/lib/reminders/job";
// @ts-ignore — re-exported so Wrangler still finds OpenNext's Durable Object classes
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

type Ctx = { waitUntil(promise: Promise<unknown>): void; passThroughOnException?(): void };
type Handler = { fetch(request: Request, env: unknown, ctx: Ctx): Promise<Response> };
const worker = openNextWorker as Handler;

/** The PNA site's production Supabase project: this product must never talk to it. */
const PNA_SUPABASE_REF = "oabckudgmzbbbbhkeolk";

type Env = ReminderEnv & { REHABVERSE_INDEXABLE?: string };

export default {
  async scheduled(_event: unknown, env: Env, ctx: Ctx): Promise<void> {
    const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    if (!url || url.includes(PNA_SUPABASE_REF)) {
      console.log("RehabVerse reminders skipped: this Worker has no Supabase address of its own");
      return;
    }
    ctx.waitUntil(
      runReminderJob(env)
        .then((result) => console.log("RehabVerse reminders", JSON.stringify(result)))
        .catch((error) => console.error("RehabVerse reminders crashed", error instanceof Error ? error.message : error)),
    );
  },
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const response = await worker.fetch(request, env, ctx);
    if (env.REHABVERSE_INDEXABLE === "1") return response;
    const out = new Response(response.body, response);
    out.headers.set("x-robots-tag", "noindex, nofollow");
    return out;
  },
};
