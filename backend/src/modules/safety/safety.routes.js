import { Router } from "express";

import authenticate from "../../middlewares/auth.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";

import { checkSafety } from "./safety.controller.js";
import { safetyCheckSchema } from "./safety.validation.js";

const router = Router();

router.post(
  "/check",
  authenticate,
  validate(safetyCheckSchema),
  asyncHandler(checkSafety)
);

export default router;
