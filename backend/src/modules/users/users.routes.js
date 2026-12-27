
import { Router } from "express";

import authenticate from "../../middlewares/auth.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";

import {
  getMe,
  updateMe,
  addAllergens,
} from "./users.controller.js";

import {
  updateProfileSchema,
  addAllergensSchema,
} from "./users.validation.js";

const router = Router();

router.get(
  "/me",
  authenticate,
  asyncHandler(getMe)
);

router.patch(
  "/me",
  authenticate,
  validate(updateProfileSchema),
  asyncHandler(updateMe)
);

router.post(
  "/me/allergens",
  authenticate,
  validate(addAllergensSchema),
  asyncHandler(addAllergens)
);

export default router;
