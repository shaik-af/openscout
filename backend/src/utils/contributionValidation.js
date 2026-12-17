
const CONTRIBUTION_STATUSES = Object.freeze([
  "interested",
  "in_progress",
  "submitted",
  "merged"
]);

const CONTRIBUTION_STATUS_LABELS = Object.freeze({
  interested: "Interested",
  in_progress: "In Progress",
  submitted: "Submitted",
  merged: "Merged"
});

const DEFAULT_CONTRIBUTION_STATUS = "interested";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REPOSITORY_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?\/[a-zA-Z0-9_.-]{1,100}$/;

const MAX_BIGINT = 9223372036854775807n;
const MAX_INTEGER = 2147483647;

function isValidUuid(value) {
  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value) &&
    value !== "00000000-0000-0000-0000-000000000000"
  );
}

function isValidStatus(value) {
  return CONTRIBUTION_STATUSES.includes(value);
}

function isValidGithubIssueId(value) {
  if (
    typeof value === "number" &&
    !Number.isSafeInteger(value)
  ) {
    return false;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return false;
  }

  const text = String(value);

  if (!/^[1-9]\d{0,18}$/.test(text)) {
    return false;
  }

  return BigInt(text) <= MAX_BIGINT;
}

function isValidRepository(value) {
  if (
    typeof value !== "string" ||
    !REPOSITORY_PATTERN.test(value)
  ) {
    return false;
  }

  const [owner, repository] = value.split("/");

  return (
    !owner.includes("--") &&
    repository !== "." &&
    repository !== ".."
  );
}

function isValidIssueNumber(value) {
  return (
    Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_INTEGER
  );
}

function isValidIssueUrl(value, repository, issueNumber) {
  if (
    typeof value !== "string" ||
    !isValidRepository(repository) ||
    !isValidIssueNumber(issueNumber)
  ) {
    return false;
  }

  const expectedUrl =
    `https://github.com/${repository}/issues/${issueNumber}`;

  return value.toLowerCase() === expectedUrl.toLowerCase();
}

function isValidTitle(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 1024 &&
    !value.includes("\0")
  );
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validationError(field, message) {
  return {
    field,
    message
  };
}

function failure(errors) {
  return {
    valid: false,
    errors
  };
}

function success(data) {
  return {
    valid: true,
    data
  };
}

function validateUserId(userId) {
  if (!isValidUuid(userId)) {
    return failure([
      validationError("userId", "A valid userId is required")
    ]);
  }

  return success({ userId });
}

function validateProfileId(profileId) {
  if (!isValidUuid(profileId)) {
    return failure([
      validationError("profile_id", "Invalid profile ID")
    ]);
  }

  return success({ profile_id: profileId });
}

function validateContributionId(id) {
  if (!isValidUuid(id)) {
    return failure([
      validationError("id", "Invalid contribution ID")
    ]);
  }

  return success({ id });
}

function validateCreateContribution(input) {
  if (!isObject(input)) {
    return failure([
      validationError("body", "A valid request body is required")
    ]);
  }

  const errors = [];

  const {
    userId,
    github_issue_id,
    repository_full_name,
    issue_number,
    issue_title,
    issue_url,
    status = DEFAULT_CONTRIBUTION_STATUS
  } = input;

  const allowedFields = [
    "userId",
    "github_issue_id",
    "repository_full_name",
    "issue_number",
    "issue_title",
    "issue_url",
    "status"
  ];

  for (const field of Object.keys(input)) {
    if (!allowedFields.includes(field)) {
      errors.push(
        validationError(field, "Unsupported field")
      );
    }
  }

  if (!isValidUuid(userId)) {
    errors.push(
      validationError("userId", "A valid userId is required")
    );
  }

  if (!isValidGithubIssueId(github_issue_id)) {
    errors.push(
      validationError(
        "github_issue_id",
        "A valid positive GitHub issue ID is required"
      )
    );
  }

  if (!isValidRepository(repository_full_name)) {
    errors.push(
      validationError(
        "repository_full_name",
        "Repository must use owner/repository format"
      )
    );
  }

  if (!isValidIssueNumber(issue_number)) {
    errors.push(
      validationError(
        "issue_number",
        "A valid positive issue number is required"
      )
    );
  }

  if (!isValidTitle(issue_title)) {
    errors.push(
      validationError(
        "issue_title",
        "A non-empty issue title is required"
      )
    );
  }

  if (
    !isValidIssueUrl(
      issue_url,
      repository_full_name,
      issue_number
    )
  ) {
    errors.push(
      validationError(
        "issue_url",
        "A matching HTTPS GitHub issue URL is required"
      )
    );
  }

  if (!isValidStatus(status)) {
    errors.push(
      validationError(
        "status",
        "Status must be interested, in_progress, submitted or merged"
      )
    );
  }

  if (errors.length > 0) {
    return failure(errors);
  }

  return success({
    userId,
    github_issue_id: String(github_issue_id),
    repository_full_name,
    issue_number,
    issue_title: issue_title.trim(),
    issue_url:
      `https://github.com/${repository_full_name}/issues/${issue_number}`,
    status
  });
}

function validateUpdateContribution(input) {
  if (!isObject(input)) {
    return failure([
      validationError("body", "A valid request body is required")
    ]);
  }

  const errors = [];
  const allowedFields = ["status"];

  for (const field of Object.keys(input)) {
    if (!allowedFields.includes(field)) {
      errors.push(
        validationError(field, "Unsupported update field")
      );
    }
  }

  if (!isValidStatus(input.status)) {
    errors.push(
      validationError(
        "status",
        "Status must be interested, in_progress, submitted or merged"
      )
    );
  }

  if (errors.length > 0) {
    return failure(errors);
  }

  return success({
    status: input.status
  });
}

function formatValidationError(result) {
  return {
    error: "Contribution validation failed",
    code: "VALIDATION_ERROR",
    details: result.errors
  };
}

export {
  CONTRIBUTION_STATUSES,
  CONTRIBUTION_STATUS_LABELS,
  DEFAULT_CONTRIBUTION_STATUS,
  isValidUuid,
  isValidStatus,
  isValidGithubIssueId,
  isValidRepository,
  isValidIssueNumber,
  isValidIssueUrl,
  validateUserId,
  validateProfileId,
  validateContributionId,
  validateCreateContribution,
  validateUpdateContribution,
  formatValidationError
};
