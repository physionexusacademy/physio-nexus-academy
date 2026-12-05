import * as z from "zod/mini";

const optionalText = (max: number) =>
  z.optional(z.union([z.string().check(z.trim(), z.maxLength(max)), z.literal("")]));

const optionalEmail = z.optional(
  z.union([
    z.string().check(z.trim(), z.maxLength(254), z.regex(z.regexes.email, "Invalid email")),
    z.literal(""),
  ]),
);

const phone = z.string().check(z.trim(), z.minLength(7), z.maxLength(30), z.regex(/^[+()\d\s.-]+$/, "Invalid phone number"));

const date = z.string().check(
  z.regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  z.refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Invalid date"),
);

const consent = z.literal(true);
const text = (min: number, max: number) => z.string().check(z.trim(), z.minLength(min), z.maxLength(max));

export const appointmentSubmissionSchema = z.object({
  fullName: text(2, 100),
  age: z.optional(z.union([z.string().check(z.trim(), z.maxLength(3)), z.literal("")])),
  gender: optionalText(40),
  phone,
  email: optionalEmail,
  city: text(2, 120),
  reason: text(5, 2_000),
  preferredDate: date,
  preferredTime: z.enum(["morning", "afternoon", "evening"]),
  appointmentType: z.enum(["in-person", "online"]),
  consent,
});

export const homeVisitSubmissionSchema = z.object({
  fullName: text(2, 100),
  phone,
  email: optionalEmail,
  city: text(2, 120),
  area: text(2, 160),
  address: text(5, 500),
  preferredDate: date,
  preferredTime: z.enum(["morning", "afternoon", "evening"]),
  mobilitySummary: text(3, 2_000),
  accessibilityNotes: optionalText(1_500),
  specialInstructions: optionalText(1_500),
  consent,
});
