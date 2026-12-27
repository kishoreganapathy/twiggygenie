import { Router } from "express";

import { createEvalToken } from "./eval.controller.js";
import { evalTokenSchema } from "./eval.validation.js";

import validate from "../../middlewares/validate.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";

const router = Router();

router.post(
  "/token",
  validate(evalTokenSchema),
  asyncHandler(createEvalToken)
);

export default router;