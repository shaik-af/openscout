
import test from "node:test";

import assert from "node:assert/strict";

import express from "express";

import request from "supertest";

import app from "../../src/app.js";

import {
    createIntelliAnalysisRouter
} from "../../src/routes/intelliAnalysisRoutes.js";

import {
    createIntelliAnalysisController,
    validateAnalysisUserId,
    validateIssueNumber
} from "../../src/controllers/intelliAnalysisController.js";

// ======================================================
// CONSTANTS
// ======================================================

const BASE_URL = "/api/v1/issues";

const ANALYSIS_URL =
    `${BASE_URL}/developer/example/1/analysis`;

const VALID_BODY = {
    userId: "test-user"
};

// ======================================================
// TEST REPORT
// ======================================================

function createReport(
    status = "recommended-with-preparation"
) {
    return {
        reportVersion: "1.0.0",

        analysisMethod:
            "deterministic-evidence-based",

        assessmentStatus:
            status === "insufficient-evidence"
                ? "insufficient-evidence"
                : "available",

        issue: {
            number: 1,
            title: "Improve responsive layout",
            state: "open"
        },

        repository: {
            fullName: "developer/example",
            archived: false
        },

        profile: {
            listedSkills: [
                "CSS",
                "JavaScript"
            ],

            experienceLevel: "Beginner",

            preferredDifficulty:
                "Intermediate",

            weeklyHours: 7
        },

        skillAnalysis: {
            assessmentStatus: "available",
            matchedSkills: [],
            partiallyMatchedSkills: [],
            missingSkills: []
        },

        difficultyAnalysis: {
            estimatedDifficulty:
                "Intermediate"
        },

        relevantFiles: {
            verifiedFiles: [
                {
                    path: "css/style.css"
                }
            ]
        },

        learningRoadmap: {
            status: "available"
        },

        suggestedApproach: {
            status: "available",

            steps: [
                {
                    order: 1,
                    phase: "planning",
                    title: "Confirm scope"
                }
            ]
        },

        recommendation: {
            status,

            reasons: [
                "Review the required skills"
            ]
        },

        evidence: {
            repositoryTreeAvailable: true,
            repositoryTreeTruncated: false
        },

        limitations: [
            "Deterministic assessment"
        ]
    };
}

// ======================================================
// TEST ERROR FACTORY
// ======================================================

function createServiceError(
    message,
    code,
    status
) {
    const error = new Error(message);

    error.code = code;
    error.status = status;
    error.statusCode = status;

    return error;
}

// ======================================================
// ISOLATED HTTP TEST APPLICATION
// ======================================================

function createTestApp(
    analyze = async () => createReport()
) {
    const testApp = express();

    const calls = [];
    const forwardedErrors = [];

    testApp.use(express.json());

    testApp.use(
        BASE_URL,

        createIntelliAnalysisRouter({
            analyze: async (...args) => {
                calls.push(args);

                return analyze(...args);
            }
        })
    );

    testApp.use((req, res) => {
        res.status(404).json({
            message: "Route not found"
        });
    });

    // Test-only middleware verifies that errors
    // are forwarded rather than handled by the controller.
    // The production app uses its existing error handler.

    testApp.use((error, req, res, next) => {
        forwardedErrors.push(error);

        res.status(
            error.status ??
            error.statusCode ??
            500
        ).json({
            error: {
                code:
                    error.code ??
                    "INTERNAL_ERROR",

                message: error.message
            }
        });
    });

    return {
        testApp,
        calls,
        forwardedErrors
    };
}

// ======================================================
// SUCCESSFUL REQUESTS
// ======================================================

test("POST analysis returns HTTP 200", async () => {
    const { testApp } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.equal(response.status, 200);
});

test("analysis returns the complete structured report", async () => {
    const { testApp } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.deepEqual(
        response.body,
        createReport()
    );
});

test("analysis returns JSON content", async () => {
    const { testApp } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.match(
        response.headers["content-type"],
        /application\/json/
    );
});

test("personalized analysis is not HTTP cached", async () => {
    const { testApp } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.equal(
        response.headers["cache-control"],
        "private, no-store"
    );
});

test("service receives the correct validated arguments", async () => {
    const { testApp, calls } = createTestApp();

    await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.deepEqual(calls, [
        [
            "test-user",
            "developer",
            "example",
            1
        ]
    ]);
});

test("service executes exactly once per valid request", async () => {
    const { testApp, calls } = createTestApp();

    await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.equal(calls.length, 1);
});

test("userId whitespace is normalized", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send({
            userId: "  test-user  "
        });

    assert.equal(response.status, 200);

    assert.equal(
        calls[0][0],
        "test-user"
    );
});

test("GitHub repository name casing is preserved", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(
            `${BASE_URL}/Developer/Example-Repo/15/analysis`
        )
        .send(VALID_BODY);

    assert.equal(response.status, 200);

    assert.deepEqual(calls[0], [
        "test-user",
        "Developer",
        "Example-Repo",
        15
    ]);
});

// ======================================================
// USER ID VALIDATION
// ======================================================

const invalidUserIds = [
    {
        name: "missing",
        body: {}
    },
    {
        name: "empty",
        body: {
            userId: ""
        }
    },
    {
        name: "whitespace",
        body: {
            userId: "   "
        }
    },
    {
        name: "null",
        body: {
            userId: null
        }
    },
    {
        name: "numeric",
        body: {
            userId: 123
        }
    },
    {
        name: "object",
        body: {
            userId: {}
        }
    },
    {
        name: "array",
        body: {
            userId: ["test-user"]
        }
    },
    {
        name: "oversized",
        body: {
            userId: "a".repeat(129)
        }
    },
    {
        name: "control characters",
        body: {
            userId: "test\u0000user"
        }
    }
];

for (const item of invalidUserIds) {
    test(
        `rejects ${item.name} userId`,
        async () => {
            const {
                testApp,
                calls
            } = createTestApp();

            const response = await request(testApp)
                .post(ANALYSIS_URL)
                .send(item.body);

            assert.equal(response.status, 400);

            assert.equal(
                response.body.error.code,
                "INVALID_USER_ID"
            );

            assert.equal(calls.length, 0);
        }
    );
}

test("valid maximum-length userId is accepted", () => {
    const userId = "a".repeat(128);

    assert.equal(
        validateAnalysisUserId(userId),
        userId
    );
});

// ======================================================
// REQUEST BODY VALIDATION
// ======================================================

test("rejects missing request body", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL);

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
});

test("rejects array request body", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send([
            VALID_BODY
        ]);

    assert.equal(response.status, 400);

    assert.equal(
        response.body.error.code,
        "INVALID_ANALYSIS_BODY"
    );

    assert.equal(calls.length, 0);
});

test("rejects client-supplied developer profile", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send({
            userId: "test-user",

            profile: {
                experience: "Advanced"
            }
        });

    assert.equal(response.status, 400);

    assert.equal(
        response.body.error.code,
        "INVALID_ANALYSIS_BODY"
    );

    assert.equal(calls.length, 0);
});

test("rejects client-supplied analysis options", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send({
            userId: "test-user",

            options: {
                useCache: false
            }
        });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
});

test("rejects malformed JSON", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .set(
            "Content-Type",
            "application/json"
        )
        .send('{"userId":');

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
});

test("query-string userId does not replace body userId", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(
            `${ANALYSIS_URL}?userId=test-user`
        )
        .send({});

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
});

// ======================================================
// ISSUE NUMBER VALIDATION
// ======================================================

const invalidIssueNumbers = [
    "0",
    "-1",
    "1.5",
    "abc",
    "1abc",
    "1e3",
    "01",
    "9007199254740992"
];

for (const number of invalidIssueNumbers) {
    test(
        `rejects invalid issue number ${number}`,
        async () => {
            const {
                testApp,
                calls
            } = createTestApp();

            const response = await request(testApp)
                .post(
                    `${BASE_URL}/developer/example/${number}/analysis`
                )
                .send(VALID_BODY);

            assert.equal(response.status, 400);

            assert.equal(
                response.body.error.code,
                "INVALID_ISSUE_NUMBER"
            );

            assert.equal(calls.length, 0);
        }
    );
}

test("valid issue number is converted to an integer", () => {
    assert.equal(
        validateIssueNumber("123"),
        123
    );
});

test("maximum safe integer issue number is supported by number validation", () => {
    assert.equal(
        validateIssueNumber(
            String(Number.MAX_SAFE_INTEGER)
        ),
        Number.MAX_SAFE_INTEGER
    );
});

// ======================================================
// REPOSITORY COORDINATE VALIDATION
// ======================================================

const invalidOwners = [
    "invalid_owner",
    "-developer",
    "developer-",
    "developer--name",
    "developer.name",
    "a".repeat(40),
    "invalid%20owner",
    "developer%2Fother"
];

for (const owner of invalidOwners) {
    test(
        `rejects invalid owner ${owner}`,
        async () => {
            const {
                testApp,
                calls
            } = createTestApp();

            const response = await request(testApp)
                .post(
                    `${BASE_URL}/${owner}/example/1/analysis`
                )
                .send(VALID_BODY);

            assert.equal(response.status, 400);

            assert.equal(
                response.body.error.code,
                "INVALID_REPOSITORY_OWNER"
            );

            assert.equal(calls.length, 0);
        }
    );
}

const invalidRepositories = [
    "invalid%20repo",
    "repo%2Fother",
    "repo%40name",
    "a".repeat(101)
];

for (const repo of invalidRepositories) {
    test(
        `rejects invalid repository ${repo}`,
        async () => {
            const {
                testApp,
                calls
            } = createTestApp();

            const response = await request(testApp)
                .post(
                    `${BASE_URL}/developer/${repo}/1/analysis`
                )
                .send(VALID_BODY);

            assert.equal(response.status, 400);

            assert.equal(
                response.body.error.code,
                "INVALID_REPOSITORY_NAME"
            );

            assert.equal(calls.length, 0);
        }
    );
}

test("valid repository punctuation is accepted", async () => {
    const { testApp, calls } = createTestApp();

    const response = await request(testApp)
        .post(
            `${BASE_URL}/developer-name/example_repo.v2/1/analysis`
        )
        .send(VALID_BODY);

    assert.equal(response.status, 200);
    assert.equal(calls.length, 1);
});

// ======================================================
// RECOMMENDATION RESPONSE HANDLING
// ======================================================

const recommendationStatuses = [
    "recommended",
    "recommended-with-preparation",
    "challenging-for-current-profile",
    "not-recommended-currently",
    "insufficient-evidence"
];

for (const status of recommendationStatuses) {
    test(
        `returns HTTP 200 for ${status}`,
        async () => {
            const { testApp } = createTestApp(
                async () => createReport(status)
            );

            const response = await request(testApp)
                .post(ANALYSIS_URL)
                .send(VALID_BODY);

            assert.equal(response.status, 200);

            assert.equal(
                response.body.recommendation.status,
                status
            );
        }
    );
}

test("closed issue report remains a valid API response", async () => {
    const report = createReport(
        "not-recommended-currently"
    );

    report.issue.state = "closed";

    report.suggestedApproach.status = "blocked";

    const { testApp } = createTestApp(
        async () => report
    );

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.equal(response.status, 200);

    assert.equal(
        response.body.issue.state,
        "closed"
    );

    assert.equal(
        response.body.suggestedApproach.status,
        "blocked"
    );
});

test("archived repository report remains a valid API response", async () => {
    const report = createReport(
        "not-recommended-currently"
    );

    report.repository.archived = true;

    const { testApp } = createTestApp(
        async () => report
    );

    const response = await request(testApp)
        .post(ANALYSIS_URL)
        .send(VALID_BODY);

    assert.equal(response.status, 200);

    assert.equal(
        response.body.repository.archived,
        true
    );
});

// ======================================================
// SERVICE ERROR FORWARDING
// ======================================================

const serviceErrors = [
    {
        code: "PROFILE_NOT_FOUND",
        status: 404,
        message: "Developer profile not found"
    },
    {
        code: "GITHUB_NOT_FOUND",
        status: 404,
        message: "GitHub resource not found"
    },
    {
        code: "GITHUB_RATE_LIMIT",
        status: 429,
        message: "GitHub rate limit exceeded"
    },
    {
        code: "GITHUB_INVALID_RESPONSE",
        status: 502,
        message: "Invalid GitHub response"
    },
    {
        code: "GITHUB_UNAVAILABLE",
        status: 503,
        message: "GitHub unavailable"
    },
    {
        code: "DATABASE_UNAVAILABLE",
        status: 503,
        message: "Database unavailable"
    },
    {
        code: "GITHUB_TIMEOUT",
        status: 504,
        message: "GitHub request timed out"
    },
    {
        code: "INTERNAL_ERROR",
        status: 500,
        message: "Unexpected service error"
    }
];

for (const item of serviceErrors) {
    test(
        `forwards ${item.code} to error middleware`,
        async () => {
            const error = createServiceError(
                item.message,
                item.code,
                item.status
            );

            const {
                testApp,
                forwardedErrors
            } = createTestApp(
                async () => {
                    throw error;
                }
            );

            const response = await request(testApp)
                .post(ANALYSIS_URL)
                .send(VALID_BODY);

            assert.equal(
                response.status,
                item.status
            );

            assert.equal(
                response.body.error.code,
                item.code
            );

            assert.equal(
                forwardedErrors.length,
                1
            );

            assert.equal(
                forwardedErrors[0],
                error
            );
        }
    );
}

// ======================================================
// INVALID SERVICE REPORTS
// ======================================================

const invalidReports = [
    null,
    undefined,
    [],
    "invalid report",
    {},
    {
        recommendation: {}
    }
];

for (
    let index = 0;
    index < invalidReports.length;
    index++
) {
    test(
        `rejects invalid service report ${index + 1}`,
        async () => {
            const { testApp } = createTestApp(
                async () => invalidReports[index]
            );

            const response = await request(testApp)
                .post(ANALYSIS_URL)
                .send(VALID_BODY);

            assert.equal(response.status, 500);

            assert.equal(
                response.body.error.code,
                "INVALID_ANALYSIS_REPORT"
            );
        }
    );
}

// ======================================================
// HTTP METHOD RESTRICTIONS
// ======================================================

for (const method of [
    "get",
    "put",
    "patch",
    "delete"
]) {
    test(
        `${method.toUpperCase()} does not trigger analysis`,
        async () => {
            const {
                testApp,
                calls
            } = createTestApp();

            const response =
                await request(testApp)[method](
                    ANALYSIS_URL
                );

            assert.equal(response.status, 404);

            assert.equal(calls.length, 0);
        }
    );
}

// ======================================================
// CONTROLLER FACTORY
// ======================================================

test("controller rejects invalid service dependency", () => {
    assert.throws(
        () => createIntelliAnalysisController({
            analyze: "invalid"
        }),

        TypeError
    );
});

// ======================================================
// PRODUCTION APPLICATION INTEGRATION
// ======================================================

test("production app registers the analysis endpoint", async () => {
    const response = await request(app)
        .post(ANALYSIS_URL)
        .send({});

    // A registered endpoint returns a validation
    // error instead of a route-not-found error.

    assert.equal(response.status, 400);
});

test("production app rejects invalid issue numbers", async () => {
    const response = await request(app)
        .post(
            `${BASE_URL}/developer/example/0/analysis`
        )
        .send(VALID_BODY);

    assert.equal(response.status, 400);
});

test("production app rejects invalid repository coordinates", async () => {
    const response = await request(app)
        .post(
            `${BASE_URL}/invalid_owner/example/1/analysis`
        )
        .send(VALID_BODY);

    assert.equal(response.status, 400);
});

test("production app rejects malformed JSON", async () => {
    const response = await request(app)
        .post(ANALYSIS_URL)
        .set(
            "Content-Type",
            "application/json"
        )
        .send('{"userId":');

    assert.equal(response.status, 400);
});

test("production error response does not expose stack traces", async () => {
    const response = await request(app)
        .post(ANALYSIS_URL)
        .send({});

    assert.equal(response.status, 400);

    const serialized =
        JSON.stringify(response.body);

    assert.equal(
        serialized.includes('"stack"'),
        false
    );

    assert.equal(
        serialized.includes(
            "intelliAnalysisController.js"
        ),
        false
    );
});

test("production GET request does not invoke analysis", async () => {
    const response = await request(app)
        .get(ANALYSIS_URL);

    assert.equal(response.status, 404);
});

test("existing health endpoint remains available", async () => {
    const response = await request(app)
        .get("/api/v1/health");

    assert.equal(response.status, 200);

    assert.equal(
        response.body.status,
        "ok"
    );
});
