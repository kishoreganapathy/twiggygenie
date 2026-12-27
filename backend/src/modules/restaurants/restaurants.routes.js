
import { Router } from "express";

import {
    listRestaurants,
    restaurantDetails
} from "./restaurants.controller.js";

import asyncHandler from "../../utils/asyncHandler.js";

const router = Router();

// GET /api/restaurants
router.get(
    "/",
    asyncHandler(listRestaurants)
);

// GET /api/restaurants/:id
router.get(
    "/:id",
    asyncHandler(restaurantDetails)
);

export default router;
