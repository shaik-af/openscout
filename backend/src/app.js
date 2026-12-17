
import cors from "cors";
import express from "express";
import pool from "./db/connection.js";

import recommendationRoutes from "./routes/recommendationRoutes.js";
import filteredSearchRoutes from "./routes/filteredSearchRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import issueRoutes from "./routes/issueRoutes.js";

import contributionRoutes from "./routes/contributionRoutes.js";
import intelliAnalysisRoutes from "./routes/intelliAnalysisRoutes.js";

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

// Intelli Analysis API
app.use("/api/v1/issues", intelliAnalysisRoutes);


app.use("/api/v1/issues", issueRoutes);
app.use("/api/v1/contributions", contributionRoutes);

// Existing issue API
app.use("/api/v1/issues", issueRoutes);

app.use("/api/v1/recommendations", recommendationRoutes);

app.use("/api/v1/explore", filteredSearchRoutes);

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

    } catch {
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

app.use(notFoundHandler);

app.use(errorHandler);

export default app;
