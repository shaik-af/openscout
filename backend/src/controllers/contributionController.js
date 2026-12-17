
import * as contributionService from "../services/contributionService.js";

function createContributionController(
  service = contributionService
) {
  async function getContributions(req, res, next) {
    try {
      const { userId } = req.query;

      const contributions =
        await service.getContributions(userId);

      const counts =
        await service.getContributionCounts(userId);

      return res.status(200).json({
        success: true,
        contributions,
        counts
      });
    } catch (error) {
      next(error);
    }
  }

  async function createContribution(req, res, next) {
    try {
      const contribution =
        await service.createContribution(req.body);

      return res.status(201).json({
        success: true,
        contribution
      });
    } catch (error) {
      next(error);
    }
  }

  async function updateContribution(req, res, next) {
    try {
      const { userId } = req.query;
      const { id } = req.params;

      const contribution =
        await service.updateContribution(
          userId,
          id,
          req.body
        );

      return res.status(200).json({
        success: true,
        contribution
      });
    } catch (error) {
      next(error);
    }
  }

  async function deleteContribution(req, res, next) {
    try {
      const { userId } = req.query;
      const { id } = req.params;

      const result =
        await service.deleteContribution(userId, id);

      return res.status(200).json({
        success: true,
        ...result
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    getContributions,
    createContribution,
    updateContribution,
    deleteContribution
  };
}

const {
  getContributions,
  createContribution,
  updateContribution,
  deleteContribution
} = createContributionController();

export {
  createContributionController,
  getContributions,
  createContribution,
  updateContribution,
  deleteContribution
};
