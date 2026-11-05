
import cors from "cors";
import express from "express";
import pool from "./db/connection.js";

import profileRoutes from "./routes/profileRoutes.js";
import issueRoutes from "./routes/issueRoutes.js";

import {
    notFoundHandler,
    errorHandler
} from "./middleware/errorHandler.js";

const app = express();

// =========================================
// GLOBAL MIDDLEWARE
// =========================================

app.use(cors());

app.use(express.json({
    limit: "1mb"
}));

// =========================================
// API ROUTES
// =========================================

app.use("/api/v1/profile", profileRoutes);

app.use("/api/v1/issues", issueRoutes);

// =========================================
// HEALTH CHECK
// =========================================

app.get("/api/v1/health", async (req, res, next) => {
    try {
        await pool.query("SELECT 1");

        return res.status(200).json({
            status: "ok",
            database: "connected"
        });

    } catch (error) {
        const databaseError = new Error(
            "Database connection failed"
        );

        databaseError.status = 503;
        databaseError.code = "DATABASE_UNAVAILABLE";

        next(databaseError);
    }
});

// =========================================
// CENTRALIZED ERROR HANDLING
// =========================================

// Handle unknown routes
app.use(notFoundHandler);

// Handle all application errors
app.use(errorHandler);

// =========================================
// START SERVER
// =========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

export default app;
