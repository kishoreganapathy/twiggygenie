import jwt from "jsonwebtoken";

import prisma from "../config/database.js";
import { env } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

const authenticate = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw new ApiError(401, "Authentication token is required");
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      throw new ApiError(401, "Authentication token is required");
    }

    let decoded;

    try {
      decoded = jwt.verify(token, env.JWT_SECRET, {
        issuer: "twiggy-genie",
        audience: "twiggy-genie-api",
      });
    } catch {
      throw new ApiError(401, "Invalid or expired authentication token");
    }

    if (typeof decoded === "string" || !decoded.sub) {
      throw new ApiError(401, "Invalid authentication token");
    }

    const user = await prisma.user.findUnique({
      where: {
        id: decoded.sub,
      },
      select: {
        id: true,
        email: true,
      },
    });

    if (!user) {
      throw new ApiError(401, "User account no longer exists");
    }

    req.user = user;

    next();
  } catch (error) {
    next(error);
  }
};

export default authenticate;