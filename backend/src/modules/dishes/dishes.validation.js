
import { z } from "zod";

// Convert URL boolean strings into actual booleans.
const booleanQuery = z.preprocess((value) => {
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
}, z.boolean());

// Menu listing validation.
export const dishQuerySchema = z.object({

    vegType: z.string()
        .trim()
        .min(1)
        .optional(),

    minPrice: z.coerce.number()
        .int()
        .min(0)
        .optional(),

    maxPrice: z.coerce.number()
        .int()
        .min(0)
        .optional(),

    spiceLevel: z.coerce.number()
        .int()
        .min(1)
        .max(5)
        .optional(),

    jainFriendly: booleanQuery.optional(),

    isAvailable: booleanQuery.default(true),

    search: z.string()
        .trim()
        .min(1)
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
        "price",
        "rating",
        "spiceLevel",
        "prepMinutes"
    ]).default("rating"),

    order: z.enum([
        "asc",
        "desc"
    ]).default("desc")

})
.strict()
.superRefine((data, ctx) => {

    if (
        data.minPrice !== undefined &&
        data.maxPrice !== undefined &&
        data.minPrice > data.maxPrice
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["minPrice"],
            message: "Minimum price cannot exceed maximum price"
        });
    }

});

// Validate restaurant ID.
export const restaurantIdSchema = z.object({
    restaurantId: z.string().trim().min(1)
});

// Validate individual dish ID.
export const dishIdSchema = z.object({
    id: z.string().trim().min(1)
});
