import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Password-reset e-mail that does not depend on the Supabase dashboard's redirect list or on the same browser.
 * The one-time token comes from the admin API and the e-mail goes out through Resend; the link opens our own page
 * (/rehabverse/auth/confirm), which asks the person to press a button before the token is used (so mail scanners that open links do not spend it).
 * The caller gives the same answer whether or not an account exists. Returns false when this route is not available (no keys, send failed),
 * so the caller can fall back to Supabase's own reset mail.
 */
const FROM_EMAIL = "Physio Nexus Academy <notifications@physionexusacademy.com>";

export type RecoveryAudience = "patient" | "student";

export async function sendRecoveryEmail(email: string, audience: RecoveryAudience, origin: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  try {
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
    if (error) return true;   // no such account (or nothing to send): same silent answer as for a real one
    const hashed = data?.properties?.hashed_token;
    if (!hashed) return false;
    const link = `${origin}/rehabverse/auth/confirm?token_hash=${encodeURIComponent(hashed)}&for=${audience}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM_EMAIL, to: [email], subject: "Choose a new password | Physio Nexus Academy",
        text: [
          "Assalam-o-alaikum,", "",
          "Someone (hopefully you) asked to reset the password of your Physio Nexus Academy account. Open this link to choose a new one:", "", link, "",
          "The link works once and for a short time, on any phone or computer. If you did not ask for it, ignore this e-mail: your password stays as it is.", "",
          "Aap ne apne Physio Nexus Academy account ka password reset karne ko kaha tha. Naya password chunne ke liye upar wali link kholein (kisi bhi phone ya computer par, sirf ek dafa). Agar aap ne nahi kaha to is email ko nazar-andaz kar dein.",
        ].join("\n"),
      }),
    });
    if (!response.ok) { console.error("Password reset e-mail failed:", response.status); return false; }
    return true;
  } catch (e) {
    console.error("Password reset e-mail error:", e);
    return false;
  }
}
