
import assert from "node:assert/strict";

import pool from "../src/db/connection.js";

import {
  createContributionService
} from "../src/services/contributionService.js";

let client;

async function verify() {
  client = await pool.connect();

  await client.query("BEGIN");

  const service = createContributionService(client);

  const profiles = await client.query(`
    SELECT id, user_id
    FROM public.profiles
    ORDER BY id
    LIMIT 2
  `);

  assert.equal(
    profiles.rows.length,
    2,
    "Two existing profiles are required"
  );

  const first = profiles.rows[0];
  const second = profiles.rows[1];

  const baselineFirst =
    await service.getContributionCounts(first.user_id);

  const baselineSecond =
    await service.getContributionCounts(second.user_id);

  const input = {
    userId: first.user_id,
    github_issue_id: "9223372036854775805",
    repository_full_name: "example/openscout-test",
    issue_number: 1,
    issue_title: "Temporary contribution service test",
    issue_url:
      "https://github.com/example/openscout-test/issues/1"
  };

  const existing = await client.query(
    `
    SELECT id
    FROM public.tracked_issues
    WHERE github_issue_id = $1
    `,
    [input.github_issue_id]
  );

  assert.equal(
    existing.rows.length,
    0,
    "Test issue ID already exists"
  );

  const resolved = await service.resolveProfile(first.user_id);

  assert.equal(resolved.id, first.id);

  console.log("PASS 1: Profile resolution");

  const created = await service.createContribution(input);

  assert.equal(created.profile_id, first.id);
  assert.equal(created.status, "interested");

  console.log("PASS 2: Contribution creation");

  const records =
    await service.getContributions(first.user_id);

  assert.ok(records.some(row => row.id === created.id));

  console.log("PASS 3: Contribution retrieval");

  // A savepoint protects the surrounding test transaction
  // if duplicate handling ever causes a database error.
  await client.query("SAVEPOINT duplicate_test");

  try {
    await assert.rejects(
      service.createContribution(input),
      { code: "CONTRIBUTION_ALREADY_EXISTS" }
    );
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT duplicate_test");
    await client.query("RELEASE SAVEPOINT duplicate_test");
  }

  console.log("PASS 4: Duplicate prevention");

  const other = await service.createContribution({
    ...input,
    userId: second.user_id
  });

  assert.notEqual(other.id, created.id);
  assert.equal(other.profile_id, second.id);

  console.log("PASS 5: Same issue allowed for different profiles");

  const secondRecords =
    await service.getContributions(second.user_id);

  assert.ok(
    !secondRecords.some(row => row.id === created.id)
  );

  console.log("PASS 6: Profile-scoped retrieval");

  await assert.rejects(
    service.updateContribution(
      second.user_id,
      created.id,
      { status: "merged" }
    ),
    { code: "CONTRIBUTION_NOT_FOUND" }
  );

  console.log("PASS 7: Cross-profile update rejected");

  await assert.rejects(
    service.deleteContribution(
      second.user_id,
      created.id
    ),
    { code: "CONTRIBUTION_NOT_FOUND" }
  );

  console.log("PASS 8: Cross-profile deletion rejected");

  for (const status of [
    "in_progress",
    "submitted",
    "merged",
    "interested"
  ]) {
    const updated = await service.updateContribution(
      first.user_id,
      created.id,
      { status }
    );

    assert.equal(updated.status, status);
  }

  console.log("PASS 9: All four status values supported");

  const counts =
    await service.getContributionCounts(first.user_id);

  assert.deepEqual(counts, {
    ...baselineFirst,
    total: baselineFirst.total + 1,
    interested: baselineFirst.interested + 1
  });

  console.log("PASS 10: Accurate contribution counts");

  await service.updateContribution(
    first.user_id,
    created.id,
    { status: "merged" }
  );

  const updatedCounts =
    await service.getContributionCounts(first.user_id);

  assert.deepEqual(updatedCounts, {
    ...baselineFirst,
    total: baselineFirst.total + 1,
    merged: baselineFirst.merged + 1
  });

  console.log("PASS 11: Counts reflect status changes");

  const deleted = await service.deleteContribution(
    first.user_id,
    created.id
  );

  assert.equal(deleted.deleted, true);

  const remaining =
    await service.getContributions(first.user_id);

  assert.ok(!remaining.some(row => row.id === created.id));

  console.log("PASS 12: Contribution deletion");

  assert.deepEqual(
    await service.getContributionCounts(first.user_id),
    baselineFirst
  );

  console.log("PASS 13: Counts reflect removal");

  await service.deleteContribution(
    second.user_id,
    other.id
  );

  assert.deepEqual(
    await service.getContributionCounts(second.user_id),
    baselineSecond
  );

  console.log("PASS 14: Independent profile counts");
}

try {
  await verify();

  console.log("\nAll 14 database service tests passed.");
} catch (error) {
  console.error("\nService verification failed:", error);

  process.exitCode = 1;
} finally {
  if (client) {
    try {
      await client.query("ROLLBACK");

      console.log("Test transaction rolled back.");
    } catch (error) {
      console.error("Rollback failed:", error.message);

      process.exitCode = 1;
    } finally {
      client.release();
    }
  }

  await pool.end();
}
