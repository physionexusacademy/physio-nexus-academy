/** A signed "exam started" ticket, so the server can check the time limit without storing anything. HMAC-SHA256 over user, course and start time. */
const enc = new TextEncoder();

async function sign(data: string): Promise<string> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!secret) throw new Error("Server secret missing");
  const key = await crypto.subtle.importKey("raw", enc.encode("pna-course-exam:" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function makeTicket(userId: string, slug: string, startedAt: number) {
  return `${startedAt}.${await sign(`${userId}|${slug}|${startedAt}`)}`;
}

/** The start time in ms if the ticket is genuine for this user and course, else null. */
export async function readTicket(ticket: string, userId: string, slug: string): Promise<number | null> {
  const [t, mac] = ticket.split(".");
  const startedAt = Number(t);
  if (!Number.isFinite(startedAt) || !mac) return null;
  const expected = await sign(`${userId}|${slug}|${startedAt}`);
  if (expected.length !== mac.length) return null;
  let diff = 0;
  for (let i = 0; i < mac.length; i++) diff |= expected.charCodeAt(i) ^ mac.charCodeAt(i);
  return diff === 0 ? startedAt : null;
}
