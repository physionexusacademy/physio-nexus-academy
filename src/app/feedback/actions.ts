"use server";

import { createAdminClient } from "@/lib/supabase/admin";

export type FeedbackResult = { ok: true } | { ok: false; error: string };

const ROLES = new Set(["Physiotherapy student", "Physiotherapist", "Patient", "Workshop participant", "Other"]);

/**
 * Anyone may tell us what PNA was like. Every entry is saved as a DRAFT in the admin Testimonials list: nothing appears on the site until the clinic
 * publishes it, and a draft is never edited into something the person did not write. Negative feedback is kept and read too (it is how the site improves).
 */
export async function submitFeedback(input: { name: string; role: string; message: string; allowShow: boolean; website?: string }): Promise<FeedbackResult> {
  if (input.website) return { ok: true }; // hidden field: only bots fill it
  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  const message = String(input.message ?? "").trim();
  const role = ROLES.has(input.role) ? input.role : "Other";
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Please write your name (2 to 80 letters)." };
  if (message.length < 20) return { ok: false, error: "Please write at least a couple of sentences (20 letters or more)." };
  if (message.length > 1200) return { ok: false, error: "Please keep it under 1200 letters." };
  if (!input.allowShow) return { ok: false, error: "Please tick the box if we may show your words on the website." };
  if (/https?:\/\/|www\./i.test(message)) return { ok: false, error: "Please leave out web links." };
  const { error } = await createAdminClient().from("testimonials").insert({ name, role, content: message, status: "draft" });
  if (error) return { ok: false, error: "Could not save just now. Please try again in a minute." };
  return { ok: true };
}
