import { z } from "zod";

export const evalTokenSchema = z
  .object({
    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),

    allergens: z
      .array(z.string().trim().min(1).max(100))
      .max(20)
      .default([]),

    city: z.string().trim().min(2).max(100),

    budget: z.number().int().positive().max(100000),
  })
  .strict();