
import { randomUUID } from "node:crypto";

// Handle requests to routes that do not exist
function notFoundHandler(req, res, next) {
    const error = new Error(
        `Route not found: ${req.method} ${req.originalUrl}`
    );

    error.status = 404;
    error.code = "ROUTE_NOT_FOUND";

    next(error);
}

// Centralized error-handling middleware
function errorHandler(error, req, res, next) {

    // Do not attempt to send another response
    if (res.headersSent) {
        return next(error);
    }

    const errorId = randomUUID();

    // Log complete error internally
    console.error("OpenScout API Error:", {
        errorId,
        method: req.method,
        path: req.path,
        code: error.code || "UNKNOWN_ERROR",
        status: error.status || 500
    });

    let status = Number.isInteger(error.status)
        ? error.status
        : 500;

    let code = error.code || "INTERNAL_SERVER_ERROR";

    let message = "An unexpected server error occurred.";

    let details;

    // Malformed JSON request
    // This must come before generic HTTP 400 handling
    if (error.type === "entity.parse.failed") {
        status = 400;
        code = "INVALID_JSON";
        message = "The request body contains invalid JSON.";
    }

    // GitHub rate-limit errors
    else if (error.isRateLimit) {
        status = error.status === 403 ? 403 : 429;
        code = "GITHUB_RATE_LIMITED";
        message = "GitHub API rate limit exceeded. Please retry later.";

        details = {
            retryAfterSeconds: error.retryAfterSeconds,
            retryAt: error.retryAt
        };

        if (error.retryAfterSeconds) {
            res.set(
                "Retry-After",
                String(error.retryAfterSeconds)
            );
        }
    }

    // GitHub connection failure
    else if (error.code === "GITHUB_UNAVAILABLE") {
        status = 503;
        code = "GITHUB_UNAVAILABLE";
        message = "GitHub is currently unavailable. Please try again later.";
    }

    // GitHub timeout
    else if (error.code === "GITHUB_TIMEOUT") {
        status = 504;
        code = "GITHUB_TIMEOUT";
        message = "The GitHub request timed out. Please try again.";
    }

    // Malformed GitHub response or upstream API error
    else if (
        error.code === "GITHUB_INVALID_RESPONSE" ||
        error.code === "GITHUB_API_ERROR"
    ) {
        status = 502;
        code = error.code;
        message = "GitHub returned an invalid or unsuccessful response.";
    }

    // Database failure
    else if (error.code === "DATABASE_UNAVAILABLE") {
        status = 503;
        code = "DATABASE_UNAVAILABLE";
        message = "The database is temporarily unavailable.";
    }

    // Request validation errors
    else if (status === 400) {
        code = error.code || "BAD_REQUEST";
        message = error.message || "Invalid request.";
    }

    // Unknown routes
    else if (status === 404) {
        code = error.code || "ROUTE_NOT_FOUND";
        message = error.message || "The requested resource was not found.";
    }

    // Request body too large
    else if (status === 413) {
        code = "PAYLOAD_TOO_LARGE";
        message = "The request body is too large.";
    }

    // Unexpected internal errors
    else if (status >= 500) {
        status = 500;
        code = "INTERNAL_SERVER_ERROR";
        message = "An unexpected server error occurred.";
    }

    // Other client errors
    else if (status >= 400) {
        message = error.message || "The request could not be completed.";
    }

    return res.status(status).json({
        success: false,
        error: {
            id: errorId,
            code,
            message,
            ...(details ? { details } : {})
        }
    });
}

export {
    notFoundHandler,
    errorHandler
};
