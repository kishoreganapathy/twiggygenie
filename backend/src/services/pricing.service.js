import prisma from "../config/database.js";
import ApiError from "../utils/ApiError.js";
import { env } from "../config/env.js";

const HIGH_VALUE_THRESHOLD = 2000;

const calculateSafeAmount = (amount, description) => {
    if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new ApiError(
            400,
            `${description} exceeds supported pricing limits`
        );
    }

    return amount;
};

export const calculateCartPricing = async (userId) => {
    const [profile, cart] = await Promise.all([
        prisma.userProfile.findUnique({
            where: {
                userId
            },
            select: {
                defaultBudget: true
            }
        }),

        prisma.cart.findFirst({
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
                                isAvailable: true
                            }
                        }
                    }
                }
            }
        })
    ]);

    if (!profile) {
        throw new ApiError(404, "User profile not found");
    }

    const deliveryFee = env.DELIVERY_FEE_INR;
    const platformFee = env.PLATFORM_FEE_INR;

    // Tax is deliberately disabled until the applicable tax rules
    // and calculation base have been established.
    const tax = 0;
    const discount = 0;

    if (!cart || cart.items.length === 0) {
        return {
            cartId: cart?.id ?? null,
            cartRevision: cart?.revision ?? null,
            currency: "INR",
            itemCount: 0,
            items: [],

            foodSubtotal: 0,

            deliveryFee,
            platformFee,
            tax,
            taxStatus: "DISABLED",
            taxIncluded: false,

            discount: 0,
            finalPayableAmount: null,
            pricingStatus: "NO_ITEMS",

            budget: {
                amount: profile.defaultBudget,
                isWithinBudget: true,
                remainingBudget: profile.defaultBudget
            },

            hasUnavailableItems: false,
            requiresAdditionalConfirmation: false
        };
    }

    const items = cart.items.map((item) => {
        const unitPrice = calculateSafeAmount(
            item.dish.price,
            "Dish price"
        );

        const subtotal = calculateSafeAmount(
            unitPrice * item.quantity,
            "Dish subtotal"
        );

        return {
            cartItemId: item.id,
            dishId: item.dish.id,
            name: item.dish.name,
            unitPrice,
            quantity: item.quantity,
            subtotal,
            isAvailable: item.dish.isAvailable
        };
    });

    const foodSubtotal = calculateSafeAmount(
        items.reduce(
            (total, item) => total + item.subtotal,
            0
        ),
        "Food subtotal"
    );

    const additionalFees = calculateSafeAmount(
        deliveryFee + platformFee,
        "Additional fees"
    );

    const finalPayableAmount = calculateSafeAmount(
        foodSubtotal + additionalFees + tax - discount,
        "Final payable amount"
    );

    const isWithinBudget =
        finalPayableAmount <= profile.defaultBudget;

    const hasUnavailableItems = items.some(
        (item) => !item.isAvailable
    );

    return {
        cartId: cart.id,
        cartRevision: cart.revision,
        currency: "INR",

        itemCount: items.reduce(
            (total, item) => total + item.quantity,
            0
        ),

        items,

        foodSubtotal,

        deliveryFee,
        platformFee,

        additionalFees,

        tax,
        taxStatus: "DISABLED",
        taxIncluded: false,

        discount,

        finalPayableAmount,
        pricingStatus: "FINALIZED",

        budget: {
            amount: profile.defaultBudget,
            isWithinBudget,
            remainingBudget:
                profile.defaultBudget - finalPayableAmount
        },

        hasUnavailableItems,

        requiresAdditionalConfirmation:
            finalPayableAmount > HIGH_VALUE_THRESHOLD
    };
};
