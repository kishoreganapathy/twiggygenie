import { randomBytes, createHash } from "node:crypto";

import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { env } from "../../config/env.js";

import { generateOrderPreview } from "./order-preview.service.js";

const HIGH_VALUE_THRESHOLD = 2000;

const canonicalize = (value) => {
    if (Array.isArray(value)) {
        return value.map(canonicalize);
    }

    if (value !== null && typeof value === "object") {
        return Object.keys(value)
            .sort()
            .reduce((result, key) => {
                result[key] = canonicalize(value[key]);
                return result;
            }, {});
    }

    return value;
};

export const hashOrderConfirmationToken = (token) => {
    return createHash("sha256")
        .update(token, "utf8")
        .digest("hex");
};

export const hashOrderSnapshot = (snapshot) => {
    return createHash("sha256")
        .update(JSON.stringify(canonicalize(snapshot)), "utf8")
        .digest("hex");
};

export const createOrderConfirmation = async (
    userId,
    acknowledgeHighValue = false
) => {
    const preview = await generateOrderPreview(userId);

    if (preview.status !== "READY_FOR_CONFIRMATION") {
        throw new ApiError(409, "Order is not ready for confirmation", {
            status: preview.status,
            blockers: preview.blockers ?? [],
            reviewReasons: preview.reviewReasons ?? [],
            warnings: preview.warnings ?? []
        });
    }

    if (
        !preview.cart?.id ||
        !Number.isSafeInteger(preview.cart.revision)
    ) {
        throw new ApiError(409, "Order preview is missing valid cart information");
    }

    const requiresHighValueAcknowledgement =
        preview.requiresAdditionalConfirmation === true;

    if (
        requiresHighValueAcknowledgement &&
        acknowledgeHighValue !== true
    ) {
        throw new ApiError(
            409,
            "Explicit acknowledgement is required for this high-value order",
            {
                finalPayableAmount: preview.pricing.finalPayableAmount,
                threshold: HIGH_VALUE_THRESHOLD,
                acknowledgementRequired: true,
                requiredField: "acknowledgeHighValue"
            }
        );
    }

    const confirmationToken = randomBytes(32).toString("hex");
    const tokenHash = hashOrderConfirmationToken(confirmationToken);

    const snapshot = {
        preview,
        acknowledgement: {
            highValueAcknowledged:
                requiresHighValueAcknowledgement &&
                acknowledgeHighValue === true,
            acknowledgedAt: requiresHighValueAcknowledgement
                ? new Date().toISOString()
                : null
        }
    };

    const snapshotHash = hashOrderSnapshot(snapshot);
    const ttlMinutes = env.ORDER_CONFIRMATION_TTL_MINUTES;
    const now = new Date();
    const expiresAt = new Date(
        now.getTime() + ttlMinutes * 60 * 1000
    );

    const confirmation = await prisma.$transaction(async (tx) => {
        const currentCart = await tx.cart.findFirst({
            where: {
                id: preview.cart.id,
                userId,
                status: "ACTIVE"
            },
            select: {
                id: true,
                revision: true
            }
        });

        if (!currentCart || currentCart.revision !== preview.cart.revision) {
            throw new ApiError(
                409,
                "Your cart changed before confirmation was generated. Generate a fresh order preview."
            );
        }

        return tx.orderConfirmation.create({
            data: {
                tokenHash,
                userId,
                cartId: currentCart.id,
                snapshotHash,
                snapshot,
                expiresAt
            },
            select: {
                id: true,
                cartId: true,
                snapshotHash: true,
                expiresAt: true,
                createdAt: true
            }
        });
    });

    return {
        confirmationId: confirmation.id,
        confirmationToken,
        cartId: confirmation.cartId,
        snapshotHash: confirmation.snapshotHash,
        createdAt: confirmation.createdAt,
        expiresAt: confirmation.expiresAt,
        expiresInMinutes: ttlMinutes,
        highValueAcknowledged:
            snapshot.acknowledgement.highValueAcknowledged,
        singleUse: true,
        orderPlaced: false
    };
};

const assessDiet = (diet, dish) => {
    const vegType = String(dish.vegType).toLowerCase();

    if (diet === "veg") {
        return vegType === "veg";
    }

    if (diet === "eggetarian") {
        return ["veg", "egg"].includes(vegType);
    }

    if (diet === "nonveg") {
        return ["veg", "egg", "nonveg"].includes(vegType);
    }

    if (diet === "jain") {
        return vegType === "veg" && dish.jainFriendly === true;
    }

    return false;
};

const safeAmount = (value, description) => {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new ApiError(409, `${description} is invalid`);
    }

    return value;
};

const getDeliveryWindow = () => {
    const minimum = Number(process.env.ETA_DELIVERY_MIN_MINUTES ?? 20);
    const maximum = Number(process.env.ETA_DELIVERY_MAX_MINUTES ?? 35);

    if (
        !Number.isSafeInteger(minimum) ||
        !Number.isSafeInteger(maximum) ||
        minimum < 0 ||
        maximum < minimum
    ) {
        throw new ApiError(500, "ETA delivery configuration is invalid");
    }

    return { minimum, maximum };
};

export const placeOrder = async (userId, confirmationToken) => {
    if (typeof confirmationToken !== "string") {
        throw new ApiError(400, "A valid confirmation token is required");
    }

    const tokenHash = hashOrderConfirmationToken(confirmationToken);
    const now = new Date();

    try {
        return await prisma.$transaction(async (tx) => {
            // 1. Find this user's confirmation without exposing the raw token.
            const confirmation = await tx.orderConfirmation.findFirst({
                where: {
                    tokenHash,
                    userId
                }
            });

            if (!confirmation) {
                throw new ApiError(404, "Order confirmation not found");
            }

            if (confirmation.usedAt) {
                throw new ApiError(409, "This confirmation token has already been used");
            }

            if (confirmation.expiresAt <= now) {
                throw new ApiError(410, "Order confirmation has expired. Generate a new one.");
            }

            // 2. Verify the stored snapshot has not been altered.
            const snapshot = confirmation.snapshot;
            const preview = snapshot?.preview;

            if (
                !preview ||
                preview.status !== "READY_FOR_CONFIRMATION" ||
                !preview.cart ||
                !preview.pricing ||
                !Array.isArray(preview.pricing.items)
            ) {
                throw new ApiError(409, "Order confirmation snapshot is invalid");
            }

            if (hashOrderSnapshot(snapshot) !== confirmation.snapshotHash) {
                throw new ApiError(409, "Order confirmation snapshot integrity check failed");
            }

            if (preview.cart.id !== confirmation.cartId) {
                throw new ApiError(409, "Confirmation cart does not match its snapshot");
            }

            // 3. Reload profile, cart, dishes, allergens, and restaurant.
            const [profile, cart] = await Promise.all([
                tx.userProfile.findUnique({
                    where: { userId },
                    include: {
                        allergens: {
                            include: {
                                allergen: {
                                    select: { name: true }
                                }
                            }
                        }
                    }
                }),

                tx.cart.findFirst({
                    where: {
                        id: confirmation.cartId,
                        userId,
                        status: "ACTIVE"
                    },
                    include: {
                        items: {
                            include: {
                                dish: {
                                    include: {
                                        allergens: {
                                            include: {
                                                allergen: {
                                                    select: { name: true }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                })
            ]);

            if (!profile || !cart || cart.items.length === 0) {
                throw new ApiError(409, "The confirmed cart or user profile is no longer available");
            }

            if (cart.revision !== preview.cart.revision) {
                throw new ApiError(409, "Cart changed after confirmation. Generate a new confirmation.");
            }

            const restaurant = await tx.restaurant.findUnique({
                where: { id: cart.restaurantId }
            });

            if (!restaurant || !restaurant.isOpen) {
                throw new ApiError(409, "The restaurant is unavailable or closed");
            }

            if (restaurant.city !== profile.city) {
                throw new ApiError(409, "Restaurant city does not match the saved delivery city");
            }

            if (!profile.address?.trim()) {
                throw new ApiError(409, "A delivery address is required");
            }

            // 4. Compare current cart contents and prices with the confirmed snapshot.
            const confirmedItems = preview.pricing.items
                .map((item) => ({
                    cartItemId: item.cartItemId,
                    dishId: item.dishId,
                    unitPrice: item.unitPrice,
                    quantity: item.quantity,
                    subtotal: item.subtotal
                }))
                .sort((a, b) => a.dishId.localeCompare(b.dishId));

            const currentItems = cart.items
                .map((item) => ({
                    cartItemId: item.id,
                    dishId: item.dish.id,
                    unitPrice: item.dish.price,
                    quantity: item.quantity,
                    subtotal: safeAmount(
                        item.dish.price * item.quantity,
                        "Dish subtotal"
                    )
                }))
                .sort((a, b) => a.dishId.localeCompare(b.dishId));

            if (JSON.stringify(confirmedItems) !== JSON.stringify(currentItems)) {
                throw new ApiError(
                    409,
                    "Cart items or prices changed after confirmation. Generate a new confirmation."
                );
            }

            // 5. Recheck availability and food safety using current database data.
            const userAllergens = profile.allergens.map(
                (item) => item.allergen.name.toLowerCase()
            );

            for (const item of cart.items) {
                const dish = item.dish;

                if (!dish.isAvailable) {
                    throw new ApiError(409, `Dish "${dish.name}" is no longer available`);
                }

                if (!assessDiet(profile.diet, dish)) {
                    throw new ApiError(409, `Dish "${dish.name}" no longer matches the saved diet`);
                }

                if (!dish.allergenMetadataKnown) {
                    throw new ApiError(
                        409,
                        `Allergen information for "${dish.name}" is incomplete. Manual review is required.`
                    );
                }

                const dishAllergens = dish.allergens.map(
                    (entry) => entry.allergen.name.toLowerCase()
                );

                const conflicts = dishAllergens.filter(
                    (name) => userAllergens.includes(name)
                );

                if (conflicts.length > 0) {
                    throw new ApiError(
                        409,
                        `Food safety conflict detected for "${dish.name}"`,
                        { matchedAllergens: conflicts }
                    );
                }
            }

            // 6. Recalculate the payable amount from current database values.
            const foodSubtotal = safeAmount(
                currentItems.reduce((sum, item) => sum + item.subtotal, 0),
                "Food subtotal"
            );

            const deliveryFee = env.DELIVERY_FEE_INR;
            const platformFee = env.PLATFORM_FEE_INR;

            const finalPayableAmount = safeAmount(
                foodSubtotal + deliveryFee + platformFee,
                "Final payable amount"
            );

            const requiresHighValueAcknowledgement =
                finalPayableAmount > HIGH_VALUE_THRESHOLD;

            if (
                requiresHighValueAcknowledgement &&
                snapshot.acknowledgement?.highValueAcknowledged !== true
            ) {
                throw new ApiError(
                    409,
                    "High-value order acknowledgement is missing"
                );
            }

            // 7. Recalculate ETA.
            const preparationMinutes = Math.max(
                ...cart.items.map((item) => item.dish.prepMinutes)
            );

            safeAmount(preparationMinutes, "Preparation time");

            const deliveryWindow = getDeliveryWindow();
            const estimatedMinutes =
                preparationMinutes + deliveryWindow.maximum;

            safeAmount(estimatedMinutes, "Estimated delivery time");

            // 8. Atomically consume the confirmation token.
            const consumed = await tx.orderConfirmation.updateMany({
                where: {
                    id: confirmation.id,
                    userId,
                    usedAt: null,
                    expiresAt: { gt: now }
                },
                data: {
                    usedAt: now
                }
            });

            if (consumed.count !== 1) {
                throw new ApiError(
                    409,
                    "Confirmation token is expired or has already been used"
                );
            }

            // 9. Create the order and immutable dish snapshots.
            const order = await tx.foodOrder.create({
                data: {
                    userId,
                    restaurantId: restaurant.id,
                    status: "PLACED",
                    totalAmount: finalPayableAmount,
                    deliveryAddress: profile.address,
                    estimatedMinutes,
                    items: {
                        create: cart.items.map((item) => ({
                            dishId: item.dish.id,
                            dishName: item.dish.name,
                            unitPrice: item.dish.price,
                            quantity: item.quantity,
                            subtotal: item.dish.price * item.quantity,
                            dishSnapshot: {
                                id: item.dish.id,
                                name: item.dish.name,
                                vegType: item.dish.vegType,
                                jainFriendly: item.dish.jainFriendly,
                                spiceLevel: item.dish.spiceLevel,
                                price: item.dish.price,
                                prepMinutes: item.dish.prepMinutes,
                                allergenMetadataKnown: item.dish.allergenMetadataKnown,
                                allergens: item.dish.allergens.map(
                                    (entry) => entry.allergen.name
                                )
                            }
                        }))
                    },
                    history: {
                        create: {
                            status: "PLACED",
                            note: "Order placed successfully"
                        }
                    }
                },
                include: {
                    items: true,
                    history: {
                        orderBy: { createdAt: "asc" }
                    }
                }
            });

            // 10. Check out the cart with optimistic concurrency protection.
            const checkedOut = await tx.cart.updateMany({
                where: {
                    id: cart.id,
                    userId,
                    status: "ACTIVE",
                    revision: cart.revision
                },
                data: {
                    status: "CHECKED_OUT",
                    revision: { increment: 1 }
                }
            });

            if (checkedOut.count !== 1) {
                throw new ApiError(
                    409,
                    "Cart changed during order placement. Please generate a new confirmation."
                );
            }

            return {
                order,
                pricing: {
                    currency: "INR",
                    foodSubtotal,
                    deliveryFee,
                    platformFee,
                    finalPayableAmount
                },
                eta: {
                    estimatedMinutes,
                    isLiveTrafficBased: false
                },
                confirmation: {
                    id: confirmation.id,
                    used: true,
                    usedAt: now
                },
                payment: {
                    status: "NOT_PROCESSED",
                    message: "No payment gateway is integrated."
                }
            };
        }, {
            isolationLevel: "Serializable"
        });
    } catch (error) {
        if (error?.code === "P2034") {
            throw new ApiError(
                409,
                "A concurrent cart or order update occurred. Please generate a fresh confirmation."
            );
        }

        throw error;
    }
};
