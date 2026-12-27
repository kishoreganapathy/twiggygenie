
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const ALLOWED_SORT_FIELDS = [
    "name",
    "price",
    "rating",
    "spiceLevel",
    "prepMinutes"
];

// Get all dishes belonging to a restaurant.
export const getRestaurantDishes = async (
    restaurantId,
    filters
) => {

    const {
        vegType,
        minPrice,
        maxPrice,
        spiceLevel,
        jainFriendly,
        isAvailable,
        search,
        page,
        limit,
        sortBy,
        order
    } = filters;

    // Validate sorting fields on the server.
    if (!ALLOWED_SORT_FIELDS.includes(sortBy)) {
        throw new ApiError(400, "Invalid sorting field");
    }

    // Verify that the restaurant exists.
    const restaurant = await prisma.restaurant.findUnique({
        where: {
            id: restaurantId
        },
        select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true
        }
    });

    if (!restaurant) {
        throw new ApiError(404, "Restaurant not found");
    }

    const skip = (page - 1) * limit;

    // Build dynamic dish filters.
    const where = {
        restaurantId
    };

    if (vegType !== undefined) {
        where.vegType = {
            equals: vegType,
            mode: "insensitive"
        };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
        where.price = {};

        if (minPrice !== undefined) {
            where.price.gte = minPrice;
        }

        if (maxPrice !== undefined) {
            where.price.lte = maxPrice;
        }
    }

    if (spiceLevel !== undefined) {
        where.spiceLevel = spiceLevel;
    }

    if (jainFriendly !== undefined) {
        where.jainFriendly = jainFriendly;
    }

    if (isAvailable !== undefined) {
        where.isAvailable = isAvailable;
    }

    if (search) {
        where.name = {
            contains: search,
            mode: "insensitive"
        };
    }

    // Fetch dishes and matching count.
    const [dishes, totalDishes] = await prisma.$transaction([

        prisma.dish.findMany({
            where,

            skip,

            take: limit,

            orderBy: {
                [sortBy]: order
            },

            select: {
                id: true,
                restaurantId: true,
                name: true,
                vegType: true,
                jainFriendly: true,
                spiceLevel: true,
                price: true,
                prepMinutes: true,
                rating: true,
                allergenMetadataKnown: true,
                isAvailable: true
            }
        }),

        prisma.dish.count({
            where
        })

    ]);

    const totalPages = Math.ceil(totalDishes / limit);

    return {
        restaurant,

        dishes,

        pagination: {
            currentPage: page,
            pageSize: limit,
            totalDishes,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};


// Get individual dish details.
export const getDishById = async (id) => {

    const dish = await prisma.dish.findUnique({
        where: {
            id
        },

        include: {
            restaurant: {
                select: {
                    id: true,
                    name: true,
                    city: true,
                    cuisine: true,
                    isOpen: true,
                    openHours: true
                }
            }
        }
    });

    if (!dish) {
        throw new ApiError(404, "Dish not found");
    }

    return dish;
};
