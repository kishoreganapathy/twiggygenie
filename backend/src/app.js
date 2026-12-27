import express from "express";
import cors from "cors";
import evalRoutes from "./modules/auth/eval.routes.js";
import safetyRoutes from "./modules/safety/safety.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import ordersRoutes from "./modules/orders/orders.routes.js";
import restaurantsRoutes from "./modules/restaurants/restaurants.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import dishesRoutes from "./modules/dishes/dishes.routes.js";

import errorMiddleware from "./middlewares/error.middleware.js";
import ApiError from "./utils/ApiError.js";

const app = express();

app.use(
    cors({
        origin: process.env.CLIENT_URL || "*",
    })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Twiggy Commerce API is running",
        service: "twiggy-commerce-api",
        timestamp: new Date().toISOString(),
    });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/restaurants", restaurantsRoutes);
app.use("/api", dishesRoutes);
app.use("/api/safety", safetyRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/eval", evalRoutes);
// Unknown route handler
app.use((req, res, next) => {
    next(
        new ApiError(
            404,
            `Route not found: ${req.method} ${req.originalUrl}`
        )
    );
});

// Central error handler - keep this last
app.use(errorMiddleware);

export default app;
