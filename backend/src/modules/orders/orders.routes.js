import { Router } from "express";

import authenticate from "../../middlewares/auth.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";

import {
    getOrderPreview,
    postOrderConfirmation,
    postPlaceOrder,
    getTrackedOrder,
    postCancelOrder,
    postSimulateOrderStep
} from "./orders.controller.js";

import {
    createOrderConfirmationSchema,
    placeOrderSchema
} from "./orders.validation.js";

const router = Router();

router.use(authenticate);

router.get("/preview", asyncHandler(getOrderPreview));

router.post(
    "/confirmation",
    validate(createOrderConfirmationSchema),
    asyncHandler(postOrderConfirmation)
);

router.post(
    "/confirm",
    validate(placeOrderSchema),
    asyncHandler(postPlaceOrder)
);

router.get("/:orderId", asyncHandler(getTrackedOrder));

router.post("/:orderId/cancel", asyncHandler(postCancelOrder));

router.post(
    "/:orderId/simulate-step",
    asyncHandler(postSimulateOrderStep)
);

export default router;
