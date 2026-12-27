
import { Router } from "express";

import {
    listRestaurantDishes,
    dishDetails
} from "./dishes.controller.js";

import asyncHandler from "../../utils/asyncHandler.js";

const router = Router();

// Get restaurant menu.
router.get(
    "/restaurants/:restaurantId/dishes",
    asyncHandler(listRestaurantDishes)
);

// Get individual dish.
router.get(
    "/dishes/:id",
    asyncHandler(dishDetails)
);

export default router;
