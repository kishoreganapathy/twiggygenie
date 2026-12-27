import { z } from "zod";

export const createOrderConfirmationSchema = z.object({
    acknowledgeHighValue: z.boolean().default(false)
}).strict();

export const placeOrderSchema = z.object({
    confirmationToken: z.string()
        .trim()
        .min(64, "Confirmation token is required")
        .max(128, "Confirmation token is invalid")
}).strict();
