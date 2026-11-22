
import express from "express";

import * as issueController from "../controllers/issueController.js";

const router = express.Router();

// Search GitHub issues
router.get("/search", issueController.searchIssues);

// Calculate contribution fit
router.post("/fit-score", issueController.calculateFitScore);

// Rank issues
router.post("/rank", issueController.rankIssues);

// Fetch a specific GitHub issue and its details
router.get(
    "/:owner/:repo/:issueNumber",
    issueController.getIssueDetails
);

export default router;
