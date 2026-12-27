import { checkDishSafety } from "./safety.service.js";

export const checkSafety = async (req, res) => {
  const result = await checkDishSafety(
    req.user.id,
    req.body.dishIds
  );

  return res.status(200).json({
    success: true,
    message: "Food safety assessment completed successfully",
    data: result,
  });
};
