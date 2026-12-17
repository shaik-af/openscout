
import express from "express";

import {
  createContributionController
} from "../controllers/contributionController.js";

import contributionErrorHandler
  from "../middleware/contributionErrorHandler.js";

function createContributionRouter(service) {
  const router = express.Router();

  const controller =
    createContributionController(service);

  router.use(express.json());

  router.get("/", controller.getContributions);

  router.post("/", controller.createContribution);

  router.patch("/:id", controller.updateContribution);

  router.delete("/:id", controller.deleteContribution);

  router.use(contributionErrorHandler);

  return router;
}

export { createContributionRouter };

export default createContributionRouter();
