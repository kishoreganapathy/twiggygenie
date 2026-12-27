
import {
    getRestaurantDishes,
    getDishById
} from "./dishes.service.js";

import {
    dishQuerySchema,
    restaurantIdSchema,
    dishIdSchema
} from "./dishes.validation.js";

import ApiError from "../../utils/ApiError.js";

// GET /api/restaurants/:restaurantId/dishes
export const listRestaurantDishes = async (req, res) => {

    // Validate restaurant ID.
    const restaurantValidation = restaurantIdSchema.safeParse(
        req.params
    );

    if (!restaurantValidation.success) {
        throw new ApiError(
            400,
            "Invalid restaurant ID"
        );
    }

    // Validate query parameters.
    const queryValidation = dishQuerySchema.safeParse(
        req.query
    );

    if (!queryValidation.success) {

        const errors = queryValidation.error.issues.map(issue => ({
            field: issue.path.join("."),
            message: issue.message
        }));

        throw new ApiError(
            400,
            "Invalid dish query parameters",
            errors
        );
    }

    const result = await getRestaurantDishes(
        restaurantValidation.data.restaurantId,
        queryValidation.data
    );

    return res.status(200).json({
        success: true,
        message: "Restaurant menu retrieved successfully",
        data: result
    });
};


// GET /api/dishes/:id
export const dishDetails = async (req, res) => {

    // Validate dish ID.
    const validation = dishIdSchema.safeParse(
        req.params
    );

    if (!validation.success) {
        throw new ApiError(
            400,
            "Invalid dish ID"
        );
    }

    const dish = await getDishById(
        validation.data.id
    );

    return res.status(200).json({
        success: true,
        message: "Dish retrieved successfully",
        data: dish
    });
};
