
import assert from "node:assert/strict";
import { test, mock } from "node:test";

const githubModule = new URL(
    "../../src/services/githubService.js",
    import.meta.url
).href;

let githubResponse;
let githubError;
let callCount = 0;

mock.module(githubModule, {
    exports: {
        searchGitHubIssues: async () => {
            callCount++;

            if (githubError) {
                throw githubError;
            }

            return githubResponse;
        }
    }
});

const { searchIssues } = await import(
    "../../src/services/issueService.js"
);

function reset() {
    githubError = null;
    callCount = 0;

    githubResponse = {
        data: {
            total_count: 0,
            items: []
        },
        rateLimit: {
            remaining: 50
        }
    };
}

function uniqueQuery(name) {
    return `openscout-test-${name}`;
}

test("Valid GitHub search response returns an empty issue list", async () => {
    reset();

    const result = await searchIssues(
        uniqueQuery("empty"),
        1,
        10
    );

    assert.deepEqual(result.items, []);
    assert.equal(result.totalCount, 0);
    assert.equal(result.cacheStatus, "MISS");
});

test("Malformed GitHub response returns a 502 error", async () => {
    reset();

    githubResponse = {
        data: {
            total_count: "invalid",
            items: []
        }
    };

    await assert.rejects(
        searchIssues(uniqueQuery("malformed"), 1, 10),
        {
            status: 502,
            code: "GITHUB_INVALID_RESPONSE"
        }
    );
});

test("Missing GitHub response data returns a 502 error", async () => {
    reset();

    githubResponse = null;

    await assert.rejects(
        searchIssues(uniqueQuery("missing-data"), 1, 10),
        {
            status: 502,
            code: "GITHUB_INVALID_RESPONSE"
        }
    );
});

test("GitHub rate-limit errors propagate correctly", async () => {
    reset();

    githubError = new Error("GitHub rate limit exceeded");
    githubError.status = 429;
    githubError.code = "GITHUB_RATE_LIMITED";
    githubError.isRateLimit = true;
    githubError.retryAfterSeconds = 60;

    await assert.rejects(
        searchIssues(uniqueQuery("rate-limit"), 1, 10),
        error => {
            assert.equal(error.status, 429);
            assert.equal(error.isRateLimit, true);
            assert.equal(error.retryAfterSeconds, 60);
            return true;
        }
    );
});

test("GitHub timeout errors propagate correctly", async () => {
    reset();

    githubError = new Error("GitHub request timed out");
    githubError.status = 504;
    githubError.code = "GITHUB_TIMEOUT";

    await assert.rejects(
        searchIssues(uniqueQuery("timeout"), 1, 10),
        {
            status: 504,
            code: "GITHUB_TIMEOUT"
        }
    );
});

test("GitHub unavailable errors propagate correctly", async () => {
    reset();

    githubError = new Error("GitHub unavailable");
    githubError.status = 503;
    githubError.code = "GITHUB_UNAVAILABLE";

    await assert.rejects(
        searchIssues(uniqueQuery("unavailable"), 1, 10),
        {
            status: 503,
            code: "GITHUB_UNAVAILABLE"
        }
    );
});

test("Repeated searches use cached results", async () => {
    reset();

    const query = uniqueQuery("cache");

    const first = await searchIssues(query, 1, 10);
    const second = await searchIssues(query, 1, 10);

    assert.equal(first.cacheStatus, "MISS");
    assert.equal(second.cacheStatus, "HIT");
    assert.equal(callCount, 1);
});

test("Different pages have separate cache entries", async () => {
    reset();

    const query = uniqueQuery("pages");

    await searchIssues(query, 1, 10);
    await searchIssues(query, 2, 10);

    assert.equal(callCount, 2);
});

test("GitHub rate-limit metadata is preserved", async () => {
    reset();

    const result = await searchIssues(
        uniqueQuery("metadata"),
        1,
        10
    );

    assert.equal(result.rateLimit.remaining, 50);
});
