
import test from "node:test";
import assert from "node:assert/strict";

import {
  CONTRIBUTION_STATUSES,
  CONTRIBUTION_STATUS_LABELS,
  DEFAULT_CONTRIBUTION_STATUS,
  validateUserId,
  validateProfileId,
  validateContributionId,
  validateCreateContribution,
  validateUpdateContribution,
  formatValidationError
} from "../../src/utils/contributionValidation.js";

const validUserId =
  "123e4567-e89b-42d3-a456-426614174000";

const validContribution = {
  userId: validUserId,
  github_issue_id: "123456789",
  repository_full_name: "example/project",
  issue_number: 42,
  issue_title: "Fix application bug",
  issue_url: "https://github.com/example/project/issues/42"
};

test("defines exactly four contribution statuses", () => {
  assert.deepEqual(CONTRIBUTION_STATUSES, [
    "interested",
    "in_progress",
    "submitted",
    "merged"
  ]);
});

test("defines correct display labels", () => {
  assert.deepEqual(CONTRIBUTION_STATUS_LABELS, {
    interested: "Interested",
    in_progress: "In Progress",
    submitted: "Submitted",
    merged: "Merged"
  });
});

test("defaults to interested", () => {
  assert.equal(DEFAULT_CONTRIBUTION_STATUS, "interested");

  const result =
    validateCreateContribution(validContribution);

  assert.equal(result.valid, true);
  assert.equal(result.data.status, "interested");
});

for (const status of CONTRIBUTION_STATUSES) {
  test(`accepts creation status: ${status}`, () => {
    const result = validateCreateContribution({
      ...validContribution,
      status
    });

    assert.equal(result.valid, true);
    assert.equal(result.data.status, status);
  });

  test(`accepts update status: ${status}`, () => {
    const result = validateUpdateContribution({ status });

    assert.equal(result.valid, true);
    assert.equal(result.data.status, status);
  });
}

for (const status of [
  "discovered",
  "started",
  "Merged",
  "invalid",
  "",
  null,
  123
]) {
  test(`rejects unsupported status: ${String(status)}`, () => {
    assert.equal(
      validateCreateContribution({
        ...validContribution,
        status
      }).valid,
      false
    );

    assert.equal(
      validateUpdateContribution({ status }).valid,
      false
    );
  });
}

test("accepts valid identifiers", () => {
  assert.equal(validateUserId(validUserId).valid, true);
  assert.equal(validateProfileId(validUserId).valid, true);
  assert.equal(validateContributionId(validUserId).valid, true);
});

for (const id of [
  "",
  null,
  undefined,
  "invalid-id",
  123,
  "00000000-0000-0000-0000-000000000000"
]) {
  test(`rejects invalid UUID: ${String(id)}`, () => {
    assert.equal(validateUserId(id).valid, false);
    assert.equal(validateProfileId(id).valid, false);
    assert.equal(validateContributionId(id).valid, false);
  });
}

for (const id of [
  0,
  -1,
  1.5,
  "abc",
  "1e10",
  null,
  Number.MAX_SAFE_INTEGER + 1,
  "9223372036854775808"
]) {
  test(`rejects invalid GitHub ID: ${String(id)}`, () => {
    assert.equal(
      validateCreateContribution({
        ...validContribution,
        github_issue_id: id
      }).valid,
      false
    );
  });
}

test("preserves large GitHub IDs without precision loss", () => {
  const result = validateCreateContribution({
    ...validContribution,
    github_issue_id: "9223372036854775807"
  });

  assert.equal(result.valid, true);
  assert.equal(
    result.data.github_issue_id,
    "9223372036854775807"
  );
});

test("normalizes safe numeric GitHub IDs to strings", () => {
  const result = validateCreateContribution({
    ...validContribution,
    github_issue_id: 12345
  });

  assert.equal(result.valid, true);
  assert.equal(result.data.github_issue_id, "12345");
});

for (const repository of [
  "",
  "project",
  "owner/project/extra",
  "owner/..",
  "owner/.",
  "owner/project name",
  "https://github.com/owner/project"
]) {
  test(`rejects invalid repository: ${repository}`, () => {
    assert.equal(
      validateCreateContribution({
        ...validContribution,
        repository_full_name: repository
      }).valid,
      false
    );
  });
}

for (const issueNumber of [
  0,
  -1,
  1.5,
  "42",
  null,
  2147483648
]) {
  test(`rejects invalid issue number: ${issueNumber}`, () => {
    assert.equal(
      validateCreateContribution({
        ...validContribution,
        issue_number: issueNumber
      }).valid,
      false
    );
  });
}

for (const url of [
  "http://github.com/example/project/issues/42",
  "https://evil.com/example/project/issues/42",
  "https://github.com.evil.com/example/project/issues/42",
  "https://github.com/example/project/issues/99",
  "https://github.com/another/project/issues/42",
  "https://github.com/example/project/pull/42",
  "javascript:alert(1)",
  ""
]) {
  test(`rejects invalid issue URL: ${url}`, () => {
    assert.equal(
      validateCreateContribution({
        ...validContribution,
        issue_url: url
      }).valid,
      false
    );
  });
}

for (const field of Object.keys(validContribution)) {
  test(`rejects missing required field: ${field}`, () => {
    const input = { ...validContribution };

    delete input[field];

    assert.equal(
      validateCreateContribution(input).valid,
      false
    );
  });
}

test("rejects whitespace-only titles", () => {
  assert.equal(
    validateCreateContribution({
      ...validContribution,
      issue_title: "   "
    }).valid,
    false
  );
});

test("rejects titles containing null characters", () => {
  assert.equal(
    validateCreateContribution({
      ...validContribution,
      issue_title: "Invalid\0title"
    }).valid,
    false
  );
});

test("trims valid issue titles", () => {
  const result = validateCreateContribution({
    ...validContribution,
    issue_title: "  Fix bug  "
  });

  assert.equal(result.valid, true);
  assert.equal(result.data.issue_title, "Fix bug");
});

test("rejects client-supplied profile ownership", () => {
  assert.equal(
    validateCreateContribution({
      ...validContribution,
      profile_id: validUserId
    }).valid,
    false
  );
});

test("rejects client-supplied timestamps", () => {
  assert.equal(
    validateCreateContribution({
      ...validContribution,
      created_at: new Date().toISOString()
    }).valid,
    false
  );
});

test("rejects missing update status", () => {
  assert.equal(
    validateUpdateContribution({}).valid,
    false
  );
});

test("rejects issue identity changes during status update", () => {
  assert.equal(
    validateUpdateContribution({
      status: "merged",
      github_issue_id: "999"
    }).valid,
    false
  );
});

test("rejects false GitHub verification claims", () => {
  assert.equal(
    validateCreateContribution({
      ...validContribution,
      status: "merged",
      verified: true
    }).valid,
    false
  );

  assert.equal(
    validateUpdateContribution({
      status: "merged",
      github_verified: true
    }).valid,
    false
  );
});

test("submitted and merged do not imply verification", () => {
  for (const status of ["submitted", "merged"]) {
    const result = validateUpdateContribution({ status });

    assert.equal(result.valid, true);
    assert.deepEqual(result.data, { status });
  }
});

test("rejects malformed request bodies", () => {
  for (const input of [null, undefined, [], "invalid", 123]) {
    assert.equal(
      validateCreateContribution(input).valid,
      false
    );

    assert.equal(
      validateUpdateContribution(input).valid,
      false
    );
  }
});

test("returns consistent validation error format", () => {
  const result = validateUpdateContribution({
    status: "invalid"
  });

  const response = formatValidationError(result);

  assert.equal(
    response.error,
    "Contribution validation failed"
  );

  assert.equal(response.code, "VALIDATION_ERROR");
  assert.equal(response.details[0].field, "status");
  assert.equal(typeof response.details[0].message, "string");
});
