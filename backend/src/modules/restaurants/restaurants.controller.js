
import {
    getRestaurants,
    getRestaurantById
} from "./restaurants.service.js";

import {
    restaurantQuerySchema,
    restaurantIdSchema
} from "./restaurants.validation.js";

import ApiError from "../../utils/ApiError.js";

// GET /api/restaurants
export const listRestaurants = async (req, res) => {

    // Validate query parameters.
    const validation = restaurantQuerySchema.safeParse(
        req.query
    );

    if (!validation.success) {
        const errors = validation.error.issues.map(issue => ({
            field: issue.path.join("."),
            message: issue.message
        }));

        throw new ApiError(
            400,
            "Invalid restaurant query parameters",
            errors
        );
    }

    const result = await getRestaurants(validation.data);

    return res.status(200).json({
        success: true,
        message: "Restaurants retrieved successfully",
        data: result
    });
};

// GET /api/restaurants/:id
export const restaurantDetails = async (req, res) => {

    const validation = restaurantIdSchema.safeParse(
        req.params
    );

    if (!validation.success) {
        const errors = validation.error.issues.map(issue => ({
            field: issue.path.join("."),
            message: issue.message
        }));

        throw new ApiError(
            400,
            "Invalid restaurant ID",
            errors
        );
    }

    const restaurant = await getRestaurantById(
        validation.data.id
    );

    return res.status(200).json({
        success: true,
        message: "Restaurant retrieved successfully",
        data: restaurant
    });
};
