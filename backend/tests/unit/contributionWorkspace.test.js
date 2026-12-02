import {
    test
} from "node:test";

import assert from "node:assert/strict";

import {
    estimateContributionEffort,
    buildRepositoryNavigation,
    buildInvestigationPrompts,
    buildContributionWorkspace
} from "../../src/services/contributionWorkspaceService.js";

function createContext() {
    return {
        evidence: {
            issue: {
                number: 42,
                title: "Fix CSS layout bug",
                description:
                    "Steps to reproduce: resize the page. Expected behavior: the layout remains stable."
            },

            repository: {
                fullName: "example/project",
                defaultBranch: "main"
            },

            comments: []
        },

        profile: {
            experience: "Beginner",
            weekly_hours: 7
        },

        skillAnalysis: {
            assessmentStatus: "available",

            matchedSkills: [
                { skill: "CSS" }
            ],

            partiallyMatchedSkills: [],

            missingSkills: []
        },

        difficultyAnalysis: {
            difficulty: "Beginner",

            evidenceAssessment: {
                status: "available",
                confidence: "moderate"
            }
        },

        relevantFiles: {
            explicitlyReferencedFiles: [
                {
                    path: "src/style.css",
                    verified: true
                }
            ],

            inferredRelevantFiles: [
                {
                    path: "src/layout.js",
                    verified: true
                }
            ],

            verifiedFiles: [
                {
                    path: "src/style.css",
                    verified: true
                },
                {
                    path: "src/layout.js",
                    verified: true
                }
            ]
        },

        recommendation: {
            status: "recommended",
            label: "Recommended",

            availability: {
                blockers: []
            }
        },

        suggestedApproach: {
            testingStrategy: [
                "Test different viewport sizes."
            ]
        }
    };
}

test("estimates effort against weekly availability", () => {
    const result = estimateContributionEffort(
        createContext()
    );

    assert.equal(result.status, "estimated");
    assert.equal(result.minHours, 1);
    assert.equal(result.maxHours, 3);
    assert.equal(result.weeklyHours, 7);
    assert.equal(result.availabilityStatus, "fits");
});

test("identifies a multi-week contribution", () => {
    const context = createContext();

    context.profile.weekly_hours = 1;

    context.difficultyAnalysis.difficulty =
        "Advanced";

    const result =
        estimateContributionEffort(context);

    assert.equal(
        result.availabilityStatus,
        "multi-week"
    );
});

test("handles zero weekly availability", () => {
    const context = createContext();

    context.profile.weekly_hours = 0;

    const result =
        estimateContributionEffort(context);

    assert.equal(
        result.availabilityStatus,
        "no-availability"
    );
});

test("does not invent effort for insufficient evidence", () => {
    const context = createContext();

    context.skillAnalysis.assessmentStatus =
        "insufficient-evidence";

    const result =
        estimateContributionEffort(context);

    assert.equal(
        result.status,
        "not-established"
    );

    assert.equal(result.minHours, null);
});

test("does not invent effort for low confidence", () => {
    const context = createContext();

    context.difficultyAnalysis
        .evidenceAssessment.confidence = "low";

    const result =
        estimateContributionEffort(context);

    assert.equal(
        result.status,
        "not-established"
    );
});

test("unlisted skills do not increase confirmed gap estimates", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills = [
        {
            skill: "HTML",
            knowledgeStatus: "not-listed"
        }
    ];

    const result =
        estimateContributionEffort(context);

    assert.equal(result.minHours, 1);
    assert.equal(result.maxHours, 3);
});

test("adds preparation time for confirmed knowledge gaps", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills = [
        {
            skill: "HTML",

            knowledgeStatus:
                "self-reported-not-known"
        }
    ];

    const result =
        estimateContributionEffort(context);

    assert.equal(result.minHours, 2);
    assert.equal(result.maxHours, 5);
});

test("separates explicit references from inferred targets", () => {
    const context = createContext();

    const result = buildRepositoryNavigation(
        context.evidence,
        context.relevantFiles
    );

    assert.equal(result.targets.length, 2);

    assert.equal(
        result.targets[0].relevance,
        "explicit"
    );

    assert.equal(
        result.targets[1].relevance,
        "inferred"
    );

    assert.equal(
        result.targets[0].url,
        "https://github.com/example/project/blob/main/src/style.css"
    );
});

test("does not create links for unverified paths", () => {
    const context = createContext();

    context.relevantFiles.verifiedFiles = [];

    const result = buildRepositoryNavigation(
        context.evidence,
        context.relevantFiles
    );

    assert.equal(result.targets.length, 0);

    assert.equal(
        result.repositoryUrl,
        "https://github.com/example/project"
    );
});

test("rejects unsafe repository paths", () => {
    const context = createContext();

    const unsafe = {
        path: "../private.txt",
        verified: true
    };

    context.relevantFiles = {
        explicitlyReferencedFiles: [unsafe],
        verifiedFiles: [unsafe]
    };

    const result = buildRepositoryNavigation(
        context.evidence,
        context.relevantFiles
    );

    assert.equal(result.targets.length, 0);
});

test("creates investigation prompts for sparse bug reports", () => {
    const context = createContext();

    context.evidence.issue.description =
        "The page layout is broken.";

    context.relevantFiles
        .explicitlyReferencedFiles = [];

    const result =
        buildInvestigationPrompts(context);

    assert.ok(
        result.prompts.some(
            item => item.id === "reproduction"
        )
    );

    assert.ok(
        result.prompts.some(
            item => item.id === "expected-behavior"
        )
    );

    assert.ok(result.question.includes("Hi!"));
});

test("does not request reproduction instructions already detected", () => {
    const result = buildInvestigationPrompts(
        createContext()
    );

    assert.equal(
        result.prompts.some(
            item => item.id === "reproduction"
        ),
        false
    );
});

test("does not require a stack trace for a normal layout issue", () => {
    const result = buildInvestigationPrompts(
        createContext()
    );

    assert.equal(
        result.prompts.some(
            item => item.id === "error-details"
        ),
        false
    );
});

test("creates an actionable four-step roadmap", () => {
    const result = buildContributionWorkspace(
        createContext()
    );

    assert.deepEqual(
        result.roadmap.map(step => step.id),

        [
            "understand",
            "inspect",
            "implement",
            "validate"
        ]
    );
});

test("uses investigation steps when evidence is insufficient", () => {
    const context = createContext();

    context.recommendation.status =
        "insufficient-evidence";

    const result =
        buildContributionWorkspace(context);

    assert.equal(
        result.roadmap[0].id,
        "clarify"
    );

    assert.equal(
        result.roadmap.some(
            step => step.id === "implement"
        ),
        false
    );
});

test("does not encourage implementation when contribution is blocked", () => {
    const context = createContext();

    context.recommendation.availability.blockers = [
        {
            code: "ARCHIVED_REPOSITORY",
            message: "Repository is archived."
        }
    ];

    const result =
        buildContributionWorkspace(context);

    assert.equal(
        result.effort.status,
        "not-established"
    );

    assert.equal(result.roadmap.length, 1);

    assert.equal(
        result.roadmap[0].id,
        "resolve-blockers"
    );
});