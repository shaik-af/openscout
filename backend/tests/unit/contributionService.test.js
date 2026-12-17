
import test from "node:test";
import assert from "node:assert/strict";

import {
  createContributionService,
  ContributionServiceError
} from "../../src/services/contributionService.js";

const USER_ID =
  "123e4567-e89b-42d3-a456-426614174000";

const PROFILE_ID =
  "123e4567-e89b-42d3-a456-426614174001";

const CONTRIBUTION_ID =
  "123e4567-e89b-42d3-a456-426614174002";

const OTHER_PROFILE_ID =
  "123e4567-e89b-42d3-a456-426614174003";

const validInput = {
  userId: USER_ID,
  github_issue_id: "123456789",
  repository_full_name: "example/project",
  issue_number: 42,
  issue_title: "Fix application bug",
  issue_url: "https://github.com/example/project/issues/42"
};

const profile = {
  id: PROFILE_ID
};

const contribution = {
  id: CONTRIBUTION_ID,
  profile_id: PROFILE_ID,
  github_issue_id: "123456789",
  repository_full_name: "example/project",
  issue_number: 42,
  issue_title: "Fix application bug",
  issue_url: "https://github.com/example/project/issues/42",
  status: "interested"
};

function setup(responses = []) {
  const calls = [];

  const db = {
    async query(sql, params) {
      calls.push({
        sql: sql.replace(/\s+/g, " ").trim(),
        params
      });

      assert.ok(
        responses.length > 0,
        "Unexpected database query"
      );

      const response = responses.shift();

      if (response instanceof Error) {
        throw response;
      }

      return { rows: response };
    }
  };

  return {
    calls,
    service: createContributionService(db)
  };
}

test("resolves profile using parameterized user ID", async () => {
  const { service, calls } = setup([[profile]]);

  const result = await service.resolveProfile(USER_ID);

  assert.deepEqual(result, profile);
  assert.match(calls[0].sql, /WHERE user_id = \$1/);
  assert.deepEqual(calls[0].params, [USER_ID]);
});

test("rejects invalid user ID before database access", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.resolveProfile("invalid"),
    { code: "VALIDATION_ERROR", statusCode: 400 }
  );

  assert.equal(calls.length, 0);
});

test("rejects missing profile", async () => {
  const { service } = setup([[]]);

  await assert.rejects(
    service.resolveProfile(USER_ID),
    { code: "PROFILE_NOT_FOUND", statusCode: 404 }
  );
});

test("rejects malformed resolved profile ID", async () => {
  const { service } = setup([[{ id: "invalid" }]]);

  await assert.rejects(
    service.resolveProfile(USER_ID),
    { code: "VALIDATION_ERROR" }
  );
});

test("retrieves contributions scoped to profile", async () => {
  const { service, calls } = setup([
    [profile],
    [contribution]
  ]);

  const result = await service.getContributions(USER_ID);

  assert.deepEqual(result, [contribution]);
  assert.match(calls[1].sql, /WHERE profile_id = \$1/);
  assert.deepEqual(calls[1].params, [PROFILE_ID]);
});

test("retrieves empty contribution list", async () => {
  const { service } = setup([[profile], []]);

  assert.deepEqual(
    await service.getContributions(USER_ID),
    []
  );
});

test("orders contributions by most recently updated", async () => {
  const { service, calls } = setup([[profile], []]);

  await service.getContributions(USER_ID);

  assert.match(
    calls[1].sql,
    /ORDER BY updated_at DESC, id DESC/
  );
});

test("creates contribution with default interested status", async () => {
  const { service, calls } = setup([
    [profile],
    [contribution]
  ]);

  const result = await service.createContribution(validInput);

  assert.deepEqual(result, contribution);

  assert.deepEqual(calls[1].params, [
    PROFILE_ID,
    "123456789",
    "example/project",
    42,
    "Fix application bug",
    "https://github.com/example/project/issues/42",
    "interested"
  ]);
});

test("prevents duplicate tracking using database conflict handling", async () => {
  const { service, calls } = setup([[profile], []]);

  await assert.rejects(
    service.createContribution(validInput),
    {
      code: "CONTRIBUTION_ALREADY_EXISTS",
      statusCode: 409
    }
  );

  assert.match(
    calls[1].sql,
    /ON CONFLICT \(profile_id, github_issue_id\) DO NOTHING/
  );
});

test("allows same issue to be tracked by another profile", async () => {
  const otherProfile = {
    id: OTHER_PROFILE_ID
  };

  const otherContribution = {
    ...contribution,
    profile_id: OTHER_PROFILE_ID
  };

  const { service, calls } = setup([
    [otherProfile],
    [otherContribution]
  ]);

  const result = await service.createContribution(validInput);

  assert.equal(result.profile_id, OTHER_PROFILE_ID);
  assert.equal(calls[1].params[0], OTHER_PROFILE_ID);
});

test("rejects invalid creation before database access", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.createContribution({
      ...validInput,
      status: "invalid"
    }),
    { code: "VALIDATION_ERROR", statusCode: 400 }
  );

  assert.equal(calls.length, 0);
});

test("rejects client-supplied profile ownership", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.createContribution({
      ...validInput,
      profile_id: OTHER_PROFILE_ID
    }),
    { code: "VALIDATION_ERROR" }
  );

  assert.equal(calls.length, 0);
});

test("preserves BIGINT issue identity", async () => {
  const { service, calls } = setup([
    [profile],
    [contribution]
  ]);

  await service.createContribution({
    ...validInput,
    github_issue_id: "9223372036854775807"
  });

  assert.equal(
    calls[1].params[1],
    "9223372036854775807"
  );
});

test("parameterizes issue title instead of embedding SQL", async () => {
  const title = "Fix bug'; SELECT 1; --";

  const { service, calls } = setup([
    [profile],
    [contribution]
  ]);

  await service.createContribution({
    ...validInput,
    issue_title: title
  });

  assert.equal(calls[1].params[4], title);
  assert.equal(calls[1].sql.includes(title), false);
});

for (const status of [
  "interested",
  "in_progress",
  "submitted",
  "merged"
]) {
  test(`updates contribution to ${status}`, async () => {
    const updated = {
      ...contribution,
      status
    };

    const { service, calls } = setup([
      [profile],
      [updated]
    ]);

    const result = await service.updateContribution(
      USER_ID,
      CONTRIBUTION_ID,
      { status }
    );

    assert.equal(result.status, status);

    assert.match(
      calls[1].sql,
      /WHERE id = \$2 AND profile_id = \$3/
    );

    assert.deepEqual(calls[1].params, [
      status,
      CONTRIBUTION_ID,
      PROFILE_ID
    ]);
  });
}

test("rejects invalid status update", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.updateContribution(
      USER_ID,
      CONTRIBUTION_ID,
      { status: "invalid" }
    ),
    { code: "VALIDATION_ERROR" }
  );

  assert.equal(calls.length, 0);
});

test("rejects invalid contribution ID during update", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.updateContribution(
      USER_ID,
      "invalid",
      { status: "merged" }
    ),
    { code: "VALIDATION_ERROR" }
  );

  assert.equal(calls.length, 0);
});

test("returns not found for missing or unrelated update target", async () => {
  const { service, calls } = setup([[profile], []]);

  await assert.rejects(
    service.updateContribution(
      USER_ID,
      CONTRIBUTION_ID,
      { status: "merged" }
    ),
    {
      code: "CONTRIBUTION_NOT_FOUND",
      statusCode: 404
    }
  );

  assert.equal(calls[1].params[2], PROFILE_ID);
});

test("deletes contribution within associated profile", async () => {
  const { service, calls } = setup([
    [profile],
    [{ id: CONTRIBUTION_ID }]
  ]);

  const result = await service.deleteContribution(
    USER_ID,
    CONTRIBUTION_ID
  );

  assert.deepEqual(result, {
    id: CONTRIBUTION_ID,
    deleted: true
  });

  assert.match(
    calls[1].sql,
    /WHERE id = \$1 AND profile_id = \$2/
  );

  assert.deepEqual(calls[1].params, [
    CONTRIBUTION_ID,
    PROFILE_ID
  ]);
});

test("rejects invalid contribution ID during deletion", async () => {
  const { service, calls } = setup();

  await assert.rejects(
    service.deleteContribution(USER_ID, "invalid"),
    { code: "VALIDATION_ERROR" }
  );

  assert.equal(calls.length, 0);
});

test("returns not found for missing or unrelated deletion target", async () => {
  const { service, calls } = setup([[profile], []]);

  await assert.rejects(
    service.deleteContribution(
      USER_ID,
      CONTRIBUTION_ID
    ),
    {
      code: "CONTRIBUTION_NOT_FOUND",
      statusCode: 404
    }
  );

  assert.equal(calls[1].params[1], PROFILE_ID);
});

test("calculates profile-scoped contribution counts", async () => {
  const { service, calls } = setup([
    [profile],
    [{
      total: "10",
      interested: "4",
      in_progress: "3",
      submitted: "2",
      merged: "1"
    }]
  ]);

  const result =
    await service.getContributionCounts(USER_ID);

  assert.deepEqual(result, {
    total: 10,
    interested: 4,
    in_progress: 3,
    submitted: 2,
    merged: 1
  });

  assert.match(calls[1].sql, /WHERE profile_id = \$1/);
  assert.deepEqual(calls[1].params, [PROFILE_ID]);
});

test("returns zero counts for empty tracker", async () => {
  const { service } = setup([
    [profile],
    [{
      total: "0",
      interested: "0",
      in_progress: "0",
      submitted: "0",
      merged: "0"
    }]
  ]);

  assert.deepEqual(
    await service.getContributionCounts(USER_ID),
    {
      total: 0,
      interested: 0,
      in_progress: 0,
      submitted: 0,
      merged: 0
    }
  );
});

test("missing profile prevents contribution insertion", async () => {
  const { service, calls } = setup([[]]);

  await assert.rejects(
    service.createContribution(validInput),
    { code: "PROFILE_NOT_FOUND" }
  );

  assert.equal(calls.length, 1);
});

test("missing profile prevents contribution update", async () => {
  const { service, calls } = setup([[]]);

  await assert.rejects(
    service.updateContribution(
      USER_ID,
      CONTRIBUTION_ID,
      { status: "submitted" }
    ),
    { code: "PROFILE_NOT_FOUND" }
  );

  assert.equal(calls.length, 1);
});

test("missing profile prevents contribution deletion", async () => {
  const { service, calls } = setup([[]]);

  await assert.rejects(
    service.deleteContribution(USER_ID, CONTRIBUTION_ID),
    { code: "PROFILE_NOT_FOUND" }
  );

  assert.equal(calls.length, 1);
});

test("propagates unexpected database errors", async () => {
  const databaseError = new Error("Database unavailable");

  const { service } = setup([
    [profile],
    databaseError
  ]);

  await assert.rejects(
    service.getContributions(USER_ID),
    databaseError
  );
});

test("provides structured service errors", () => {
  const error = new ContributionServiceError(
    "Contribution not found",
    "CONTRIBUTION_NOT_FOUND",
    404
  );

  assert.equal(error.name, "ContributionServiceError");
  assert.equal(error.statusCode, 404);
  assert.equal(error.code, "CONTRIBUTION_NOT_FOUND");
  assert.deepEqual(error.details, []);
});
