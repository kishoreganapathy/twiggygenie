import prisma from "../config/database.js";
import ApiError from "../utils/ApiError.js";

const DEFAULT_DELIVERY_MIN_MINUTES = 20;
const DEFAULT_DELIVERY_MAX_MINUTES = 35;

const getDeliveryWindow = () => {
    const minimum = Number(
        process.env.ETA_DELIVERY_MIN_MINUTES ??
        DEFAULT_DELIVERY_MIN_MINUTES
    );

    const maximum = Number(
        process.env.ETA_DELIVERY_MAX_MINUTES ??
        DEFAULT_DELIVERY_MAX_MINUTES
    );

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

export const estimateCartEta = async (userId) => {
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
                            prepMinutes: true,
                            isAvailable: true
                        }
                    }
                }
            }
        }
    });

    if (!cart || cart.items.length === 0) {
        return {
            canEstimate: false,
            status: "NO_ACTIVE_CART",
            message: "Add dishes to your cart to estimate delivery time",
            estimatedPreparationMinutes: null,
            estimatedDeliveryMinutes: null,
            estimatedTotalMinutes: null
        };
    }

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

    const items = cart.items.map((item) => ({
        dishId: item.dish.id,
        name: item.dish.name,
        quantity: item.quantity,
        prepMinutes: item.dish.prepMinutes,
        isAvailable: item.dish.isAvailable
    }));

    const unavailableItems = items.filter(
        (item) => !item.isAvailable
    );

    if (unavailableItems.length > 0) {
        return {
            canEstimate: false,
            status: "UNAVAILABLE_ITEMS",
            message: "Remove unavailable dishes before estimating delivery time",
            cartId: cart.id,
            cartRevision: cart.revision,
            restaurant,
            items,
            unavailableItems: unavailableItems.map((item) => ({
                dishId: item.dishId,
                name: item.name
            })),
            estimatedPreparationMinutes: null,
            estimatedDeliveryMinutes: null,
            estimatedTotalMinutes: null
        };
    }

    if (!restaurant.isOpen) {
        return {
            canEstimate: false,
            status: "RESTAURANT_CLOSED",
            message: "The restaurant is currently closed",
            cartId: cart.id,
            cartRevision: cart.revision,
            restaurant,
            items,
            estimatedPreparationMinutes: null,
            estimatedDeliveryMinutes: null,
            estimatedTotalMinutes: null
        };
    }

    const preparationMinutes = Math.max(
        ...items.map((item) => item.prepMinutes)
    );

    if (
        !Number.isSafeInteger(preparationMinutes) ||
        preparationMinutes < 0
    ) {
        throw new ApiError(500, "Invalid dish preparation time in database");
    }

    const deliveryWindow = getDeliveryWindow();

    return {
        canEstimate: true,
        status: "ESTIMATED",
        message: "Delivery time estimated successfully",
        cartId: cart.id,
        cartRevision: cart.revision,
        restaurant,
        items,
        estimatedPreparationMinutes: preparationMinutes,
        estimatedDeliveryMinutes: {
            minimum: deliveryWindow.minimum,
            maximum: deliveryWindow.maximum
        },
        estimatedTotalMinutes: {
            minimum: preparationMinutes + deliveryWindow.minimum,
            maximum: preparationMinutes + deliveryWindow.maximum
        },
        estimationMethod: "MAX_DISH_PREPARATION_PLUS_CONFIGURED_DELIVERY_WINDOW",
        isLiveTrafficBased: false
    };
};
