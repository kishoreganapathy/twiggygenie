
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

export const getUserProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      createdAt: true,
      profile: {
        include: {
          allergens: {
            include: {
              allergen: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const profile = user.profile;

  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    profile: profile
      ? {
          id: profile.id,
          name: profile.name,
          phone: profile.phone,
          address: profile.address,
          city: profile.city,
          diet: profile.diet,
          defaultBudget: profile.defaultBudget,
          allergens: profile.allergens.map(
            (item) => item.allergen.name
          ),
        }
      : null,
  };
};

export const updateUserProfile = async (userId, data) => {
  const {
    allergens,
    ...profileData
  } = data;

  await prisma.$transaction(async (tx) => {
    const profile = await tx.userProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new ApiError(404, "User profile not found");
    }

    // Validate allergen names before updating preferences.
    let matchedAllergens = [];

    if (allergens !== undefined) {
      matchedAllergens = await tx.allergen.findMany({
        where: {
          name: {
            in: allergens,
          },
        },
        select: {
          id: true,
          name: true,
        },
      });

      if (matchedAllergens.length !== allergens.length) {
        const matchedNames = new Set(
          matchedAllergens.map((item) => item.name)
        );

        const invalidNames = allergens.filter(
          (name) => !matchedNames.has(name)
        );

        throw new ApiError(
          400,
          `Invalid allergens: ${invalidNames.join(", ")}`
        );
      }
    }

    if (Object.keys(profileData).length > 0) {
      await tx.userProfile.update({
        where: { userId },
        data: profileData,
      });
    }

    if (allergens !== undefined) {
      await tx.userAllergen.deleteMany({
        where: {
          userProfileId: profile.id,
        },
      });

      if (matchedAllergens.length > 0) {
        await tx.userAllergen.createMany({
          data: matchedAllergens.map((allergen) => ({
            userProfileId: profile.id,
            allergenId: allergen.id,
          })),
        });
      }
    }
  });

  return getUserProfile(userId);
};

export const addUserAllergens = async (userId, allergenNames) => {
  await prisma.$transaction(async (tx) => {
    const profile = await tx.userProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new ApiError(404, "User profile not found");
    }

    const matchedAllergens = await tx.allergen.findMany({
      where: {
        name: {
          in: allergenNames,
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (matchedAllergens.length !== allergenNames.length) {
      const matchedNames = new Set(
        matchedAllergens.map((item) => item.name)
      );

      const invalidNames = allergenNames.filter(
        (name) => !matchedNames.has(name)
      );

      throw new ApiError(
        400,
        `Invalid allergens: ${invalidNames.join(", ")}`
      );
    }

    const existing = await tx.userAllergen.findMany({
      where: { userProfileId: profile.id },
      select: { allergenId: true },
    });

    const existingIds = new Set(
      existing.map((item) => item.allergenId)
    );

    const newAllergens = matchedAllergens.filter(
      (item) => !existingIds.has(item.id)
    );

    if (newAllergens.length > 0) {
      await tx.userAllergen.createMany({
        data: newAllergens.map((item) => ({
          userProfileId: profile.id,
          allergenId: item.id,
        })),
        skipDuplicates: true,
      });
    }
  });

  return getUserProfile(userId);
};

