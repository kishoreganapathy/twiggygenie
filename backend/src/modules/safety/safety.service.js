import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const getDietaryAssessment = (diet, dish) => {
  const vegType = String(dish.vegType || "").toLowerCase();

  switch (diet) {
    case "veg":
      return {
        compatible: vegType === "veg",
        reason:
          vegType === "veg"
            ? "Dish matches the vegetarian preference"
            : "Vegetarian preference allows only vegetarian dishes",
      };

    case "eggetarian":
      return {
        compatible: ["veg", "egg"].includes(vegType),
        reason:
          ["veg", "egg"].includes(vegType)
            ? "Dish matches the eggetarian preference"
            : "Eggetarian preference does not allow non-vegetarian dishes",
      };

    case "nonveg":
      return {
        compatible: ["veg", "egg", "nonveg"].includes(vegType),
        reason:
          ["veg", "egg", "nonveg"].includes(vegType)
            ? "Dish matches the non-vegetarian preference"
            : "Dish has an unrecognized dietary category",
      };

    case "jain":
      return {
        compatible: vegType === "veg" && dish.jainFriendly === true,
        reason:
          vegType === "veg" && dish.jainFriendly === true
            ? "Dish is marked vegetarian and Jain-friendly"
            : "Jain preference requires a vegetarian dish marked Jain-friendly",
      };

    default:
      return {
        compatible: false,
        reason: "User dietary preference is not recognized",
      };
  }
};

const getAllergenAssessment = (dish, userAllergens) => {
  const dishAllergens = dish.allergens.map(
    (item) => item.allergen.name
  );

  const normalizedUserAllergens = new Set(
    userAllergens.map((name) => name.toLowerCase())
  );

  const matchedAllergens = dishAllergens.filter((name) =>
    normalizedUserAllergens.has(name.toLowerCase())
  );

  // A known allergen match is a conflict even if other
  // allergen metadata for this dish is incomplete.
  if (matchedAllergens.length > 0) {
    return {
      status: "CONFLICT",
      matchedAllergens,
      dishAllergens,
      metadataKnown: dish.allergenMetadataKnown,
      warning: "Dish contains one or more allergens in your saved profile",
    };
  }

  // Missing metadata must never be treated as allergen-free.
  if (!dish.allergenMetadataKnown) {
    return {
      status: "UNKNOWN",
      matchedAllergens: [],
      dishAllergens,
      metadataKnown: false,
      warning: "Allergen metadata is incomplete. This dish cannot be verified as allergen-safe",
    };
  }

  return {
    status: "NO_MATCH",
    matchedAllergens: [],
    dishAllergens,
    metadataKnown: true,
    warning: null,
  };
};

export const checkDishSafety = async (userId, dishIds) => {
  // 1. Retrieve the user's saved dietary and allergen preferences.
  const profile = await prisma.userProfile.findUnique({
    where: {
      userId,
    },
    select: {
      diet: true,
      allergens: {
        select: {
          allergen: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!profile) {
    throw new ApiError(
      404,
      "User profile not found. Please complete your profile before checking food safety."
    );
  }

  const userAllergens = profile.allergens.map(
    (item) => item.allergen.name
  );

  // 2. Retrieve all requested dishes and their allergen information.
  const dishes = await prisma.dish.findMany({
    where: {
      id: {
        in: dishIds,
      },
    },
    select: {
      id: true,
      name: true,
      vegType: true,
      jainFriendly: true,
      allergenMetadataKnown: true,
      allergens: {
        select: {
          allergen: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  // 3. Reject the request if any requested dish does not exist.
  const foundDishIds = new Set(dishes.map((dish) => dish.id));

  const missingDishIds = dishIds.filter(
    (id) => !foundDishIds.has(id)
  );

  if (missingDishIds.length > 0) {
    throw new ApiError(
      404,
      "One or more dishes were not found",
      missingDishIds.map((id) => ({
        dishId: id,
        message: "Dish does not exist",
      }))
    );
  }

  // 4. Assess every dish independently.
  const results = dishIds.map((dishId) => {
    const dish = dishes.find((item) => item.id === dishId);

    const dietary = getDietaryAssessment(
      profile.diet,
      dish
    );

    const allergen = getAllergenAssessment(
      dish,
      userAllergens
    );

    const isVerifiedSafe =
      dietary.compatible &&
      allergen.status === "NO_MATCH";

    let decision;

    if (!dietary.compatible) {
      decision = "NOT_COMPATIBLE";
    } else if (allergen.status === "CONFLICT") {
      decision = "NOT_SAFE";
    } else if (allergen.status === "UNKNOWN") {
      decision = "REVIEW_REQUIRED";
    } else {
      decision = "COMPATIBLE";
    }

    const warnings = [];

    if (!dietary.compatible) {
      warnings.push(dietary.reason);
    }

    if (allergen.warning) {
      warnings.push(allergen.warning);
    }

    return {
      dishId: dish.id,
      dishName: dish.name,

      dietary: {
        preference: profile.diet,
        compatible: dietary.compatible,
        reason: dietary.reason,
      },

      allergen: {
        status: allergen.status,
        metadataKnown: allergen.metadataKnown,
        userAllergens: userAllergens,
        dishAllergens: allergen.dishAllergens,
        matchedAllergens: allergen.matchedAllergens,
        warning: allergen.warning,
      },

      decision,
      isVerifiedSafe,
      warnings,
    };
  });

  // 5. Return the assessment and the user's saved preferences.
  return {
    preferences: {
      diet: profile.diet,
      allergens: userAllergens,
    },
    summary: {
      total: results.length,
      compatible: results.filter(
        (item) => item.decision === "COMPATIBLE"
      ).length,
      notCompatible: results.filter(
        (item) => item.decision === "NOT_COMPATIBLE"
      ).length,
      notSafe: results.filter(
        (item) => item.decision === "NOT_SAFE"
      ).length,
      reviewRequired: results.filter(
        (item) => item.decision === "REVIEW_REQUIRED"
      ).length,
    },
    results,
  };
};
