
import test from "node:test";
import assert from "node:assert/strict";

import {
    ANALYSIS_METHOD,
    REPORT_VERSION,
    validateUserId,
    collectLimitations,
    buildIntelliAnalysisReport,
    analyzeIntelliIssue
} from "../../src/services/intelliAnalysisService.js";

function createEvidence() {
    return {
        issue: {
            number: 1,
            title: "Improve responsive CSS layout",
            description: "Update css/style.css",
            state: "open",
            assignees: [],
            labels: ["enhancement"]
        },

        repository: {
            name: "example",
            fullName: "developer/example",
            archived: false,
            language: "CSS",
            defaultBranch: "main"
        },

        repositoryTree: {
            available: true,
            truncated: false,

            files: [
                {
                    path: "css/style.css",
                    verified: true
                }
            ]
        },

        cacheStatus: "BYPASS",

        limitations: [
            "Evidence limitation"
        ]
    };
}

function createProfile() {
    return {
        user_id: "test-user",
        languages: ["CSS", "JavaScript"],
        experience: "Beginner",
        preferred_difficulty: "Intermediate",
        weekly_hours: 7,
        already_contributed: false
    };
}

function createOptions() {
    return {
        loadProfile: async () => createProfile(),

        loadEvidence: async () => createEvidence(),

        skillAnalyzer: () => ({
            assessmentStatus: "available",

            profile: {
                listedSkills: ["CSS", "JavaScript"],
                experienceLevel: "Beginner"
            },

            requiredSkills: [
                { skill: "CSS" }
            ],

            matchedSkills: [
                {
                    skill: "CSS",
                    knowledgeStatus: "listed-in-profile"
                }
            ],

            partiallyMatchedSkills: [],
            missingSkills: [],

            limitations: [
                "Skill limitation"
            ]
        }),

        difficultyAnalyzer: () => ({
            assessmentStatus: "available",
            estimatedDifficulty: "Beginner",

            limitations: [
                "Difficulty limitation"
            ]
        }),

        fileAnalyzer: () => ({
            verifiedFiles: [
                {
                    path: "css/style.css",
                    reason: "Explicit issue reference"
                }
            ],

            limitations: [
                "File limitation"
            ]
        }),

        learningAnalyzer: () => ({
            status: "available",
            preparationSteps: [],

            limitations: [
                "Learning limitation"
            ]
        })
    };
}

async function createReport(options = createOptions()) {
    return buildIntelliAnalysisReport(
        createEvidence(),
        createProfile(),
        options
    );
}

test("valid user ID is normalized", () => {
    assert.equal(
        validateUserId(" test-user "),
        "test-user"
    );
});

test("empty user ID is rejected", () => {
    assert.throws(
        () => validateUserId(""),
        error =>
            error.code === "INVALID_USER_ID" &&
            error.status === 400
    );
});

test("non-string user ID is rejected", () => {
    assert.throws(
        () => validateUserId(123),
        error => error.code === "INVALID_USER_ID"
    );
});

test("report includes deterministic analysis method", async () => {
    const result = await createReport();

    assert.equal(result.analysisMethod, ANALYSIS_METHOD);
});

test("report includes schema version", async () => {
    const result = await createReport();

    assert.equal(result.reportVersion, REPORT_VERSION);
});

test("report contains all analysis sections", async () => {
    const result = await createReport();

    for (const key of [
        "skillAnalysis",
        "difficultyAnalysis",
        "relevantFiles",
        "learningRoadmap",
        "suggestedApproach",
        "recommendation"
    ]) {
        assert.ok(result[key], `Missing ${key}`);
    }
});

test("report preserves issue information", async () => {
    const result = await createReport();

    assert.equal(result.issue.number, 1);
    assert.equal(result.issue.state, "open");
    assert.equal(
        result.issue.title,
        "Improve responsive CSS layout"
    );
});

test("report preserves repository information", async () => {
    const result = await createReport();

    assert.equal(
        result.repository.fullName,
        "developer/example"
    );

    assert.equal(result.repository.archived, false);
});

test("report includes personalized profile summary", async () => {
    const result = await createReport();

    assert.deepEqual(
        result.profile.listedSkills,
        ["CSS", "JavaScript"]
    );

    assert.equal(result.profile.experienceLevel, "Beginner");
    assert.equal(result.profile.weeklyHours, 7);
});

test("report excludes raw database profile identifiers", async () => {
    const result = await createReport();

    assert.equal(result.profile.user_id, undefined);
    assert.equal(result.profile.id, undefined);
});

test("report contains final recommendation", async () => {
    const result = await createReport();

    assert.equal(
        result.recommendation.status,
        "recommended"
    );
});

test("report contains ordered contribution approach", async () => {
    const result = await createReport();

    assert.ok(result.suggestedApproach.steps.length > 0);

    assert.equal(
        result.suggestedApproach.steps[0].order,
        1
    );
});

test("limitations are collected from all analysis sections", async () => {
    const result = await createReport();

    for (const limitation of [
        "Evidence limitation",
        "Skill limitation",
        "Difficulty limitation",
        "File limitation",
        "Learning limitation"
    ]) {
        assert.ok(
            result.limitations.includes(limitation)
        );
    }
});

test("duplicate limitations are removed", () => {
    assert.deepEqual(
        collectLimitations(
            { limitations: ["A", "B"] },
            { limitations: ["A", "C"] }
        ),
        ["A", "B", "C"]
    );
});

test("invalid limitations are ignored", () => {
    assert.deepEqual(
        collectLimitations(
            null,
            { limitations: [null, 123, "", "Valid"] }
        ),
        ["Valid"]
    );
});

test("repository tree metadata is preserved", async () => {
    const result = await createReport();

    assert.equal(
        result.evidence.repositoryTreeAvailable,
        true
    );

    assert.equal(
        result.evidence.repositoryTreeTruncated,
        false
    );

    assert.equal(result.evidence.cacheStatus, "BYPASS");
});

test("truncated repository tree is preserved", async () => {
    const evidence = createEvidence();

    evidence.repositoryTree.truncated = true;

    const result = await buildIntelliAnalysisReport(
        evidence,
        createProfile(),
        createOptions()
    );

    assert.equal(
        result.evidence.repositoryTreeTruncated,
        true
    );
});

test("closed issue is rejected with HTTP 409", async () => {
    await assert.rejects(
        () => buildIntelliAnalysisReport(
            {
                issue: {
                    state: "closed"
                }
            },
            {}
        ),
        {
            code: "ISSUE_CLOSED",
            status: 409
        }
    );
});

test("archived repository produces negative recommendation", async () => {
    const evidence = createEvidence();

    evidence.repository.archived = true;

    const result = await buildIntelliAnalysisReport(
        evidence,
        createProfile(),
        createOptions()
    );

    assert.equal(
        result.recommendation.status,
        "not-recommended-currently"
    );
});

test("insufficient difficulty evidence is propagated", async () => {
    const options = createOptions();

    options.difficultyAnalyzer = () => ({
        assessmentStatus: "insufficient-evidence"
    });

    const result = await createReport(options);

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );
});

test("invalid evidence is rejected", async () => {
    await assert.rejects(
        () => buildIntelliAnalysisReport(
            null,
            createProfile(),
            createOptions()
        ),
        error =>
            error.code === "INVALID_ANALYSIS_SECTION"
    );
});

test("invalid profile is rejected", async () => {
    await assert.rejects(
        () => buildIntelliAnalysisReport(
            createEvidence(),
            null,
            createOptions()
        ),
        error =>
            error.code === "INVALID_ANALYSIS_SECTION"
    );
});

test("invalid analysis section is rejected", async () => {
    const options = createOptions();

    options.skillAnalyzer = () => null;

    await assert.rejects(
        () => createReport(options),
        error =>
            error.code === "INVALID_ANALYSIS_SECTION"
    );
});

test("saved profile is loaded exactly once", async () => {
    const options = createOptions();

    let calls = 0;

    options.loadProfile = async userId => {
        calls++;

        assert.equal(userId, "test-user");

        return createProfile();
    };

    await analyzeIntelliIssue(
        "test-user",
        "developer",
        "example",
        1,
        options
    );

    assert.equal(calls, 1);
});

test("GitHub evidence is loaded exactly once", async () => {
    const options = createOptions();

    let calls = 0;

    options.loadEvidence = async (
        owner,
        repo,
        number
    ) => {
        calls++;

        assert.equal(owner, "developer");
        assert.equal(repo, "example");
        assert.equal(number, 1);

        return createEvidence();
    };

    await analyzeIntelliIssue(
        "test-user",
        "developer",
        "example",
        1,
        options
    );

    assert.equal(calls, 1);
});

test("missing profile prevents GitHub requests", async () => {
    const options = createOptions();

    options.loadProfile = async () => null;

    let calls = 0;

    options.loadEvidence = async () => {
        calls++;
        return createEvidence();
    };

    await assert.rejects(
        () => analyzeIntelliIssue(
            "test-user",
            "developer",
            "example",
            1,
            options
        ),
        error =>
            error.code === "PROFILE_NOT_FOUND" &&
            error.status === 404
    );

    assert.equal(calls, 0);
});

test("GitHub errors propagate without fabricated reports", async () => {
    const options = createOptions();

    const error = new Error("GitHub unavailable");

    error.code = "GITHUB_UNAVAILABLE";
    error.status = 503;

    options.loadEvidence = async () => {
        throw error;
    };

    await assert.rejects(
        () => analyzeIntelliIssue(
            "test-user",
            "developer",
            "example",
            1,
            options
        ),
        received => received === error
    );
});

test("database errors propagate", async () => {
    const options = createOptions();

    const error = new Error("Database unavailable");

    options.loadProfile = async () => {
        throw error;
    };

    await assert.rejects(
        () => analyzeIntelliIssue(
            "test-user",
            "developer",
            "example",
            1,
            options
        ),
        received => received === error
    );
});

test("analysis services execute in dependency order", async () => {
    const options = createOptions();

    const calls = [];

    for (const name of [
        "skillAnalyzer",
        "difficultyAnalyzer",
        "fileAnalyzer",
        "learningAnalyzer"
    ]) {
        const original = options[name];

        options[name] = (...args) => {
            calls.push(name);

            return original(...args);
        };
    }

    await createReport(options);

    assert.deepEqual(calls, [
        "skillAnalyzer",
        "difficultyAnalyzer",
        "fileAnalyzer",
        "learningAnalyzer"
    ]);
});

test("async analysis dependencies are supported", async () => {
    const options = createOptions();

    const original = options.learningAnalyzer;

    options.learningAnalyzer = async (...args) =>
        original(...args);

    const result = await createReport(options);

    assert.ok(result.learningRoadmap);
});

test("report generation does not mutate original inputs", async () => {
    const evidence = createEvidence();
    const profile = createProfile();

    const originalEvidence = structuredClone(evidence);
    const originalProfile = structuredClone(profile);

    await buildIntelliAnalysisReport(
        evidence,
        profile,
        createOptions()
    );

    assert.deepEqual(evidence, originalEvidence);
    assert.deepEqual(profile, originalProfile);
});

test("identical evidence produces deterministic reports", async () => {
    assert.deepEqual(
        await createReport(),
        await createReport()
    );
});

test("report is JSON serializable", async () => {
    const result = await createReport();

    assert.deepEqual(
        JSON.parse(JSON.stringify(result)),
        result
    );
});

test("report explicitly identifies non-AI generation", async () => {
    const result = await createReport();

    assert.ok(
        result.limitations.some(
            item => item.includes(
                "not generated by an AI language model"
            )
        )
    );
});

test("report does not replace the Contribution Fit Score", async () => {
    const result = await createReport();

    assert.equal(result.fitScore, undefined);
    assert.equal(result.contributionFitScore, undefined);
});
