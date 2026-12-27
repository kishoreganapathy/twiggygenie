import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const STATUS_SEQUENCE = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED"
];

const CANCELLABLE_STATUSES = ["PLACED", "ACCEPTED"];

const getOwnedOrder = async (tx, userId, orderId) => {
    const order = await tx.foodOrder.findFirst({
        where: { id: orderId, userId },
        select: { id: true, status: true }
    });

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    return order;
};

export const trackOrder = async (userId, orderId) => {
    const order = await prisma.foodOrder.findFirst({
        where: {
            id: orderId,
            userId
        },
        include: {
            items: {
                select: {
                    id: true,
                    dishId: true,
                    dishName: true,
                    unitPrice: true,
                    quantity: true,
                    subtotal: true,
                    dishSnapshot: true
                }
            },
            history: {
                orderBy: {
                    createdAt: "asc"
                },
                select: {
                    status: true,
                    note: true,
                    createdAt: true
                }
            }
        }
    });

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    return {
        orderId: order.id,
        status: order.status,
        totalAmount: order.totalAmount,
        currency: "INR",
        deliveryAddress: order.deliveryAddress,
        estimatedMinutes: order.estimatedMinutes,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        items: order.items,
        statusHistory: order.history
    };
};

export const cancelOrder = async (userId, orderId) => {
    return prisma.$transaction(async (tx) => {
        const order = await getOwnedOrder(tx, userId, orderId);

        if (!CANCELLABLE_STATUSES.includes(order.status)) {
            throw new ApiError(
                409,
                `Order cannot be cancelled after it reaches ${order.status}`,
                {
                    currentStatus: order.status,
                    cancellableStatuses: CANCELLABLE_STATUSES
                }
            );
        }

        const updated = await tx.foodOrder.updateMany({
            where: {
                id: orderId,
                userId,
                status: order.status
            },
            data: {
                status: "CANCELLED"
            }
        });

        if (updated.count !== 1) {
            throw new ApiError(
                409,
                "Order status changed concurrently. Refresh the order and try again."
            );
        }

        await tx.orderStatusHistory.create({
            data: {
                orderId,
                status: "CANCELLED",
                note: "Order cancelled by the customer"
            }
        });

        return {
            orderId,
            previousStatus: order.status,
            status: "CANCELLED",
            cancelled: true
        };
    }, {
        isolationLevel: "Serializable"
    });
};

export const advanceOrderStatus = async (userId, orderId) => {
    return prisma.$transaction(async (tx) => {
        const order = await getOwnedOrder(tx, userId, orderId);

        if (order.status === "CANCELLED") {
            throw new ApiError(409, "A cancelled order cannot be advanced");
        }

        if (order.status === "DELIVERED") {
            throw new ApiError(409, "Order has already been delivered");
        }

        const currentIndex = STATUS_SEQUENCE.indexOf(order.status);

        if (currentIndex === -1 || currentIndex >= STATUS_SEQUENCE.length - 1) {
            throw new ApiError(409, "Order cannot advance from its current status");
        }

        const nextStatus = STATUS_SEQUENCE[currentIndex + 1];

        const updated = await tx.foodOrder.updateMany({
            where: {
                id: orderId,
                userId,
                status: order.status
            },
            data: {
                status: nextStatus
            }
        });

        if (updated.count !== 1) {
            throw new ApiError(
                409,
                "Order status changed concurrently. Refresh and try again."
            );
        }

        await tx.orderStatusHistory.create({
            data: {
                orderId,
                status: nextStatus,
                note: `Order status advanced to ${nextStatus} by the development simulator`
            }
        });

        return {
            orderId,
            previousStatus: order.status,
            status: nextStatus,
            simulator: true
        };
    }, {
        isolationLevel: "Serializable"
    });
};
