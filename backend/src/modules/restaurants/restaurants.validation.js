
import { z } from "zod";

// Convert string query parameters into actual booleans.
const booleanQuery = z.preprocess((value) => {
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
}, z.boolean());

// Restaurant listing query validation.
export const restaurantQuerySchema = z.object({
    city: z.string().trim().min(1).optional(),

    cuisine: z.string().trim().min(1).optional(),

    search: z.string().trim().min(1).optional(),

    isOpen: booleanQuery.optional(),

    minRating: z.coerce.number()
        .min(0)
        .max(5)
        .optional(),

    priceBand: z.coerce.number()
        .int()
        .min(1)
        .max(5)
        .optional(),

    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(100)
        .default(10),

    sortBy: z.enum([
        "name",
        "rating",
        "priceBand",
        "createdAt"
    ]).default("rating"),

    order: z.enum([
        "asc",
        "desc"
    ]).default("desc")
}).strict();

// Restaurant ID validation.
export const restaurantIdSchema = z.object({
    id: z.string().trim().min(1, "Restaurant ID is required")
});
