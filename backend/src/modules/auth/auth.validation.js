
import { z } from "zod";

const dietTypes = ["veg", "jain", "eggetarian", "nonveg"];

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(255),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password is too long"
    ),

  name: z.string().trim().min(2).max(100).optional(),

  phone: z.string().trim().max(20).optional(),

  address: z.string().trim().max(500).optional(),

  city: z.string().trim().min(2).max(100),

  diet: z.enum(dietTypes, {
    errorMap: () => ({
      message: "Diet must be veg, jain, eggetarian, or nonveg",
    }),
  }),

  defaultBudget: z
    .number()
    .int()
    .positive()
    .max(100000)
    .default(500),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address"),

  password: z
    .string()
    .min(1, "Password is required")
    .max(72),
});
