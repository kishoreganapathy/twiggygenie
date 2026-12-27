import { z } from "zod";

export const safetyCheckSchema = z.object({
  dishIds: z
    .array(
      z.string()
        .trim()
        .min(1, "Dish ID cannot be empty")
        .max(100, "Dish ID is too long")
    )
    .min(1, "At least one dish ID is required")
    .max(50, "You can check a maximum of 50 dishes at once")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Duplicate dish IDs are not allowed"
    ),
}).strict();
