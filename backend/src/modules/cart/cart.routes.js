import { Router } from "express";
import authenticate from "../../middlewares/auth.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";

import {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
    clearCart,
    getCartPricing,
    getCartEta
} from "./cart.controller.js";

import {
    addCartItemSchema,
    updateCartItemSchema
} from "./cart.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(getCart));
router.get("/pricing", asyncHandler(getCartPricing));
router.get("/eta", asyncHandler(getCartEta));

router.post("/items", validate(addCartItemSchema), asyncHandler(addCartItem));
router.patch("/items/:itemId", validate(updateCartItemSchema), asyncHandler(updateCartItem));
router.delete("/items/:itemId", asyncHandler(removeCartItem));
router.delete("/", asyncHandler(clearCart));

export default router;
