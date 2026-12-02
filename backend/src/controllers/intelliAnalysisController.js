
import {
    analyzeIntelliIssue
} from "../services/intelliAnalysisService.js";

import {
    validateAnalysisLocation
} from "../services/analysisEvidenceService.js";

// ======================================================
// CONSTANTS
// ======================================================

const MAX_USER_ID_LENGTH = 128;

const ALLOWED_BODY_FIELDS = new Set([
    "userId"
]);

// ======================================================
// ERROR CREATION
// ======================================================

function createRequestError(
    message,
    code,
    status = 400
) {
    const error = new Error(message);

    error.code = code;
    error.status = status;
    error.statusCode = status;

    return error;
}

// ======================================================
// USER ID VALIDATION
// ======================================================

function validateAnalysisUserId(userId) {
    if (typeof userId !== "string") {
        throw createRequestError(
            "A valid userId is required",
            "INVALID_USER_ID"
        );
    }

    const normalizedUserId = userId.trim();

    if (!normalizedUserId) {
        throw createRequestError(
            "A valid userId is required",
            "INVALID_USER_ID"
        );
    }

    if (
        normalizedUserId.length >
        MAX_USER_ID_LENGTH
    ) {
        throw createRequestError(
            `userId must not exceed ${MAX_USER_ID_LENGTH} characters`,
            "INVALID_USER_ID"
        );
    }

    if (
        /[\u0000-\u001F\u007F]/.test(
            normalizedUserId
        )
    ) {
        throw createRequestError(
            "userId contains invalid characters",
            "INVALID_USER_ID"
        );
    }

    return normalizedUserId;
}

// ======================================================
// REQUEST BODY VALIDATION
// ======================================================

function validateAnalysisBody(body) {
    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw createRequestError(
            "A valid JSON request body is required",
            "INVALID_ANALYSIS_BODY"
        );
    }

    const unsupportedFields = Object.keys(body)
        .filter(
            field =>
                !ALLOWED_BODY_FIELDS.has(field)
        );

    if (unsupportedFields.length > 0) {
        throw createRequestError(
            "The request body must contain only userId",
            "INVALID_ANALYSIS_BODY"
        );
    }

    return {
        userId: validateAnalysisUserId(
            body.userId
        )
    };
}

// ======================================================
// ISSUE NUMBER VALIDATION
// ======================================================

function validateIssueNumber(value) {
    if (
        typeof value !== "string" ||
        !/^[1-9]\d*$/.test(value)
    ) {
        throw createRequestError(
            "Issue number must be a positive whole number",
            "INVALID_ISSUE_NUMBER"
        );
    }

    const issueNumber = Number(value);

    if (
        !Number.isSafeInteger(issueNumber) ||
        issueNumber <= 0
    ) {
        throw createRequestError(
            "Issue number is outside the supported range",
            "INVALID_ISSUE_NUMBER"
        );
    }

    return issueNumber;
}

// ======================================================
// REPOSITORY COORDINATE VALIDATION
// ======================================================

function validateRepositoryCoordinates(
    owner,
    repo,
    issueNumber
) {
    if (
        typeof owner !== "string" ||
        !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(
            owner
        ) ||
        owner.includes("--")
    ) {
        throw createRequestError(
            "Invalid GitHub repository owner",
            "INVALID_REPOSITORY_OWNER"
        );
    }

    if (
        typeof repo !== "string" ||
        !/^[A-Za-z0-9._-]{1,100}$/.test(repo) ||
        repo === "." ||
        repo === ".."
    ) {
        throw createRequestError(
            "Invalid GitHub repository name",
            "INVALID_REPOSITORY_NAME"
        );
    }

    // Reuse the existing evidence-service validation.

    validateAnalysisLocation(
        owner,
        repo,
        issueNumber
    );

    return {
        owner,
        repo,
        issueNumber
    };
}

// ======================================================
// COMPLETE REQUEST VALIDATION
// ======================================================

function validateAnalysisRequest(req) {
    const { userId } =
        validateAnalysisBody(req.body);

    const issueNumber =
        validateIssueNumber(req.params?.number);

    const coordinates =
        validateRepositoryCoordinates(
            req.params?.owner,
            req.params?.repo,
            issueNumber
        );

    return {
        userId,
        ...coordinates
    };
}

// ======================================================
// CONTROLLER FACTORY
// ======================================================

function createIntelliAnalysisController(
    options = {}
) {
    const analyze =
        options.analyze ?? analyzeIntelliIssue;

    if (typeof analyze !== "function") {
        throw new TypeError(
            "Intelli Analysis service must be a function"
        );
    }

    return async function handleIntelliAnalysis(
        req,
        res,
        next
    ) {
        try {
            const {
                userId,
                owner,
                repo,
                issueNumber
            } = validateAnalysisRequest(req);

            // The service retrieves the saved profile
            // and GitHub evidence on the backend.

            const report = await analyze(
                userId,
                owner,
                repo,
                issueNumber
            );

            if (
                !report ||
                typeof report !== "object" ||
                Array.isArray(report) ||
                !report.recommendation ||
                !report.suggestedApproach
            ) {
                throw createRequestError(
                    "Intelli Analysis returned an invalid report",
                    "INVALID_ANALYSIS_REPORT",
                    500
                );
            }

            // Personalized reports must not be
            // cached by shared HTTP caches.

            res.set(
                "Cache-Control",
                "private, no-store"
            );

            return res.status(200).json(report);

        } catch (error) {
            // Preserve existing centralized error handling.

            return next(error);
        }
    };
}

// ======================================================
// PRODUCTION CONTROLLER
// ======================================================

const analyzeIssue =
    createIntelliAnalysisController();

// ======================================================
// EXPORTS
// ======================================================

export {
    MAX_USER_ID_LENGTH,
    validateAnalysisUserId,
    validateAnalysisBody,
    validateIssueNumber,
    validateRepositoryCoordinates,
    validateAnalysisRequest,
    createIntelliAnalysisController,
    analyzeIssue
};
