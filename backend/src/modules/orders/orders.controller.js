import { generateOrderPreview } from "./order-preview.service.js";

import {
    createOrderConfirmation,
    placeOrder
} from "./order-confirmation.service.js";

import {
    trackOrder,
    cancelOrder,
    advanceOrderStatus
} from "./order-lifecycle.service.js";

import ApiError from "../../utils/ApiError.js";

export const getOrderPreview = async (req, res) => {
    const preview = await generateOrderPreview(req.user.id);

    return res.status(200).json({
        success: true,
        message: preview.message,
        data: preview
    });
};

export const postOrderConfirmation = async (req, res) => {
    const confirmation = await createOrderConfirmation(
        req.user.id,
        req.body.acknowledgeHighValue
    );

    return res.status(201).json({
        success: true,
        message: "Order confirmation generated successfully",
        data: confirmation
    });
};

export const postPlaceOrder = async (req, res) => {
    const result = await placeOrder(
        req.user.id,
        req.body.confirmationToken
    );

    return res.status(201).json({
        success: true,
        message: "Order placed successfully",
        data: result
    });
};

export const getTrackedOrder = async (req, res) => {
    const order = await trackOrder(req.user.id, req.params.orderId);

    return res.status(200).json({
        success: true,
        message: "Order details fetched successfully",
        data: order
    });
};

export const postCancelOrder = async (req, res) => {
    const result = await cancelOrder(req.user.id, req.params.orderId);

    return res.status(200).json({
        success: true,
        message: "Order cancelled successfully",
        data: result
    });
};

export const postSimulateOrderStep = async (req, res) => {
    if (process.env.NODE_ENV === "production") {
        throw new ApiError(404, "Route not found");
    }

    const result = await advanceOrderStatus(
        req.user.id,
        req.params.orderId
    );

    return res.status(200).json({
        success: true,
        message: "Order lifecycle advanced successfully",
        data: result
    });
};
