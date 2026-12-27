
import {
  getUserProfile,
  updateUserProfile,
  addUserAllergens,
} from "./users.service.js";

export const getMe = async (req, res) => {
  const user = await getUserProfile(req.user.id);

  res.status(200).json({
    success: true,
    message: "User profile fetched successfully",
    data: user,
  });
};

export const updateMe = async (req, res) => {
  const user = await updateUserProfile(req.user.id, req.body);

  res.status(200).json({
    success: true,
    message: "User profile updated successfully",
    data: user,
  });
};
export const addAllergens = async (req, res) => {
  const user = await addUserAllergens(
    req.user.id,
    req.body.allergens
  );

  res.status(200).json({
    success: true,
    message: "Allergen preferences added successfully",
    data: user,
  });
};
