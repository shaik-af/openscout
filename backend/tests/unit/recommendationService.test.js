
import assert from "node:assert/strict";
import { test } from "node:test";

import {
    buildSearchQuery,
    getRecommendations
} from "../../src/services/recommendationService.js";

// =========================================
// SEARCH QUERY TESTS
// =========================================

test("Builds search query using saved profile language", () => {
    const query = buildSearchQuery({
        languages: ["JavaScript", "Python"]
    });

    assert.equal(
        query,
        "is:issue is:open archived:false language:JavaScript"
    );
});

test("Builds default search query without languages", () => {
    const query = buildSearchQuery({
        languages: []
    });

    assert.equal(
        query,
        "is:issue is:open archived:false"
    );
});

test("Handles missing profile languages", () => {
    const query = buildSearchQuery({});

    assert.equal(
        query,
        "is:issue is:open archived:false"
    );
});

test("Skips empty languages", () => {
    const query = buildSearchQuery({
        languages: ["", "  ", "Python"]
    });

    assert.equal(
        query,
        "is:issue is:open archived:false language:Python"
    );
});

// =========================================
// RECOMMENDATION VALIDATION TESTS
// =========================================

test("Rejects missing userId", async () => {
    await assert.rejects(
        getRecommendations(""),
        {
            status: 400,
            code: "INVALID_USER_ID"
        }
    );
});

test("Rejects invalid userId types", async () => {
    await assert.rejects(
        getRecommendations(null),
        {
            status: 400,
            code: "INVALID_USER_ID"
        }
    );
});

test("Rejects page zero", async () => {
    await assert.rejects(
        getRecommendations("test-user", 0),
        {
            status: 400,
            code: "INVALID_PAGE"
        }
    );
});

test("Rejects page above maximum", async () => {
    await assert.rejects(
        getRecommendations("test-user", 11),
        {
            status: 400,
            code: "INVALID_PAGE"
        }
    );
});

test("Rejects non-integer pages", async () => {
    await assert.rejects(
        getRecommendations("test-user", 1.5),
        {
            status: 400,
            code: "INVALID_PAGE"
        }
    );
});

test("Rejects limit zero", async () => {
    await assert.rejects(
        getRecommendations("test-user", 1, 0),
        {
            status: 400,
            code: "INVALID_LIMIT"
        }
    );
});

test("Rejects limit above maximum", async () => {
    await assert.rejects(
        getRecommendations("test-user", 1, 11),
        {
            status: 400,
            code: "INVALID_LIMIT"
        }
    );
});

test("Rejects non-integer limits", async () => {
    await assert.rejects(
        getRecommendations("test-user", 1, 2.5),
        {
            status: 400,
            code: "INVALID_LIMIT"
        }
    );
});
