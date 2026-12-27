import { env } from "./config/env.js";
import prisma from "./config/database.js";
import app from "./app.js";

let server;
let isShuttingDown = false;

async function startServer() {
    try {
        console.log("Starting Twiggy Commerce API...");

        // Connect to PostgreSQL
        await prisma.$connect();

        console.log("PostgreSQL connected successfully through Prisma!");

        // Start Express
        server = app.listen(env.PORT, () => {
            console.log(
                `Twiggy Commerce API running on port ${env.PORT}`
            );
            console.log(
                `Health endpoint: http://localhost:${env.PORT}/health`
            );
        });

        server.on("error", (error) => {
            console.error("HTTP server error:", error);
            process.exitCode = 1;
        });

    } catch (error) {
        console.error("Server startup failed:", error);

        await prisma.$disconnect().catch(console.error);

        process.exitCode = 1;
    }
}

async function shutdown(signal) {
    if (isShuttingDown) return;

    isShuttingDown = true;

    console.log(`\n${signal} received. Shutting down...`);

    try {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
            });
        }

        await prisma.$disconnect();

        console.log("HTTP server closed.");
        console.log("Prisma disconnected successfully.");
        console.log("Graceful shutdown completed.");

    } catch (error) {
        console.error("Shutdown error:", error);
        process.exitCode = 1;
    }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();