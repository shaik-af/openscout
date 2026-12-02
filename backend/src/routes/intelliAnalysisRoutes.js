
import express from "express";

import {
    analyzeIssue,
    createIntelliAnalysisController
} from "../controllers/intelliAnalysisController.js";

// ======================================================
// ROUTER FACTORY
// ======================================================

function createIntelliAnalysisRouter(
    options = {}
) {
    const router = express.Router();

    const controller = options.analyze
        ? createIntelliAnalysisController({
            analyze: options.analyze
        })
        : analyzeIssue;

    // ==================================================
    // POST /api/v1/issues/:owner/:repo/:number/analysis
    // ==================================================

    router.post(
        "/:owner/:repo/:number/analysis",
        controller
    );

    return router;
}

// ======================================================
// PRODUCTION ROUTER
// ======================================================

const intelliAnalysisRoutes =
    createIntelliAnalysisRouter();

// ======================================================
// EXPORTS
// ======================================================

export {
    createIntelliAnalysisRouter
};

export default intelliAnalysisRoutes;
