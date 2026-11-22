
import assert from "node:assert/strict";
import { test, mock } from "node:test";

const profileModule = new URL(
    "../../src/services/profileService.js",
    import.meta.url
).href;

const issueModule = new URL(
    "../../src/services/issueService.js",
    import.meta.url
).href;

const rankingModule = new URL(
    "../../src/services/issueRankingService.js",
    import.meta.url
).href;

let savedProfile = null;
let githubResult = {
    items: [],
    totalCount: 0,
    cacheStatus: "miss",
    rateLimit: null
};

let rankingResult = [];
let capturedQuery = null;
let capturedPage = null;
let capturedLimit = null;

mock.module(profileModule, {
    namedExports: {
        getProfile: async () => savedProfile
    }
});

mock.module(issueModule, {
    namedExports: {
        searchIssues: async (query, page, limit) => {
            capturedQuery = query;
            capturedPage = page;
            capturedLimit = limit;
            return githubResult;
        }
    }
});

mock.module(rankingModule, {
    namedExports: {
        rankRecommendedIssues: async () => rankingResult
    }
});

const { getRecommendations } = await import(
    "../../src/services/recommendationService.js"
);

function resetMocks() {
    savedProfile = {
        user_id: "test-user",
        languages: ["JavaScript"],
        experience: "Beginner"
    };

    githubResult = {
        items: [],
        totalCount: 0,
        cacheStatus: "miss",
        rateLimit: null
    };

    rankingResult = [];
    capturedQuery = null;
    capturedPage = null;
    capturedLimit = null;
}

test("Recommendations use the saved developer profile", async () => {
    resetMocks();

    const result = await getRecommendations("test-user");

    assert.equal(result.success, true);
    assert.equal(result.userId, "test-user");
    assert.match(result.query, /language:JavaScript/);
});

test("Recommendations pass pagination to GitHub search", async () => {
    resetMocks();

    await getRecommendations("test-user", 2, 5);

    assert.equal(capturedPage, 2);
    assert.equal(capturedLimit, 5);
});

test("Recommendations return an empty list when GitHub has no issues", async () => {
    resetMocks();

    const result = await getRecommendations("test-user");

    assert.deepEqual(result.items, []);
    assert.equal(result.pagination.returned, 0);
});

test("Recommendations return ranked GitHub issues", async () => {
    resetMocks();

    githubResult.items = [
        { id: 1, title: "Fix JavaScript bug" }
    ];

    rankingResult = [
        {
            issue: { id: 1, title: "Fix JavaScript bug" },
            fitScore: 92
        }
    ];

    const result = await getRecommendations("test-user");

    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].fitScore, 92);
});

test("Recommendations return 404 for a missing profile", async () => {
    resetMocks();
    savedProfile = null;

    await assert.rejects(
        getRecommendations("missing-user"),
        {
            status: 404,
            code: "PROFILE_NOT_FOUND"
        }
    );
});

test("Recommendations correctly report next-page availability", async () => {
    resetMocks();
    githubResult.totalCount = 100;

    const result = await getRecommendations("test-user", 1, 10);

    assert.equal(result.pagination.hasNextPage, true);
});

test("Recommendations stop pagination at page 10", async () => {
    resetMocks();
    githubResult.totalCount = 1000;

    const result = await getRecommendations("test-user", 10, 10);

    assert.equal(result.pagination.hasNextPage, false);
});

test("Recommendations preserve GitHub cache metadata", async () => {
    resetMocks();
    githubResult.cacheStatus = "hit";

    const result = await getRecommendations("test-user");

    assert.equal(result.cacheStatus, "hit");
});
