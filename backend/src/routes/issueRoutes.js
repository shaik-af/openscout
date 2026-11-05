
import express from "express";

import * as issueController from "../controllers/issueController.js";

const router = express.Router();

// GET /api/v1/issues/search?q=CSS
router.get("/search", issueController.searchIssues);

export default router;
