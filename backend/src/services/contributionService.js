
import pool from "../db/connection.js";

import {
  validateUserId,
  validateProfileId,
  validateContributionId,
  validateCreateContribution,
  validateUpdateContribution
} from "../utils/contributionValidation.js";

class ContributionServiceError extends Error {
  constructor(message, code, statusCode, details = []) {
    super(message);

    this.name = "ContributionServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function requireValid(result) {
  if (!result.valid) {
    throw new ContributionServiceError(
      "Contribution validation failed",
      "VALIDATION_ERROR",
      400,
      result.errors
    );
  }

  return result.data;
}

const CONTRIBUTION_COLUMNS = `
  id,
  profile_id,
  github_issue_id,
  repository_full_name,
  issue_number,
  issue_title,
  issue_url,
  status,
  created_at,
  updated_at
`;

function createContributionService(db = pool) {

  async function resolveProfile(userId) {
    requireValid(validateUserId(userId));

    const result = await db.query(
      `
      SELECT id
      FROM public.profiles
      WHERE user_id = $1
      LIMIT 1
      `,
      [userId]
    );

    const profile = result.rows[0];

    if (!profile) {
      throw new ContributionServiceError(
        "Developer profile not found",
        "PROFILE_NOT_FOUND",
        404
      );
    }

    requireValid(validateProfileId(profile.id));

    return profile;
  }

  async function getContributions(userId) {
    const profile = await resolveProfile(userId);

    const result = await db.query(
      `
      SELECT ${CONTRIBUTION_COLUMNS}
      FROM public.tracked_issues
      WHERE profile_id = $1
      ORDER BY updated_at DESC, id DESC
      `,
      [profile.id]
    );

    return result.rows;
  }

  async function createContribution(input) {
    const data = requireValid(
      validateCreateContribution(input)
    );

    const profile = await resolveProfile(data.userId);

    const result = await db.query(
      `
      INSERT INTO public.tracked_issues (
        profile_id,
        github_issue_id,
        repository_full_name,
        issue_number,
        issue_title,
        issue_url,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (profile_id, github_issue_id)
      DO NOTHING
      RETURNING ${CONTRIBUTION_COLUMNS}
      `,
      [
        profile.id,
        data.github_issue_id,
        data.repository_full_name,
        data.issue_number,
        data.issue_title,
        data.issue_url,
        data.status
      ]
    );

    if (!result.rows[0]) {
      throw new ContributionServiceError(
        "This issue is already being tracked",
        "CONTRIBUTION_ALREADY_EXISTS",
        409
      );
    }

    return result.rows[0];
  }

  async function updateContribution(userId, id, input) {
    requireValid(validateContributionId(id));

    const data = requireValid(
      validateUpdateContribution(input)
    );

    const profile = await resolveProfile(userId);

    const result = await db.query(
      `
      UPDATE public.tracked_issues
      SET
        status = $1,
        updated_at = NOW()
      WHERE id = $2
        AND profile_id = $3
      RETURNING ${CONTRIBUTION_COLUMNS}
      `,
      [
        data.status,
        id,
        profile.id
      ]
    );

    if (!result.rows[0]) {
      throw new ContributionServiceError(
        "Contribution not found",
        "CONTRIBUTION_NOT_FOUND",
        404
      );
    }

    return result.rows[0];
  }

  async function deleteContribution(userId, id) {
    requireValid(validateContributionId(id));

    const profile = await resolveProfile(userId);

    const result = await db.query(
      `
      DELETE FROM public.tracked_issues
      WHERE id = $1
        AND profile_id = $2
      RETURNING id
      `,
      [
        id,
        profile.id
      ]
    );

    if (!result.rows[0]) {
      throw new ContributionServiceError(
        "Contribution not found",
        "CONTRIBUTION_NOT_FOUND",
        404
      );
    }

    return {
      id: result.rows[0].id,
      deleted: true
    };
  }

  async function getContributionCounts(userId) {
    const profile = await resolveProfile(userId);

    const result = await db.query(
      `
      SELECT
        COUNT(*) AS total,

        COUNT(*) FILTER (
          WHERE status = 'interested'
        ) AS interested,

        COUNT(*) FILTER (
          WHERE status = 'in_progress'
        ) AS in_progress,

        COUNT(*) FILTER (
          WHERE status = 'submitted'
        ) AS submitted,

        COUNT(*) FILTER (
          WHERE status = 'merged'
        ) AS merged

      FROM public.tracked_issues
      WHERE profile_id = $1
      `,
      [profile.id]
    );

    const counts = result.rows[0];

    return {
      total: Number(counts.total),
      interested: Number(counts.interested),
      in_progress: Number(counts.in_progress),
      submitted: Number(counts.submitted),
      merged: Number(counts.merged)
    };
  }

  return {
    resolveProfile,
    getContributions,
    createContribution,
    updateContribution,
    deleteContribution,
    getContributionCounts
  };
}

const contributionService = createContributionService();

const {
  resolveProfile,
  getContributions,
  createContribution,
  updateContribution,
  deleteContribution,
  getContributionCounts
} = contributionService;

export {
  ContributionServiceError,
  createContributionService,
  resolveProfile,
  getContributions,
  createContribution,
  updateContribution,
  deleteContribution,
  getContributionCounts
};
