
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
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

const isProduction = process.env.NODE_ENV === "production";

if (isProduction) {
    app.set("trust proxy", 1);
}

// =========================================
// GLOBAL MIDDLEWARE
// =========================================

const allowedOrigins = (
    process.env.CORS_ALLOWED_ORIGINS ||
    process.env.CLIENT_ORIGIN ||
    (isProduction ? "" : "http://localhost:5173,http://127.0.0.1:5173")
).split(",").map(origin => origin.trim()).filter(Boolean);

app.use(helmet());

app.use(cors({
    origin(origin, callback) {
        callback(null, !origin || allowedOrigins.includes(origin));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many requests. Please try again later."
        }
    }
});

app.use("/api/v1", apiLimiter);

app.use(express.json({
    limit: "1mb"
}));

// =========================================
// API ROUTES
// =========================================

app.use("/api/v1/profile", profileRoutes);

// Intelli Analysis API
const analysisLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many analysis requests. Please try again later."
        }
    }
});

app.post(
    "/api/v1/issues/:owner/:repo/:number/analysis",
    analysisLimiter
);

app.use("/api/v1/issues", intelliAnalysisRoutes);


app.use("/api/v1/issues", issueRoutes);
app.use("/api/v1/contributions", contributionRoutes);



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
