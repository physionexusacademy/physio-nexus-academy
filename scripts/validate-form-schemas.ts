/**
 * The public forms' validation (zod/mini: it keeps the Cloudflare worker small). Checks that the server schemas accept a good
 * request, trim text, and refuse what must be refused, and that the forms' field messages are unchanged:
 *   node --experimental-strip-types scripts/validate-form-schemas.ts
 */
import assert from "node:assert/strict";
import { appointmentSubmissionSchema as appt, homeVisitSubmissionSchema as home } from "../src/lib/validation/public-form-schemas.ts";
import { schema as contact } from "../src/app/contact/ContactForm.schema.ts";
import { schema as book } from "../src/app/resources/BookOrderForm.schema.ts";

let checks = 0;
const ok = (c: unknown, m: string) => { checks += 1; assert.ok(c, m); };
const first = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => {
  const m: Record<string, string> = {};
  for (const i of r.error?.issues ?? []) m[i.path.join(".")] ??= i.message;
  return m;
};

const A = { fullName: "  Ali Khan ", age: "30", gender: "male", phone: " 0300 1234567 ", email: " a@b.co ", city: "Karachi", reason: "back pain", preferredDate: "2026-12-05", preferredTime: "morning", appointmentType: "online", consent: true };
const r = appt.safeParse(A);
ok(r.success && r.data.fullName === "Ali Khan" && r.data.phone === "0300 1234567" && r.data.email === "a@b.co", "appointment: good request is accepted and text is trimmed");
ok(appt.safeParse({ ...A, email: "" }).success && appt.safeParse({ ...A, email: undefined }).success, "appointment: email may be empty or missing");
for (const [name, bad] of Object.entries({
  "bad email": { ...A, email: "bad" }, "short phone": { ...A, phone: "123" }, "letters in phone": { ...A, phone: "abc1234" },
  "impossible date": { ...A, preferredDate: "2026-02-30" }, "bad slot": { ...A, preferredTime: "night" }, "no consent": { ...A, consent: false },
  "missing consent": { ...A, consent: undefined }, "long reason": { ...A, reason: "x".repeat(2001) }, "name too short": { ...A, fullName: " a " },
})) ok(!appt.safeParse(bad).success, `appointment: ${name} is refused`);

const H = { fullName: "Sara", phone: "03001234567", email: "", city: "Lahore", area: "DHA", address: "House 5 street", preferredDate: "2026-12-05", preferredTime: "evening", mobilitySummary: "knee pain", consent: true };
ok(home.safeParse(H).success, "home visit: good request is accepted");
ok(!home.safeParse({ ...H, address: "abc" }).success && !home.safeParse({ ...H, consent: false }).success && !home.safeParse({ ...H, preferredTime: "x" }).success, "home visit: bad requests are refused");
ok(!home.safeParse({ ...H, accessibilityNotes: "x".repeat(1501) }).success, "home visit: notes are capped");

ok(JSON.stringify(first(contact.safeParse({ name: "a", email: "x", message: "short" }))) === JSON.stringify({ name: "Please enter your name", email: "Please enter a valid email", message: "Please write a short message" }), "contact: field messages unchanged");
ok(contact.safeParse({ name: "Al", email: "a@b.co", message: "hello there friend" }).success, "contact: good message accepted");
const B = { bookId: "b1", fullName: "Ali", phone: "0300123", email: "", city: "KHI", deliveryAddress: "House 5 long street", quantity: 2, consent: true };
ok(book.safeParse(B).success && !book.safeParse({ ...B, quantity: 6 }).success && !book.safeParse({ ...B, quantity: 1.5 }).success && !book.safeParse({ ...B, consent: false }).success, "book order form: quantity 1-5 whole, consent required");
ok(first(book.safeParse({ ...B, consent: false })).consent === "Please confirm your order details", "book order form: consent message unchanged");

console.log(`Form schemas (zod/mini): ${checks} checks passed.`);
