import * as z from "zod/mini";

/** Validation for HomeVisitForm (loaded when the form is first used). */
export const schema = z.object({
  fullName: z.string().check(z.minLength(2, "Please enter your full name")),
  phone: z.string().check(z.minLength(7, "Please enter a valid phone / WhatsApp number")),
  email: z.optional(z.union([z.string().check(z.regex(z.regexes.email, "Please enter a valid email address")), z.literal("")])),
  city: z.string().check(z.minLength(2, "Please enter your city")),
  area: z.string().check(z.minLength(2, "Please enter your area / neighborhood")),
  address: z.string().check(z.minLength(5, "Please enter the full visit address")),
  preferredDate: z.string().check(z.minLength(1, "Please select a preferred date")),
  preferredTime: z.string().check(z.minLength(1, "Please select a preferred time")),
  mobilitySummary: z.string().check(z.minLength(3, "Please briefly describe the condition")),
  accessibilityNotes: z.optional(z.string()),
  specialInstructions: z.optional(z.string()),
  consent: z.literal(true, {
    error: "Consent is required to submit this request",
  }),
});

export type FormValues = z.infer<typeof schema>;
