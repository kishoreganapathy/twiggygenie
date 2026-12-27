import { createEvaluationUser } from "./auth.service.js";

export const createEvalToken = async (req, res) => {
  const result = await createEvaluationUser(req.body);

  res.status(201).json(result);
};