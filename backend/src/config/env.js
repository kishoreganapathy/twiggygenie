import dotenv from "dotenv";

dotenv.config();

const requiredVariables = [
    "DATABASE_URL",
    "JWT_SECRET"
];

for (const variable of requiredVariables) {
    if (!process.env[variable]) {
        throw new Error(
            `Missing required environment variable: ${variable}`
        );
    }
}

if (process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
}

const parseNonNegativeInteger = (value, variableName, defaultValue = 0) => {
    if (value === undefined || value === "") {
        return defaultValue;
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 0) {
        throw new Error(
            `${variableName} must be a non-negative whole number.`
        );
    }

    return parsed;
};

const parsePositiveInteger = (value, variableName, defaultValue) => {
    const parsed = value === undefined || value === ""
        ? defaultValue
        : Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 60) {
        throw new Error(
            `${variableName} must be a whole number between 1 and 60.`
        );
    }

    return parsed;
};

export const env = {
    PORT: Number(process.env.PORT || 5000),
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",
    NODE_ENV: process.env.NODE_ENV || "development",

    DELIVERY_FEE_INR: parseNonNegativeInteger(
        process.env.DELIVERY_FEE_INR,
        "DELIVERY_FEE_INR",
        0
    ),

    PLATFORM_FEE_INR: parseNonNegativeInteger(
        process.env.PLATFORM_FEE_INR,
        "PLATFORM_FEE_INR",
        0
    ),

    ORDER_CONFIRMATION_TTL_MINUTES: parsePositiveInteger(
        process.env.ORDER_CONFIRMATION_TTL_MINUTES,
        "ORDER_CONFIRMATION_TTL_MINUTES",
        10
    )
};
