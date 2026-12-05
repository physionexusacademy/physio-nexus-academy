import * as z from "zod/mini";

/** Validation for ContactForm (loaded when the form is first used). */
export const schema = z.object({
  name: z.string().check(z.minLength(2, "Please enter your name")),
  email: z.string().check(z.regex(z.regexes.email, "Please enter a valid email")),
  message: z.string().check(z.minLength(10, "Please write a short message")),
});

export type FormValues = z.infer<typeof schema>;
