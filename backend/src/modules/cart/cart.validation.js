import { z } from "zod";

export const addCartItemSchema = z.object({
    dishId: z.string().trim().min(1, "Dish ID is required"),
    quantity: z.number().int().min(1).max(99).default(1)
}).strict();

export const updateCartItemSchema = z.object({
    quantity: z.number().int().min(1).max(99)
}).strict();
