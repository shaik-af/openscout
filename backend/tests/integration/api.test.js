
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import app from "../../src/app.js";

// =========================================
// UNKNOWN ROUTES
// =========================================

test("Unknown API route returns 404", async () => {
    const response = await request(app)
        .get("/api/v1/does-not-exist");

    assert.equal(response.status, 404);
    assert.equal(response.body.success, false);
    assert.equal(
        response.body.error.code,
        "ROUTE_NOT_FOUND"
    );
    assert.equal(
        typeof response.body.error.id,
        "string"
    );
});

// =========================================
// MALFORMED JSON
// =========================================

test("Malformed JSON returns 400", async () => {
    const response = await request(app)
        .post("/api/v1/profile")
        .set("Content-Type", "application/json")
        .send('{"invalid":');

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.equal(
        response.body.error.code,
        "INVALID_JSON"
    );
});

// =========================================
// SEARCH FILTER VALIDATION
// =========================================

test("Invalid language filter returns 400", async () => {
    const response = await request(app)
        .get("/api/v1/explore")
        .query({ language: "InvalidLanguage" });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_SEARCH_FILTER"
    );
});

test("Invalid difficulty filter returns 400", async () => {
    const response = await request(app)
        .get("/api/v1/explore")
        .query({ difficulty: "Impossible" });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_SEARCH_FILTER"
    );
});

test("Invalid sort filter returns 400", async () => {
    const response = await request(app)
        .get("/api/v1/explore")
        .query({ sort: "random" });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_SEARCH_FILTER"
    );
});

test("Invalid page number returns 400", async () => {
    const response = await request(app)
        .get("/api/v1/explore")
        .query({ page: -1 });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_SEARCH_FILTER"
    );
});

test("Search query exceeding 100 characters returns 400", async () => {
    const response = await request(app)
        .get("/api/v1/explore")
        .query({ q: "a".repeat(101) });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_SEARCH_FILTER"
    );
});

// =========================================
// RESPONSE SECURITY
// =========================================

test("API errors do not expose stack traces", async () => {
    const response = await request(app)
        .get("/api/v1/does-not-exist");

    assert.equal(response.status, 404);

    assert.equal(
        Object.hasOwn(response.body.error, "stack"),
        false
    );
});

// =========================================
// CORS
// =========================================

test("CORS middleware is enabled", async () => {
    const response = await request(app)
        .options("/api/v1/explore")
        .set("Origin", "http://localhost:5173")
        .set("Access-Control-Request-Method", "GET");

    assert.equal(response.status, 204);

    assert.ok(
        response.headers["access-control-allow-origin"]
    );
});




// =========================================
// RECOMMENDATION API VALIDATION
// =========================================

test("Recommendations require a userId", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations");

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.equal(
        response.body.error.code,
        "INVALID_USER_ID"
    );
});

test("Recommendations reject an empty userId", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations")
        .query({ userId: "   " });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_USER_ID"
    );
});

test("Recommendations reject page zero", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations")
        .query({
            userId: "test-user",
            page: 0
        });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_PAGE"
    );
});

test("Recommendations reject page above maximum", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations")
        .query({
            userId: "test-user",
            page: 11
        });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_PAGE"
    );
});

test("Recommendations reject invalid limit", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations")
        .query({
            userId: "test-user",
            limit: 0
        });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_LIMIT"
    );
});

test("Recommendations reject limit above maximum", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations")
        .query({
            userId: "test-user",
            limit: 11
        });

    assert.equal(response.status, 400);
    assert.equal(
        response.body.error.code,
        "INVALID_LIMIT"
    );
});

test("Recommendation validation errors include an error ID", async () => {
    const response = await request(app)
        .get("/api/v1/recommendations");

    assert.equal(response.status, 400);

    assert.equal(
        typeof response.body.error.id,
        "string"
    );

    assert.equal(
        Object.hasOwn(response.body.error, "stack"),
        false
    );
});
