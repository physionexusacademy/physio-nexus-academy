import * as z from "zod/mini";

/** Validation for AppointmentForm (loaded when the form is first used). */
export const schema = z.object({
  fullName: z.string().check(z.minLength(2, "Please enter your full name")),
  age: z.optional(z.string()),
  gender: z.optional(z.string()),
  phone: z.string().check(z.minLength(7, "Please enter a valid phone / WhatsApp number")),
  email: z.optional(z.union([z.string().check(z.regex(z.regexes.email, "Please enter a valid email")), z.literal("")])),
  city: z.string().check(z.minLength(2, "Please enter your city / area")),
  reason: z.string().check(z.minLength(5, "Please briefly describe the reason for consultation")),
  preferredDate: z.string().check(z.minLength(1, "Please select a preferred date")),
  preferredTime: z.string().check(z.minLength(1, "Please select a preferred time slot")),
  appointmentType: z.enum(["in-person", "online"]),
  consent: z.literal(true, {
    error: "Consent is required to submit this request",
  }),
});

export type FormValues = z.infer<typeof schema>;
