import * as z from "zod/mini";

/** Validation for RegistrationForm (loaded when the form is first used). */
export const schema = z.object({
  fullName: z.string().check(z.minLength(2, "Please enter your full name")),
  email: z.string().check(z.regex(z.regexes.email, "Please enter a valid email")),
  phone: z.string().check(z.minLength(7, "Please enter a valid phone number")),
  professionalStatus: z.enum(["Student", "Graduate", "Physiotherapist", "Other"]),
  institute: z.optional(z.string()),
  city: z.string().check(z.minLength(2, "Please enter your city")),
  groupRegistration: z.optional(z.boolean()),
  consent: z.literal(true, {
    error: "Consent is required to register",
  }),
});

export type FormValues = z.infer<typeof schema>;
