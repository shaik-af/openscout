
import express from "express";

import * as issueController from "../controllers/issueController.js";

const router = express.Router();

router.get("/search", issueController.searchIssues);

router.post("/fit-score", issueController.calculateFitScore);

router.post("/rank", issueController.rankIssues);
export default router;
