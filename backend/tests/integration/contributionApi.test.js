
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

import pool from "../../src/db/connection.js";

import {
  createContributionService
} from "../../src/services/contributionService.js";

import {
  createContributionRouter
} from "../../src/routes/contributionRoutes.js";

test("Contribution API integration", async (t) => {
  const client = await pool.connect();

  let server;

  try {
    await client.query("BEGIN");

    const profiles = await client.query(`
      INSERT INTO public.profiles (
        user_id,
        languages,
        experience,
        interests,
        preferred_difficulty,
        weekly_hours
      )
      VALUES
        (gen_random_uuid()::text, ARRAY['JavaScript'], 'beginner',
         ARRAY['web'], 'beginner', 5),
        (gen_random_uuid()::text, ARRAY['Python'], 'beginner',
         ARRAY['web'], 'beginner', 5)
      RETURNING id, user_id
    `);

    assert.equal(profiles.rows.length, 2);

    const first = profiles.rows[0];
    const second = profiles.rows[1];

    const service = createContributionService(client);

    const app = express();

    app.use(
      "/api/v1/contributions",
      createContributionRouter(service)
    );

    server = await new Promise((resolve, reject) => {
      const listener = app.listen(
        0,
        "127.0.0.1",
        () => resolve(listener)
      );

      listener.once("error", reject);
    });

    const base =
      `http://127.0.0.1:${server.address().port}` +
      "/api/v1/contributions";

    async function request(method, path = "", body) {
      const response = await fetch(base + path, {
        method,
        headers: {
          "Content-Type": "application/json"
        },
        ...(body === undefined
          ? {}
          : { body: JSON.stringify(body) })
      });

      return {
        status: response.status,
        body: await response.json()
      };
    }

    const query = userId =>
      `?userId=${encodeURIComponent(userId)}`;

    const firstQuery = query(first.user_id);
    const secondQuery = query(second.user_id);

    const input = {
      userId: first.user_id,
      github_issue_id: "9223372036854775804",
      repository_full_name: "example/openscout-api-test",
      issue_number: 1,
      issue_title: "Temporary API integration test",
      issue_url:
        "https://github.com/example/openscout-api-test/issues/1"
    };

    const existing = await client.query(
      `SELECT id FROM public.tracked_issues
       WHERE github_issue_id = $1`,
      [input.github_issue_id]
    );

    assert.equal(existing.rows.length, 0);

    const baseline =
      await service.getContributionCounts(first.user_id);

    let id;

    await t.test("GET returns contributions and counts", async () => {
      const result = await request("GET", firstQuery);

      assert.equal(result.status, 200);
      assert.equal(result.body.success, true);
      assert.ok(Array.isArray(result.body.contributions));
      assert.deepEqual(result.body.counts, baseline);
    });

    await t.test("GET rejects missing user ID", async () => {
      const result = await request("GET");

      assert.equal(result.status, 400);
      assert.equal(result.body.success, false);
      assert.equal(result.body.code, "VALIDATION_ERROR");
    });

    await t.test("GET rejects nonexistent profile", async () => {
      const result = await request(
        "GET",
        query("123e4567-e89b-42d3-a456-426614174999")
      );

      assert.equal(result.status, 404);
      assert.equal(result.body.code, "PROFILE_NOT_FOUND");
    });

    await t.test("POST rejects invalid payload", async () => {
      const result = await request("POST", "", {
        ...input,
        status: "invalid"
      });

      assert.equal(result.status, 400);
      assert.equal(result.body.code, "VALIDATION_ERROR");
    });

    await t.test("POST rejects supplied profile ownership", async () => {
      const result = await request("POST", "", {
        ...input,
        profile_id: second.id
      });

      assert.equal(result.status, 400);
      assert.equal(result.body.code, "VALIDATION_ERROR");
    });

    await t.test("POST creates a contribution", async () => {
      const result = await request("POST", "", input);

      assert.equal(result.status, 201);
      assert.equal(result.body.success, true);

      const contribution = result.body.contribution;

      assert.equal(contribution.status, "interested");
      assert.equal(contribution.profile_id, first.id);
      assert.equal(
        contribution.github_issue_id,
        input.github_issue_id
      );

      id = contribution.id;

      assert.ok(id);
    });

    await t.test("POST rejects duplicate tracking", async () => {
      const result = await request("POST", "", input);

      assert.equal(result.status, 409);
      assert.equal(
        result.body.code,
        "CONTRIBUTION_ALREADY_EXISTS"
      );
    });

    await t.test("GET returns newly tracked issue", async () => {
      const result = await request("GET", firstQuery);

      assert.equal(result.status, 200);

      assert.ok(
        result.body.contributions.some(
          row => row.id === id
        )
      );

      assert.deepEqual(result.body.counts, {
        ...baseline,
        total: baseline.total + 1,
        interested: baseline.interested + 1
      });
    });

    await t.test("GET isolates different profiles", async () => {
      const result = await request("GET", secondQuery);

      assert.equal(result.status, 200);

      assert.ok(
        !result.body.contributions.some(
          row => row.id === id
        )
      );
    });

    await t.test("PATCH rejects invalid status", async () => {
      const result = await request(
        "PATCH",
        `/${id}${firstQuery}`,
        { status: "invalid" }
      );

      assert.equal(result.status, 400);
      assert.equal(result.body.code, "VALIDATION_ERROR");
    });

    await t.test("PATCH rejects invalid record ID", async () => {
      const result = await request(
        "PATCH",
        `/invalid${firstQuery}`,
        { status: "submitted" }
      );

      assert.equal(result.status, 400);
    });

    await t.test("PATCH rejects cross-profile updates", async () => {
      const result = await request(
        "PATCH",
        `/${id}${secondQuery}`,
        { status: "merged" }
      );

      assert.equal(result.status, 404);
      assert.equal(
        result.body.code,
        "CONTRIBUTION_NOT_FOUND"
      );
    });

    for (const status of [
      "in_progress",
      "submitted",
      "merged",
      "interested"
    ]) {
      await t.test(`PATCH supports ${status}`, async () => {
        const result = await request(
          "PATCH",
          `/${id}${firstQuery}`,
          { status }
        );

        assert.equal(result.status, 200);
        assert.equal(result.body.success, true);
        assert.equal(
          result.body.contribution.status,
          status
        );
      });
    }

    await t.test("GET counts reflect status updates", async () => {
      const update = await request(
        "PATCH",
        `/${id}${firstQuery}`,
        { status: "merged" }
      );

      assert.equal(update.status, 200);

      const result = await request("GET", firstQuery);

      assert.deepEqual(result.body.counts, {
        ...baseline,
        total: baseline.total + 1,
        merged: baseline.merged + 1
      });
    });

    await t.test("DELETE rejects invalid record ID", async () => {
      const result = await request(
        "DELETE",
        `/invalid${firstQuery}`
      );

      assert.equal(result.status, 400);
    });

    await t.test("DELETE rejects cross-profile removal", async () => {
      const result = await request(
        "DELETE",
        `/${id}${secondQuery}`
      );

      assert.equal(result.status, 404);
      assert.equal(
        result.body.code,
        "CONTRIBUTION_NOT_FOUND"
      );
    });

    await t.test("DELETE removes tracked issue", async () => {
      const result = await request(
        "DELETE",
        `/${id}${firstQuery}`
      );

      assert.equal(result.status, 200);
      assert.equal(result.body.success, true);
      assert.equal(result.body.deleted, true);
      assert.equal(result.body.id, id);
    });

    await t.test("DELETE rejects missing contribution", async () => {
      const result = await request(
        "DELETE",
        `/${id}${firstQuery}`
      );

      assert.equal(result.status, 404);
    });

    await t.test("GET counts reflect deletion", async () => {
      const result = await request("GET", firstQuery);

      assert.equal(result.status, 200);

      assert.ok(
        !result.body.contributions.some(
          row => row.id === id
        )
      );

      assert.deepEqual(result.body.counts, baseline);
    });

    await t.test("POST rejects malformed JSON", async () => {
      const response = await fetch(base, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: "{invalid"
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.code, "INVALID_JSON");
    });

  } finally {
    try {
      if (server) {
        await new Promise(resolve => {
          server.close(resolve);
        });
      }
    } finally {
      try {
        await client.query("ROLLBACK");
        console.log("API test transaction rolled back.");
      } finally {
        client.release();
        await pool.end();
      }
    }
  }
});
