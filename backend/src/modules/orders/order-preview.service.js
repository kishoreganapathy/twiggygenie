import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

import { getUserProfile } from "../users/users.service.js";
import { checkDishSafety } from "../safety/safety.service.js";
import { calculateCartPricing } from "../../services/pricing.service.js";
import { estimateCartEta } from "../../services/eta.service.js";

export const generateOrderPreview = async (userId) => {
    // 1. Retrieve the authenticated user's saved profile.
    const user = await getUserProfile(userId);
    const profile = user.profile;

    if (!profile) {
        throw new ApiError(
            404,
            "User profile not found. Complete your profile before previewing an order."
        );
    }

    // 2. Retrieve the active cart and its current dish information.
    const cart = await prisma.cart.findFirst({
        where: {
            userId,
            status: "ACTIVE"
        },
        orderBy: {
            createdAt: "desc"
        },
        include: {
            items: {
                include: {
                    dish: {
                        select: {
                            id: true,
                            name: true,
                            price: true,
                            vegType: true,
                            isAvailable: true,
                            prepMinutes: true
                        }
                    }
                }
            }
        }
    });

    if (!cart || cart.items.length === 0) {
        return {
            status: "BLOCKED",
            canProceed: false,
            message: "Add dishes to your cart before previewing an order.",
            blockers: ["Your cart is empty."],
            reviewReasons: [],
            cart: null,
            delivery: {
                address: profile.address,
                city: profile.city
            }
        };
    }

    // 3. Retrieve restaurant information.
    const restaurant = await prisma.restaurant.findUnique({
        where: {
            id: cart.restaurantId
        },
        select: {
            id: true,
            name: true,
            city: true,
            isOpen: true
        }
    });

    if (!restaurant) {
        throw new ApiError(404, "Cart restaurant not found");
    }

    const dishIds = cart.items.map(
        (item) => item.dish.id
    );

    // 4. Reuse existing business services.
    const [safety, pricing, eta] = await Promise.all([
        checkDishSafety(userId, dishIds),
        calculateCartPricing(userId),
        estimateCartEta(userId)
    ]);

    // 5. Collect order blockers and review requirements.
    const blockers = [];
    const reviewReasons = [];
    const warnings = [];

    if (!profile.address || !profile.address.trim()) {
        blockers.push(
            "A delivery address is required."
        );
    }

    if (!restaurant.isOpen) {
        blockers.push(
            "The restaurant is currently closed."
        );
    }

    const unavailableItems = cart.items.filter(
        (item) => !item.dish.isAvailable
    );

    if (unavailableItems.length > 0) {
        blockers.push(
            "Remove unavailable dishes before proceeding."
        );
    }

    const unsafeResults = safety.results.filter(
        (item) =>
            item.decision === "NOT_COMPATIBLE" ||
            item.decision === "NOT_SAFE"
    );

    if (unsafeResults.length > 0) {
        blockers.push(
            "One or more dishes do not meet your saved dietary or allergen requirements."
        );
    }

    const uncertainResults = safety.results.filter(
        (item) => item.decision === "REVIEW_REQUIRED"
    );

    if (uncertainResults.length > 0) {
        reviewReasons.push(
            "Some dishes have incomplete allergen information and require manual review."
        );
    }

    // 6. Pricing must be finalized before order confirmation.
    if (pricing.pricingStatus !== "FINALIZED") {
        reviewReasons.push(
            "Final pricing is not available yet. The current amount is only a food subtotal."
        );
    }

    if (pricing.hasUnavailableItems) {
        blockers.push(
            "Pricing detected unavailable cart items."
        );
    }

    if (pricing.budget && !pricing.budget.isWithinBudget) {
        warnings.push(
            "The food subtotal exceeds your saved budget."
        );
    }

    if (pricing.requiresAdditionalConfirmation) {
        warnings.push(
            "This is a high-value order and requires additional confirmation."
        );
    }

    // 7. ETA must be available for a complete preview.
    if (!eta.canEstimate) {
        reviewReasons.push(
            eta.message || "Delivery time could not be estimated."
        );
    }

    // 8. Detect concurrent cart modifications.
    const latestCart = await prisma.cart.findFirst({
        where: {
            id: cart.id,
            userId,
            status: "ACTIVE"
        },
        select: {
            id: true,
            revision: true
        }
    });

    if (
        !latestCart ||
        latestCart.revision !== cart.revision ||
        pricing.cartRevision !== cart.revision ||
        eta.cartRevision !== cart.revision
    ) {
        reviewReasons.push(
            "Your cart changed while the preview was being generated. Generate a fresh preview."
        );
    }

    // 9. Determine the final preview status.
    let status;
    let message;

    if (blockers.length > 0) {
        status = "BLOCKED";
        message = "Your order cannot proceed until the listed blockers are resolved.";
    } else if (reviewReasons.length > 0) {
        status = "REVIEW_REQUIRED";
        message = "Your order needs additional review before confirmation.";
    } else {
        status = "READY_FOR_CONFIRMATION";
        message = "All order checks passed. Your order is ready for confirmation.";
    }

    // 10. Return the consolidated preview.
    return {
        status,
        canProceed: status === "READY_FOR_CONFIRMATION",
        message,

        cart: {
            id: cart.id,
            revision: cart.revision,
            restaurant,
            items: cart.items.map((item) => ({
                cartItemId: item.id,
                dishId: item.dish.id,
                name: item.dish.name,
                quantity: item.quantity,
                unitPrice: item.dish.price,
                subtotal: item.dish.price * item.quantity,
                isAvailable: item.dish.isAvailable
            })),
            itemCount: cart.items.reduce(
                (total, item) => total + item.quantity,
                0
            )
        },

        customer: {
            name: profile.name,
            phone: profile.phone,
            diet: profile.diet,
            allergens: profile.allergens,
            budget: profile.defaultBudget
        },

        delivery: {
            address: profile.address,
            city: profile.city
        },

        safety,

        pricing,

        eta,

        blockers,
        reviewReasons,
        warnings,

        requiresAdditionalConfirmation:
            pricing.requiresAdditionalConfirmation === true,

        previewOnly: true,
        orderPlaced: false
    };
};
