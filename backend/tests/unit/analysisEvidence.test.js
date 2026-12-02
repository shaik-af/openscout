
import test from "node:test";
import assert from "node:assert/strict";

import {
    getAnalysisEvidence,
    validateAnalysisLocation,
    normalizeAnalysisIssue,
    normalizeRepositoryEvidence,
    normalizeRepositoryTree
} from "../../src/services/analysisEvidenceService.js";

// =========================================
// TEST FIXTURES
// =========================================

const location = {
    owner: "example",
    repo: "frontend-app",
    issueNumber: 42
};

const rawIssue = {
    id: 1001,
    number: 42,

    title: "Fix responsive navigation",
    body: "The React navigation menu breaks on mobile.",

    state: "open",
    locked: false,

    labels: [
        { name: "bug" },
        { name: "React" },
        { name: "CSS" }
    ],

    assignees: [],
    comments: 2,

    html_url:
        "https://github.com/example/frontend-app/issues/42",

    repository_url:
        "https://api.github.com/repos/example/frontend-app",

    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z"
};

const rawRepository = {
    id: 2001,

    name: "frontend-app",
    full_name: "example/frontend-app",

    description: "Example React application",

    html_url:
        "https://github.com/example/frontend-app",

    language: "JavaScript",
    default_branch: "main",

    topics: ["react", "frontend"],

    archived: false,
    disabled: false,
    fork: false,
    has_issues: true,

    stargazers_count: 100,
    forks_count: 20,
    open_issues_count: 10,

    license: {
        spdx_id: "MIT"
    }
};

const rawTree = {
    sha: "example-tree-sha",
    truncated: false,

    tree: [
        {
            path: "src",
            type: "tree"
        },
        {
            path: "src/components/Navbar.jsx",
            type: "blob",
            sha: "navbar-sha",
            size: 1200
        },
        {
            path: "src/styles/navbar.css",
            type: "blob",
            sha: "css-sha",
            size: 800
        },
        {
            path: "README.md",
            type: "blob",
            sha: "readme-sha",
            size: 500
        },
        {
            path: "external-library",
            type: "commit"
        }
    ]
};

function createMockClient({
    issue = rawIssue,
    repository = rawRepository,
    tree = rawTree,
    issueError = null,
    repositoryError = null,
    treeError = null
} = {}) {
    const calls = [];

    return {
        calls,

        async getGitHubIssue(owner, repo, number) {
            calls.push({
                type: "issue",
                owner,
                repo,
                number
            });

            if (issueError) {
                throw issueError;
            }

            return {
                data: structuredClone(issue),
                rateLimit: {
                    remaining: 100
                }
            };
        },

        async githubGet(endpoint, params = {}) {
            calls.push({
                type: "githubGet",
                endpoint,
                params
            });

            if (endpoint.includes("/git/trees/")) {
                if (treeError) {
                    throw treeError;
                }

                return {
                    data: structuredClone(tree),
                    rateLimit: {
                        remaining: 98
                    }
                };
            }

            if (repositoryError) {
                throw repositoryError;
            }

            return {
                data: structuredClone(repository),
                rateLimit: {
                    remaining: 99
                }
            };
        }
    };
}

function mockError(code, status) {
    const error = new Error(code);

    error.code = code;
    error.status = status;

    return error;
}

function retrieve(client) {
    return getAnalysisEvidence(
        "example",
        "frontend-app",
        42,
        {
            client,
            useCache: false
        }
    );
}

// =========================================
// VALIDATION TESTS
// =========================================

test("accepts valid issue coordinates", () => {
    assert.deepEqual(
        validateAnalysisLocation(
            "example",
            "frontend-app",
            "42"
        ),
        location
    );
});

test("rejects invalid repository owner", () => {
    assert.throws(
        () => validateAnalysisLocation(
            "../example",
            "frontend-app",
            42
        ),
        { status: 400 }
    );
});

test("rejects invalid repository name", () => {
    assert.throws(
        () => validateAnalysisLocation(
            "example",
            "..",
            42
        ),
        { status: 400 }
    );
});

test("rejects invalid issue number", () => {
    assert.throws(
        () => validateAnalysisLocation(
            "example",
            "frontend-app",
            0
        ),
        { status: 400 }
    );
});

// =========================================
// ISSUE NORMALIZATION TESTS
// =========================================

test("normalizes GitHub issue labels into strings", () => {
    const result = normalizeAnalysisIssue(
        rawIssue,
        location
    );

    assert.deepEqual(
        result.labels,
        ["bug", "React", "CSS"]
    );

    assert.equal(result.number, 42);
    assert.equal(result.state, "open");
    assert.equal(result.isAssigned, false);
});

test("handles missing issue description", () => {
    const result = normalizeAnalysisIssue(
        {
            ...rawIssue,
            body: null
        },
        location
    );

    assert.equal(result.description, "");
    assert.equal(result.body, "");
});

test("identifies assigned issues", () => {
    const result = normalizeAnalysisIssue(
        {
            ...rawIssue,
            assignees: [
                { login: "example-user" }
            ]
        },
        location
    );

    assert.equal(result.isAssigned, true);

    assert.deepEqual(
        result.assignees,
        ["example-user"]
    );
});

test("preserves unknown assignment information", () => {
    const result = normalizeAnalysisIssue(
        {
            ...rawIssue,
            assignees: undefined
        },
        location
    );

    assert.equal(result.isAssigned, null);
});

test("rejects pull requests", () => {
    assert.throws(
        () => normalizeAnalysisIssue(
            {
                ...rawIssue,
                pull_request: {}
            },
            location
        ),
        {
            code: "GITHUB_NOT_AN_ISSUE",
            status: 404
        }
    );
});

test("rejects mismatched issue numbers", () => {
    assert.throws(
        () => normalizeAnalysisIssue(
            {
                ...rawIssue,
                number: 99
            },
            location
        ),
        { status: 502 }
    );
});

// =========================================
// REPOSITORY NORMALIZATION TESTS
// =========================================

test("normalizes repository metadata", () => {
    const result = normalizeRepositoryEvidence(
        rawRepository
    );

    assert.equal(result.language, "JavaScript");
    assert.equal(result.defaultBranch, "main");
    assert.equal(result.archived, false);
    assert.equal(result.license, "MIT");
});

test("preserves archived repository status", () => {
    const result = normalizeRepositoryEvidence({
        ...rawRepository,
        archived: true
    });

    assert.equal(result.archived, true);
});

// =========================================
// REPOSITORY TREE TESTS
// =========================================

test("extracts verified files and excludes directories", () => {
    const result = normalizeRepositoryTree(
        rawTree,
        "main"
    );

    assert.equal(result.fileCount, 3);
    assert.equal(result.complete, true);

    assert.ok(
        result.files.every(
            file => file.verified === true
        )
    );

    assert.ok(
        result.files.some(
            file =>
                file.path === "src/components/Navbar.jsx"
        )
    );

    assert.ok(
        !result.files.some(
            file => file.path === "src"
        )
    );
});

test("identifies truncated repository trees", () => {
    const result = normalizeRepositoryTree(
        {
            ...rawTree,
            truncated: true
        },
        "main"
    );

    assert.equal(result.truncated, true);
    assert.equal(result.complete, false);
});

test("rejects malformed repository tree", () => {
    assert.throws(
        () => normalizeRepositoryTree(
            {
                tree: null
            },
            "main"
        ),
        { status: 502 }
    );
});

test("deduplicates repository file paths", () => {
    const result = normalizeRepositoryTree(
        {
            ...rawTree,
            tree: [
                ...rawTree.tree,
                rawTree.tree[1]
            ]
        },
        "main"
    );

    assert.equal(result.fileCount, 3);
});

// =========================================
// EVIDENCE RETRIEVAL TESTS
// =========================================

test("retrieves complete GitHub evidence", async () => {
    const client = createMockClient();

    const result = await retrieve(client);

    assert.equal(result.issue.number, 42);

    assert.equal(
        result.repository.language,
        "JavaScript"
    );

    assert.equal(
        result.repositoryTree.fileCount,
        3
    );

    assert.equal(
        result.evidence.issueAvailable,
        true
    );

    assert.equal(
        result.evidence.repositoryAvailable,
        true
    );

    assert.equal(
        result.evidence.repositoryTreeComplete,
        true
    );

    assert.equal(client.calls.length, 3);
});

test("uses recursive tree retrieval", async () => {
    const client = createMockClient();

    await retrieve(client);

    const treeCall = client.calls.find(
        call =>
            call.endpoint?.includes("/git/trees/")
    );

    assert.equal(
        treeCall.endpoint,
        "/repos/example/frontend-app/git/trees/main"
    );

    assert.equal(treeCall.params.recursive, 1);
});

test("continues when repository metadata is unavailable", async () => {
    const client = createMockClient({
        repositoryError: mockError(
            "GITHUB_UNAVAILABLE",
            503
        )
    });

    const result = await retrieve(client);

    assert.equal(result.issue.number, 42);
    assert.equal(result.repository, null);

    assert.equal(
        result.evidence.repositoryAvailable,
        false
    );

    assert.equal(
        result.repositoryTree.available,
        false
    );

    assert.ok(result.evidence.limitations.length > 0);

    assert.equal(client.calls.length, 2);
});

test("continues when repository tree retrieval fails", async () => {
    const client = createMockClient({
        treeError: mockError(
            "GITHUB_UNAVAILABLE",
            503
        )
    });

    const result = await retrieve(client);

    assert.equal(
        result.evidence.repositoryAvailable,
        true
    );

    assert.equal(
        result.repositoryTree.available,
        false
    );

    assert.deepEqual(
        result.repositoryTree.files,
        []
    );
});

test("propagates mandatory issue retrieval failures", async () => {
    const client = createMockClient({
        issueError: mockError(
            "GITHUB_NOT_FOUND",
            404
        )
    });

    await assert.rejects(
        () => retrieve(client),
        { status: 404 }
    );

    assert.equal(client.calls.length, 1);
});

test("propagates issue rate limit errors", async () => {
    const client = createMockClient({
        issueError: mockError(
            "GITHUB_RATE_LIMIT",
            429
        )
    });

    await assert.rejects(
        () => retrieve(client),
        { status: 429 }
    );
});

test("records optional tree rate limit failures", async () => {
    const client = createMockClient({
        treeError: mockError(
            "GITHUB_RATE_LIMIT",
            429
        )
    });

    const result = await retrieve(client);

    assert.equal(
        result.repositoryTree.error.status,
        429
    );

    assert.equal(
        result.repositoryTree.available,
        false
    );
});

test("records missing issue description as a limitation", async () => {
    const client = createMockClient({
        issue: {
            ...rawIssue,
            body: null
        }
    });

    const result = await retrieve(client);

    assert.equal(
        result.evidence.descriptionAvailable,
        false
    );

    assert.ok(
        result.evidence.limitations.includes(
            "The issue has no usable description."
        )
    );
});

test("does not request a tree without a default branch", async () => {
    const client = createMockClient({
        repository: {
            ...rawRepository,
            default_branch: null
        }
    });

    const result = await retrieve(client);

    assert.equal(
        result.repositoryTree.available,
        false
    );

    assert.equal(client.calls.length, 2);
});

test("preserves incomplete repository tree evidence", async () => {
    const client = createMockClient({
        tree: {
            ...rawTree,
            truncated: true
        }
    });

    const result = await retrieve(client);

    assert.equal(
        result.evidence.repositoryTreeAvailable,
        true
    );

    assert.equal(
        result.evidence.repositoryTreeComplete,
        false
    );
});
