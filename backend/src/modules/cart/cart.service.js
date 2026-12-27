import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const ACTIVE = "ACTIVE";

// Fetch and format the user's active cart.
export const getCart = async (userId) => {
    const cart = await prisma.cart.findFirst({
        where: {
            userId,
            status: ACTIVE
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
                            restaurantId: true,
                            name: true,
                            vegType: true,
                            price: true,
                            isAvailable: true,
                            prepMinutes: true,
                            allergenMetadataKnown: true
                        }
                    }
                },
                orderBy: {
                    createdAt: "asc"
                }
            }
        }
    });

    if (!cart) {
        return null;
    }

    const restaurant = await prisma.restaurant.findUnique({
        where: {
            id: cart.restaurantId
        },
        select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true
        }
    });

    const items = cart.items.map((item) => ({
        id: item.id,
        dishId: item.dishId,
        name: item.dish.name,
        vegType: item.dish.vegType,
        unitPrice: item.dish.price,
        quantity: item.quantity,
        subtotal: item.dish.price * item.quantity,
        isAvailable: item.dish.isAvailable,
        prepMinutes: item.dish.prepMinutes,
        allergenMetadataKnown: item.dish.allergenMetadataKnown
    }));

    const itemCount = items.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const totalAmount = items.reduce(
        (total, item) => total + item.subtotal,
        0
    );

    return {
        id: cart.id,
        restaurantId: cart.restaurantId,
        restaurant,
        status: cart.status,
        revision: cart.revision,
        items,
        itemCount,
        totalAmount,
        createdAt: cart.createdAt,
        updatedAt: cart.updatedAt
    };
};


// Add a dish to the active cart.
export const addCartItem = async (userId, data) => {
    const { dishId, quantity } = data;

    await prisma.$transaction(async (tx) => {
        const dish = await tx.dish.findUnique({
            where: {
                id: dishId
            },
            select: {
                id: true,
                restaurantId: true,
                isAvailable: true
            }
        });

        if (!dish) {
            throw new ApiError(404, "Dish not found");
        }

        if (!dish.isAvailable) {
            throw new ApiError(400, "This dish is currently unavailable");
        }

        let cart = await tx.cart.findFirst({
            where: {
                userId,
                status: ACTIVE
            },
            orderBy: {
                createdAt: "desc"
            },
            include: {
                items: {
                    select: {
                        id: true
                    }
                }
            }
        });

        if (cart && cart.restaurantId !== dish.restaurantId) {
            if (cart.items.length > 0) {
                throw new ApiError(
                    409,
                    "Your cart already contains items from another restaurant. Clear your cart before adding dishes from this restaurant."
                );
            }

            // An empty cart can safely switch restaurants.
            await tx.cart.update({
                where: {
                    id: cart.id
                },
                data: {
                    restaurantId: dish.restaurantId,
                    revision: {
                        increment: 1
                    }
                }
            });
        }

        if (!cart) {
            cart = await tx.cart.create({
                data: {
                    userId,
                    restaurantId: dish.restaurantId
                }
            });
        }

        const existingItem = await tx.cartItem.findUnique({
            where: {
                cartId_dishId: {
                    cartId: cart.id,
                    dishId
                }
            }
        });

        const newQuantity = existingItem
            ? existingItem.quantity + quantity
            : quantity;

        if (newQuantity > 99) {
            throw new ApiError(
                400,
                "Maximum quantity of a dish in the cart is 99"
            );
        }

        if (existingItem) {
            await tx.cartItem.update({
                where: {
                    id: existingItem.id
                },
                data: {
                    quantity: newQuantity
                }
            });
        } else {
            await tx.cartItem.create({
                data: {
                    cartId: cart.id,
                    dishId,
                    quantity
                }
            });
        }

        await tx.cart.update({
            where: {
                id: cart.id
            },
            data: {
                revision: {
                    increment: 1
                }
            }
        });
    });

    return getCart(userId);
};


// Set an item's quantity to an exact value.
export const updateCartItem = async (
    userId,
    itemId,
    quantity
) => {
    await prisma.$transaction(async (tx) => {
        const item = await tx.cartItem.findFirst({
            where: {
                id: itemId,
                cart: {
                    is: {
                        userId,
                        status: ACTIVE
                    }
                }
            },
            select: {
                id: true,
                cartId: true
            }
        });

        if (!item) {
            throw new ApiError(404, "Cart item not found");
        }

        await tx.cartItem.update({
            where: {
                id: item.id
            },
            data: {
                quantity
            }
        });

        await tx.cart.update({
            where: {
                id: item.cartId
            },
            data: {
                revision: {
                    increment: 1
                }
            }
        });
    });

    return getCart(userId);
};


// Remove one item from the active cart.
export const removeCartItem = async (userId, itemId) => {
    await prisma.$transaction(async (tx) => {
        const item = await tx.cartItem.findFirst({
            where: {
                id: itemId,
                cart: {
                    is: {
                        userId,
                        status: ACTIVE
                    }
                }
            },
            select: {
                id: true,
                cartId: true
            }
        });

        if (!item) {
            throw new ApiError(404, "Cart item not found");
        }

        await tx.cartItem.delete({
            where: {
                id: item.id
            }
        });

        await tx.cart.update({
            where: {
                id: item.cartId
            },
            data: {
                revision: {
                    increment: 1
                }
            }
        });
    });

    return getCart(userId);
};


// Remove every item while retaining the active cart.
export const clearCart = async (userId) => {
    await prisma.$transaction(async (tx) => {
        const cart = await tx.cart.findFirst({
            where: {
                userId,
                status: ACTIVE
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        if (!cart) {
            return;
        }

        await tx.cartItem.deleteMany({
            where: {
                cartId: cart.id
            }
        });

        await tx.cart.update({
            where: {
                id: cart.id
            },
            data: {
                revision: {
                    increment: 1
                }
            }
        });
    });

    return getCart(userId);
};
