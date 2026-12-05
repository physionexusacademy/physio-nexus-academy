import * as z from "zod/mini";

/** Validation for BookOrderForm (loaded when the form is first used). */
export const schema = z.object({
  bookId: z.string().check(z.minLength(1, "Please choose a book")),
  fullName: z.string().check(z.minLength(2, "Please enter your full name")),
  phone: z.string().check(z.minLength(7, "Please enter a valid phone / WhatsApp number")),
  email: z.optional(z.union([z.string().check(z.regex(z.regexes.email, "Please enter a valid email")), z.literal("")])),
  city: z.string().check(z.minLength(2, "Please enter your city")),
  deliveryAddress: z.string().check(z.minLength(10, "Please enter your complete delivery address")),
  quantity: z.int().check(z.gte(1), z.lte(5)),
  customerNotes: z.optional(z.string().check(z.maxLength(500, "Please keep notes under 500 characters"))),
  consent: z.literal(true, { error: "Please confirm your order details" }),
});

export type FormValues = z.infer<typeof schema>;
