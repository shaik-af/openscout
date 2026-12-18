import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.CORS_ALLOWED_ORIGINS = "http://localhost:5173";

const { default: app } = await import("../../src/app.js");

test("Helmet supplies security headers", async () => {
    const response = await request(app)
        .get("/api/v1/does-not-exist");

    assert.equal(response.headers["x-content-type-options"], "nosniff");
    assert.ok(response.headers["x-frame-options"]);
});

test("CORS permits the configured frontend origin", async () => {
    const response = await request(app)
        .options("/api/v1/explore")
        .set("Origin", "http://localhost:5173")
        .set("Access-Control-Request-Method", "GET");

    assert.equal(response.status, 204);
    assert.equal(
        response.headers["access-control-allow-origin"],
        "http://localhost:5173"
    );
});

test("CORS does not authorize an untrusted origin", async () => {
    const response = await request(app)
        .get("/api/v1/does-not-exist")
        .set("Origin", "https://untrusted.example");

    assert.equal(
        response.headers["access-control-allow-origin"],
        undefined
    );
});

test("Oversized JSON requests are rejected", async () => {
    const response = await request(app)
        .post("/api/v1/profile")
        .send({ payload: "a".repeat(1024 * 1024 + 1) });

    assert.equal(response.status, 413);
    assert.equal(response.body.error.code, "PAYLOAD_TOO_LARGE");
});

test("Profile lookup rejects malformed client identifiers", async () => {
    for (const userId of ["invalid", "123", "not-a-uuid"]) {
        const response = await request(app)
            .get("/api/v1/profile")
            .query({ userId });

        assert.equal(response.status, 400);
    }
});

test("Profile creation rejects malformed client identifiers", async () => {
    const response = await request(app)
        .post("/api/v1/profile")
        .send({ userId: "invalid" });

    assert.equal(response.status, 400);
});

test("Intelli Analysis enforces its dedicated rate limit", async () => {
    const path = "/api/v1/issues/example/repository/1/analysis";

    for (let i = 0; i < 20; i++) {
        const response = await request(app)
            .post(path)
            .send({});

        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, "INVALID_USER_ID");
    }

    const response = await request(app)
        .post(path)
        .send({});

    assert.equal(response.status, 429);
    assert.equal(response.body.error.code, "RATE_LIMIT_EXCEEDED");
    assert.ok(response.headers["retry-after"]);
});
