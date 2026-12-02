
import test from "node:test";
import assert from "node:assert/strict";

import {
    RECOMMENDATION_STATUS,
    assessContributionAvailability,
    assessProfileReadiness,
    generateSuitabilityRecommendation,
    generateContributionApproach,
    generateAnalysisRecommendation
} from "../../src/services/analysisRecommendationService.js";

function createContext() {
    return {
        evidence: {
            issue: {
                number: 1,
                title: "Improve responsive CSS layout",
                state: "open",
                assignees: []
            },
            repository: {
                archived: false,
                language: "CSS"
            }
        },

        profile: {
            languages: ["CSS", "JavaScript"],
            experience: "Beginner",
            preferred_difficulty: "Intermediate",
            weekly_hours: 7
        },

        skillAnalysis: {
            assessmentStatus: "available",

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
            missingSkills: []
        },

        difficultyAnalysis: {
            assessmentStatus: "available",
            estimatedDifficulty: "Beginner"
        },

        relevantFiles: {
            verifiedFiles: [
                {
                    path: "css/style.css",
                    reason: "Explicit issue reference"
                },
                {
                    path: "tests/layout.test.js",
                    reason: "Potential layout test"
                },
                {
                    path: "README.md",
                    reason: "Development instructions"
                }
            ]
        },

        learningRoadmap: {
            status: "available"
        }
    };
}

test("recommends an available matching issue", () => {
    const result = generateSuitabilityRecommendation(
        createContext()
    );

    assert.equal(
        result.status,
        RECOMMENDATION_STATUS.RECOMMENDED
    );
});

test("closed issue overrides a strong skill match", () => {
    const context = createContext();

    context.evidence.issue.state = "closed";

    const result =
        generateSuitabilityRecommendation(context);

    assert.equal(
        result.status,
        RECOMMENDATION_STATUS.NOT_RECOMMENDED
    );

    assert.ok(
        result.availability.blockers.some(
            item => item.code === "ISSUE_CLOSED"
        )
    );
});

test("archived repository blocks recommendation", () => {
    const context = createContext();

    context.evidence.repository.archived = true;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.NOT_RECOMMENDED
    );
});

test("disabled repository blocks recommendation", () => {
    const context = createContext();

    context.evidence.repository.disabled = true;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.NOT_RECOMMENDED
    );
});

test("multiple confirmed blockers are preserved", () => {
    const context = createContext();

    context.evidence.issue.state = "closed";
    context.evidence.repository.archived = true;

    const result =
        assessContributionAvailability(context.evidence);

    assert.equal(result.blockers.length, 2);
    assert.equal(result.canProceed, false);
});

test("existing assignment requires coordination", () => {
    const context = createContext();

    context.evidence.issue.assignees = [
        { login: "contributor" }
    ];

    const result =
        generateSuitabilityRecommendation(context);

    assert.equal(
        result.status,
        RECOMMENDATION_STATUS.PREPARATION
    );

    assert.equal(result.availability.assigned, true);

    assert.ok(
        result.availability.warnings.some(
            item => item.code === "ISSUE_ASSIGNED"
        )
    );
});

test("single assignee is recognized", () => {
    const context = createContext();

    context.evidence.issue.assignee = {
        login: "contributor"
    };

    assert.equal(
        assessContributionAvailability(
            context.evidence
        ).assigned,
        true
    );
});

test("unknown issue state produces insufficient evidence", () => {
    const context = createContext();

    delete context.evidence.issue.state;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("unknown archive status is not assumed false", () => {
    const context = createContext();

    delete context.evidence.repository.archived;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("empty skill evidence produces insufficient evidence", () => {
    const context = createContext();

    context.skillAnalysis.matchedSkills = [];
    context.skillAnalysis.requiredSkills = [];

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("explicitly insufficient skill assessment is respected", () => {
    const context = createContext();

    context.skillAnalysis.assessmentStatus =
        "insufficient-evidence";

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("unknown difficulty produces insufficient evidence", () => {
    const context = createContext();

    context.difficultyAnalysis.estimatedDifficulty = null;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("insufficient difficulty status overrides a level", () => {
    const context = createContext();

    context.difficultyAnalysis.assessmentStatus =
        "insufficient-evidence";

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("unknown developer experience is handled", () => {
    const context = createContext();

    delete context.profile.experience;

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("partially matched skills require preparation", () => {
    const context = createContext();

    context.skillAnalysis.partiallyMatchedSkills.push({
        skill: "Responsive Design",
        knowledgeStatus: "related-skill-listed"
    });

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.PREPARATION
    );
});

test("unlisted skills require verification rather than assumed ignorance", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills.push({
        skill: "HTML",
        knowledgeStatus: "not-listed"
    });

    const result =
        generateSuitabilityRecommendation(context);

    assert.equal(
        result.status,
        RECOMMENDATION_STATUS.PREPARATION
    );

    assert.equal(result.readiness.unlistedCount, 1);
    assert.equal(result.readiness.explicitlyUnknownCount, 0);

    assert.ok(
        result.reasons.some(
            reason => reason.includes(
                "actual knowledge level is unknown"
            )
        )
    );
});

test("advanced difficulty is challenging for a beginner", () => {
    const context = createContext();

    context.difficultyAnalysis.estimatedDifficulty =
        "Advanced";

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.CHALLENGING
    );
});

test("intermediate difficulty may require preparation", () => {
    const context = createContext();

    context.difficultyAnalysis.estimatedDifficulty =
        "Intermediate";

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.PREPARATION
    );
});

test("difficulty and substantial skill gaps produce challenging status", () => {
    const context = createContext();

    context.difficultyAnalysis.estimatedDifficulty =
        "Intermediate";

    context.skillAnalysis.missingSkills = [
        {
            skill: "HTML",
            knowledgeStatus: "not-listed"
        },
        {
            skill: "Accessibility",
            knowledgeStatus: "not-listed"
        }
    ];

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.CHALLENGING
    );
});

test("multiple confirmed knowledge gaps produce challenging status", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills = [
        {
            skill: "HTML",
            knowledgeStatus: "self-reported-not-known"
        },
        {
            skill: "Git",
            knowledgeStatus: "self-reported-not-known"
        }
    ];

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.CHALLENGING
    );
});

test("difficulty preference is considered separately", () => {
    const context = createContext();

    context.profile.experience = "Advanced";
    context.profile.preferred_difficulty = "Beginner";

    context.difficultyAnalysis.estimatedDifficulty =
        "Intermediate";

    const result =
        generateSuitabilityRecommendation(context);

    assert.equal(result.readiness.experienceGap, 0);
    assert.equal(result.readiness.preferenceGap, 1);

    assert.equal(
        result.status,
        RECOMMENDATION_STATUS.PREPARATION
    );
});

test("difficulty synonyms are supported", () => {
    const context = createContext();

    context.difficultyAnalysis.estimatedDifficulty = "Easy";

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.RECOMMENDED
    );
});

test("profile readiness percentages are calculated", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills.push({
        skill: "HTML",
        knowledgeStatus: "not-listed"
    });

    const result = assessProfileReadiness(
        context.skillAnalysis,
        context.difficultyAnalysis,
        context.profile
    );

    assert.equal(result.totalRequiredSkills, 2);
    assert.equal(result.matchedPercentage, 50);
    assert.equal(result.missingPercentage, 50);
});

test("contribution approach contains sequential steps", () => {
    const result =
        generateContributionApproach(createContext());

    assert.equal(result.status, "available");

    assert.deepEqual(
        result.steps.map(step => step.order),
        result.steps.map((_, index) => index + 1)
    );
});

test("approach includes implementation strategy", () => {
    const result =
        generateContributionApproach(createContext());

    assert.ok(result.implementationStrategy.length > 0);
    assert.ok(
        result.steps.some(
            step => step.phase === "implementation"
        )
    );
});

test("approach includes testing strategy", () => {
    const result =
        generateContributionApproach(createContext());

    assert.ok(result.testingStrategy.length > 0);

    assert.ok(
        result.steps.some(
            step => step.phase === "testing"
        )
    );
});

test("verified source paths are included", () => {
    const result =
        generateContributionApproach(createContext());

    assert.ok(
        result.referencedFiles.some(
            file => file.path === "css/style.css"
        )
    );
});

test("verified test paths guide testing", () => {
    const result =
        generateContributionApproach(createContext());

    assert.ok(
        result.testingStrategy.some(
            step => step.includes("tests/layout.test.js")
        )
    );
});

test("verified documentation guides setup", () => {
    const result =
        generateContributionApproach(createContext());

    const setup = result.steps.find(
        step => step.phase === "setup"
    );

    assert.ok(
        setup.actions.some(
            action => action.includes("README.md")
        )
    );
});

test("CSS requirements produce relevant layout checks", () => {
    const result =
        generateContributionApproach(createContext());

    assert.ok(
        result.testingStrategy.some(
            item => item.includes("viewport")
        )
    );
});

test("missing skills produce a preparation phase", () => {
    const context = createContext();

    context.skillAnalysis.missingSkills.push({
        skill: "HTML",
        knowledgeStatus: "not-listed"
    });

    const result =
        generateContributionApproach(context);

    assert.ok(
        result.steps.some(
            step => step.phase === "preparation"
        )
    );
});

test("assignment produces a coordination prerequisite", () => {
    const context = createContext();

    context.evidence.issue.assignees = [
        { login: "developer" }
    ];

    const result =
        generateContributionApproach(context);

    assert.ok(
        result.prerequisites.some(
            item => item.code === "COORDINATE_ASSIGNMENT"
        )
    );
});

test("blocked issue does not receive implementation instructions", () => {
    const context = createContext();

    context.evidence.issue.state = "closed";

    const result =
        generateContributionApproach(context);

    assert.equal(result.status, "blocked");
    assert.deepEqual(result.implementationStrategy, []);
    assert.deepEqual(result.testingStrategy, []);
});

test("insufficient evidence receives verification guidance", () => {
    const context = createContext();

    context.difficultyAnalysis = {};

    const result =
        generateContributionApproach(context);

    assert.equal(
        result.status,
        "verification-required"
    );

    assert.deepEqual(result.implementationStrategy, []);
});

test("unverified paths are not promoted to verified references", () => {
    const context = createContext();

    context.relevantFiles = {
        verifiedFiles: [],
        unverifiedReferences: [
            { path: "nonexistent.js" }
        ]
    };

    const result =
        generateContributionApproach(context);

    assert.deepEqual(result.referencedFiles, []);

    assert.ok(
        result.potentialBlockers.some(
            blocker =>
                blocker.code === "NO_VERIFIED_FILE_GUIDANCE"
        )
    );
});

test("recommendation and approach are returned together", () => {
    const result =
        generateAnalysisRecommendation(createContext());

    assert.ok(result.recommendation);
    assert.ok(result.suggestedApproach);
});

test("recommendation generation does not mutate inputs", () => {
    const context = createContext();

    const original = structuredClone(context);

    generateAnalysisRecommendation(context);

    assert.deepEqual(context, original);
});

test("recommendation generation is deterministic", () => {
    const context = createContext();

    assert.deepEqual(
        generateAnalysisRecommendation(context),
        generateAnalysisRecommendation(context)
    );
});

test("empty context is handled conservatively", () => {
    const result = generateAnalysisRecommendation();

    assert.equal(
        result.recommendation.status,
        RECOMMENDATION_STATUS.INSUFFICIENT
    );
});

test("confirmed blockers override insufficient skill evidence", () => {
    const context = createContext();

    context.evidence.issue.state = "closed";
    context.skillAnalysis = {};
    context.difficultyAnalysis = {};

    assert.equal(
        generateSuitabilityRecommendation(context).status,
        RECOMMENDATION_STATUS.NOT_RECOMMENDED
    );
});
