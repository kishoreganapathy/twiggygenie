
import { z } from "zod";

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),

    phone: z.string().trim().max(20).optional(),

    address: z.string().trim().max(500).optional(),

    city: z.string().trim().min(2).max(100).optional(),

    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(),

    defaultBudget: z.number().int().positive().max(100000).optional(),

    allergens: z
      .array(z.string().trim().toLowerCase().min(1))
      .max(7)
      .refine(
        (values) => new Set(values).size === values.length,
        "Duplicate allergen preferences are not allowed"
      )
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "Provide at least one profile field to update"
  );
export const addAllergensSchema = z
  .object({
    allergens: z
      .array(z.string().trim().toLowerCase().min(1).max(100))
      .min(1)
      .max(7)
      .refine(
        (values) => new Set(values).size === values.length,
        "Duplicate allergens are not allowed"
      ),
  })
  .strict();