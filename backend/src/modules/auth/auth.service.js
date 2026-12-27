import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "crypto";
import prisma from "../../config/database.js";
import { env } from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";

const SALT_ROUNDS = 12;

const createAccessToken = (userId) => {
  return jwt.sign(
    {
      sub: userId,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
      issuer: "twiggy-genie",
      audience: "twiggy-genie-api",
    }
  );
};

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  createdAt: user.createdAt,
  profile: user.profile
    ? {
        name: user.profile.name,
        phone: user.profile.phone,
        address: user.profile.address,
        city: user.profile.city,
        diet: user.profile.diet,
        defaultBudget: user.profile.defaultBudget,
      }
    : null,
});

export const registerUser = async (data) => {
  const email = data.email.toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(
    data.password,
    SALT_ROUNDS
  );

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,

      profile: {
        create: {
          name: data.name,
          phone: data.phone,
          address: data.address,
          city: data.city,
          diet: data.diet,
          defaultBudget: data.defaultBudget,
        },
      },
    },

    select: {
      id: true,
      email: true,
      createdAt: true,
      profile: {
        select: {
          name: true,
          phone: true,
          address: true,
          city: true,
          diet: true,
          defaultBudget: true,
        },
      },
    },
  });

  const token = createAccessToken(user.id);

  return {
    user,
    token,
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },

    include: {
      profile: true,
    },
  });

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  const token = createAccessToken(user.id);

  return {
    user: publicUser(user),
    token,
  };
};
export const createEvaluationUser = async ({
  diet,
  allergens,
  city,
  budget,
}) => {
  const normalizedAllergens = [
    ...new Set(allergens.map((name) => name.trim().toLowerCase())),
  ];

  const allergenRecords = normalizedAllergens.length
    ? await prisma.allergen.findMany({
        where: {
          name: {
            in: normalizedAllergens,
            mode: "insensitive",
          },
        },
        select: {
          id: true,
          name: true,
        },
      })
    : [];

  const foundNames = new Set(
    allergenRecords.map((item) => item.name.toLowerCase())
  );

  const unknownAllergens = normalizedAllergens.filter(
    (name) => !foundNames.has(name)
  );

  if (unknownAllergens.length > 0) {
    throw new ApiError(
      400,
      `Unknown allergens: ${unknownAllergens.join(", ")}`
    );
  }

  const email = `eval-${randomUUID()}@twiggy-genie.local`;

  const passwordHash = await bcrypt.hash(
    randomBytes(32).toString("hex"),
    SALT_ROUNDS
  );

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      profile: {
        create: {
          city,
          diet,
          defaultBudget: budget,

          // Synthetic address for evaluation accounts only.
          // No real delivery is initiated by this placeholder.
          address: `Evaluation address, ${city}`,

          allergens: {
            create: allergenRecords.map((allergen) => ({
              allergen: {
                connect: {
                  id: allergen.id,
                },
              },
            })),
          },
        },
      },
    },
    select: {
      id: true,
    },
  });

  return {
    token: createAccessToken(user.id),
  };
};