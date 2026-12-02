
import test from "node:test";
import assert from "node:assert/strict";

import {
    assessPersonalizedSkills
} from "../../src/services/personalizedSkillService.js";

import {
    buildIntelliAnalysisReport
} from "../../src/services/intelliAnalysisService.js";

function createEvidence(overrides = {}) {
    return {
        issue: {
            number: 101,
            state: "open",
            title: "Fix CSS layout and JavaScript interaction",
            body: [
                "Update css/style.css to fix the responsive layout.",
                "Update src/app.js to correct JavaScript click handling.",
                "Test the implementation across mobile screen sizes."
            ].join("\n"),
            labels: [
                { name: "bug" }
            ],
            ...overrides
        },

        repository: {
            name: "example-project",
            fullName: "example/example-project",
            language: "JavaScript",
            archived: false,
            defaultBranch: "main"
        },

        repositoryTree: {
            available: true,
            truncated: false,
            files: [
                "css/style.css",
                "src/app.js",
                "tests/layout.test.js",
                "README.md"
            ]
        },

        comments: [],
        limitations: []
    };
}

function createProfile(languages = [], experience = "Beginner") {
    return {
        languages,
        experience,
        interests: ["Frontend"],
        preferred_difficulty: "Intermediate",
        weekly_hours: 7,
        already_contributed: false
    };
}

test("same issue produces different skill matches for different profiles", async () => {
    const evidence = createEvidence();

    const frontendProfile = createProfile([
        "CSS",
        "JavaScript"
    ]);

    const unrelatedProfile = createProfile([
        "Java"
    ]);

    const frontendResult = await assessPersonalizedSkills(
        evidence,
        frontendProfile
    );

    const unrelatedResult = await assessPersonalizedSkills(
        evidence,
        unrelatedProfile
    );

    assert.ok(
        frontendResult.summary.totalRequiredSkills > 0
    );

    assert.equal(
        frontendResult.summary.totalRequiredSkills,
        unrelatedResult.summary.totalRequiredSkills
    );

    assert.ok(
        frontendResult.summary.matchedCount >
        unrelatedResult.summary.matchedCount
    );
});

test("analysis does not mutate the saved developer profile", async () => {
    const profile = createProfile([
        "CSS",
        "JavaScript"
    ]);

    const original = structuredClone(profile);

    await assessPersonalizedSkills(
        createEvidence(),
        profile
    );

    assert.deepEqual(profile, original);
});

test("unlisted skills are not automatically confirmed knowledge gaps", async () => {
    const result = await assessPersonalizedSkills(
        createEvidence(),
        createProfile(["Java"])
    );

    assert.ok(result.summary.missingCount > 0);

    assert.equal(
        result.summary.explicitlyUnknownCount,
        0
    );

    assert.ok(
        result.summary.unlistedCount > 0
    );
});

test("closed issues cannot generate a contribution report", async () => {
    await assert.rejects(
        () => buildIntelliAnalysisReport(
            createEvidence({
                state: "closed"
            }),
            createProfile(["CSS"])
        ),
        {
            code: "ISSUE_CLOSED",
            status: 409
        }
    );
});

test("confirmed blockers survive insufficient technical evidence", async () => {
    const recommendation = {
        status: "not-recommended",
        label: "Contribution unavailable",
        explanation: "The repository is archived.",
        availability: {
            blockers: [
                {
                    code: "REPOSITORY_ARCHIVED",
                    reason: "The repository is archived."
                }
            ]
        }
    };

    const report = await buildIntelliAnalysisReport(
        createEvidence(),
        createProfile(["CSS"]),
        {
            skillAnalyzer: () => ({
                assessmentStatus: "insufficient-evidence"
            }),

            difficultyAnalyzer: () => ({
                evidenceAssessment: {
                    status: "insufficient"
                }
            }),

            fileAnalyzer: () => ({}),

            learningAnalyzer: () => ({}),

            recommendationAnalyzer: () => ({
                recommendation,
                suggestedApproach: {}
            })
        }
    );

    assert.equal(
        report.recommendation.status,
        recommendation.status
    );

    assert.deepEqual(
        report.recommendation.availability.blockers,
        recommendation.availability.blockers
    );
});

test("insufficient evidence cannot produce a confident positive recommendation", async () => {
    const report = await buildIntelliAnalysisReport(
        createEvidence(),
        createProfile(["CSS"]),
        {
            skillAnalyzer: () => ({
                assessmentStatus: "insufficient-evidence"
            }),

            difficultyAnalyzer: () => ({
                evidenceAssessment: {
                    status: "insufficient"
                }
            }),

            fileAnalyzer: () => ({}),

            learningAnalyzer: () => ({}),

            recommendationAnalyzer: () => ({
                recommendation: {
                    status: "recommended",
                    label: "Recommended",
                    availability: {
                        blockers: []
                    }
                },

                suggestedApproach: {}
            })
        }
    );

    assert.equal(
        report.recommendation.status,
        "insufficient-evidence"
    );

    assert.equal(
        report.assessmentStatus,
        "insufficient-evidence"
    );
});
