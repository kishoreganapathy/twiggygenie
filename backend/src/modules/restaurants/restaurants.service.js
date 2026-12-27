
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

// Only approved fields can be used for sorting.
const ALLOWED_SORT_FIELDS = [
    "name",
    "rating",
    "priceBand",
    "createdAt"
];

export const getRestaurants = async (filters) => {
    const {
        city,
        cuisine,
        search,
        isOpen,
        minRating,
        priceBand,
        page,
        limit,
        sortBy,
        order
    } = filters;

    // Additional server-side sorting protection.
    if (!ALLOWED_SORT_FIELDS.includes(sortBy)) {
        throw new ApiError(400, "Invalid sorting field");
    }

    const skip = (page - 1) * limit;

    // Construct database filters.
    const where = {};

    if (city) {
        where.city = {
            equals: city,
            mode: "insensitive"
        };
    }

    if (cuisine) {
        where.cuisine = {
            contains: cuisine,
            mode: "insensitive"
        };
    }

    if (isOpen !== undefined) {
        where.isOpen = isOpen;
    }

    if (minRating !== undefined) {
        where.rating = {
            gte: minRating
        };
    }

    if (priceBand !== undefined) {
        where.priceBand = priceBand;
    }

    // Search restaurant names, cuisines and descriptions.
    if (search) {
        where.OR = [
            {
                name: {
                    contains: search,
                    mode: "insensitive"
                }
            },
            {
                cuisine: {
                    contains: search,
                    mode: "insensitive"
                }
            },
            {
                description: {
                    contains: search,
                    mode: "insensitive"
                }
            }
        ];
    }

    // Execute data retrieval and count together.
    const [restaurants, totalRestaurants] =
        await prisma.$transaction([
            prisma.restaurant.findMany({
                where,

                skip,

                take: limit,

                orderBy: {
                    [sortBy]: order
                },

                select: {
                    id: true,
                    name: true,
                    city: true,
                    cuisine: true,
                    description: true,
                    lat: true,
                    lng: true,
                    rating: true,
                    openHours: true,
                    isOpen: true,
                    priceBand: true,
                    createdAt: true
                }
            }),

            prisma.restaurant.count({
                where
            })
        ]);

    const totalPages = Math.ceil(totalRestaurants / limit);

    return {
        restaurants,

        pagination: {
            currentPage: page,
            pageSize: limit,
            totalRestaurants,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};

// Retrieve one restaurant using its database ID.
export const getRestaurantById = async (id) => {
    const restaurant = await prisma.restaurant.findUnique({
        where: {
            id
        },

        include: {
            dishes: {
                where: {
                    isAvailable: true
                },

                select: {
                    id: true,
                    name: true,
                    vegType: true,
                    jainFriendly: true,
                    spiceLevel: true,
                    price: true,
                    prepMinutes: true,
                    rating: true,
                    allergenMetadataKnown: true,
                    isAvailable: true
                },

                orderBy: {
                    rating: "desc"
                }
            }
        }
    });

    if (!restaurant) {
        throw new ApiError(404, "Restaurant not found");
    }

    return restaurant;
};
