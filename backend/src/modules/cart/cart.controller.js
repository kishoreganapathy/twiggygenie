import {
    getCart as getCartService,
    addCartItem as addCartItemService,
    updateCartItem as updateCartItemService,
    removeCartItem as removeCartItemService,
    clearCart as clearCartService
} from "./cart.service.js";

import { calculateCartPricing } from "../../services/pricing.service.js";
import { estimateCartEta } from "../../services/eta.service.js";

export const getCart = async (req, res) => {
    const cart = await getCartService(req.user.id);

    res.status(200).json({
        success: true,
        message: cart ? "Cart fetched successfully" : "Your cart is empty",
        data: cart
    });
};

export const addCartItem = async (req, res) => {
    const cart = await addCartItemService(req.user.id, req.body);

    res.status(200).json({
        success: true,
        message: "Dish added to cart successfully",
        data: cart
    });
};

export const updateCartItem = async (req, res) => {
    const cart = await updateCartItemService(
        req.user.id,
        req.params.itemId,
        req.body.quantity
    );

    res.status(200).json({
        success: true,
        message: "Cart item quantity updated successfully",
        data: cart
    });
};

export const removeCartItem = async (req, res) => {
    const cart = await removeCartItemService(
        req.user.id,
        req.params.itemId
    );

    res.status(200).json({
        success: true,
        message: "Cart item removed successfully",
        data: cart
    });
};

export const clearCart = async (req, res) => {
    const cart = await clearCartService(req.user.id);

    res.status(200).json({
        success: true,
        message: "Cart cleared successfully",
        data: cart
    });
};

export const getCartPricing = async (req, res) => {
    const pricing = await calculateCartPricing(req.user.id);

    res.status(200).json({
        success: true,
        message: "Cart pricing calculated successfully",
        data: pricing
    });
};

export const getCartEta = async (req, res) => {
    const eta = await estimateCartEta(req.user.id);

    res.status(200).json({
        success: true,
        message: eta.message,
        data: eta
    });
};
