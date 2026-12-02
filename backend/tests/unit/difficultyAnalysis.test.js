
import test from "node:test";
import assert from "node:assert/strict";

import {
    estimateDifficulty,
    DIFFICULTY_LEVELS
} from "../../src/services/difficultyService.js";

import {
    extractIssueSkills
} from "../../src/services/skillExtractionService.js";

import {
    calculateDifficultyMatch
} from "../../src/services/difficultyMatchingService.js";

import {
    normalizeDifficultyLevel,
    normalizeIssueEvidence,
    createEvidenceEntries,
    detectTechnicalChallenges,
    extractImplementationRequirements,
    compareDeveloperDifficulty,
    analyzeDifficultyAndChallenges,
    getPersonalizedDifficultyAnalysis
} from "../../src/services/difficultyAnalysisService.js";

// =============================================
// TEST FIXTURES
// =============================================

function createEvidence(
    title = "Improve responsive layout",
    description =
        "Update CSS media queries and fix horizontal overflow on mobile devices.",
    overrides = {}
) {
    return {
        issue: {
            title,
            description,
            labels: []
        },

        repository: {
            language: "CSS"
        },

        repositoryTree: {
            available: true,
            complete: true,
            files: []
        },

        evidence: {
            issueAvailable: true,
            limitations: []
        },

        ...overrides
    };
}

function createProfile(overrides = {}) {
    return {
        languages: ["CSS", "JavaScript"],
        experience: "Beginner",
        preferred_difficulty: "Intermediate",
        ...overrides
    };
}

function getChallenges(result) {
    return Object.values(
        result.technicalChallenges
    ).flatMap(group => group.items);
}

// =============================================
// NORMALIZATION
// =============================================

test("normalizes difficulty case and whitespace", () => {
    assert.equal(
        normalizeDifficultyLevel(" intermediate "),
        "Intermediate"
    );
});

test("normalizes transitional difficulty", () => {
    const expected = DIFFICULTY_LEVELS[1].name;

    assert.equal(
        normalizeDifficultyLevel(
            "Beginner -> Intermediate"
        ),
        expected
    );
});

test("rejects unsupported difficulty levels", () => {
    assert.equal(
        normalizeDifficultyLevel("Expert"),
        null
    );
});

test("handles missing difficulty level", () => {
    assert.equal(
        normalizeDifficultyLevel(null),
        null
    );
});

test("normalizes issue body into description", () => {
    const result = normalizeIssueEvidence({
        issue: {
            title: "Fix CSS",
            body: "Update responsive styles."
        }
    });

    assert.equal(
        result.description,
        "Update responsive styles."
    );
});

test("normalizes GitHub label objects", () => {
    const result = normalizeIssueEvidence({
        issue: {
            title: "Fix bug",
            labels: [
                "bug",
                { name: "good first issue" },
                null
            ]
        }
    });

    assert.deepEqual(
        result.labels,
        ["bug", "good first issue"]
    );
});

test("handles malformed issue evidence", () => {
    assert.deepEqual(
        normalizeIssueEvidence(null),
        {
            title: "",
            description: "",
            labels: []
        }
    );
});

// =============================================
// EXISTING DIFFICULTY ENGINE REUSE
// =============================================

test("reuses existing difficulty score without modification", () => {
    const evidence = createEvidence();

    const issue =
        normalizeIssueEvidence(evidence);

    const expected = estimateDifficulty(
        issue,
        extractIssueSkills(issue)
    );

    const actual =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.equal(
        actual.difficultyScore,
        expected.difficultyScore
    );

    assert.equal(
        actual.difficulty,
        expected.difficulty
    );

    assert.deepEqual(
        actual.breakdown,
        expected.breakdown
    );
});

test("preserves existing difficulty reasons", () => {
    const evidence = createEvidence();

    const issue =
        normalizeIssueEvidence(evidence);

    const expected = estimateDifficulty(
        issue,
        extractIssueSkills(issue)
    );

    const result =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.deepEqual(
        result.reasons,
        expected.reasons
    );
});

test("preserves existing difficulty signals", () => {
    const evidence = createEvidence();

    const issue =
        normalizeIssueEvidence(evidence);

    const expected = estimateDifficulty(
        issue,
        extractIssueSkills(issue)
    );

    const result =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.deepEqual(
        result.signals,
        expected.signals
    );
});

test("simple documented typo remains Beginner", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix documentation typo",
                "Correct a spelling mistake."
            ),
            createProfile()
        );

    assert.equal(
        result.assessmentStatus,
        "available"
    );

    assert.equal(
        result.difficulty,
        "Beginner"
    );
});

test("difficulty score remains within valid range", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Implement architecture",
                "Implement concurrency, authentication, database schema migration, dependency upgrade and integration tests."
            ),
            createProfile()
        );

    assert.ok(
        result.difficultyScore >= 0 &&
        result.difficultyScore <= 100
    );
});

// =============================================
// TECHNICAL COMPLEXITY
// =============================================

test("detects architecture challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Refactor architecture",
                "Update the existing application architecture."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "architecture"
        )
    );
});

test("detects concurrency challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix concurrency",
                "Resolve race conditions during asynchronous processing."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "concurrency"
        )
    );
});

test("detects security challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve authentication",
                "Update authorization and access control checks."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "security"
        )
    );
});

test("detects database challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update database",
                "Implement a database schema migration."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "database"
        )
    );
});

test("detects performance challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve performance",
                "Use requestAnimationFrame for performance optimization."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "performance"
        )
    );
});

// =============================================
// IMPLEMENTATION CHALLENGES
// =============================================

test("detects responsive layout requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "responsive-layout"
        )
    );
});

test("detects interactive behavior challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve animations",
                "Update event handling and pointermove interactions."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "interaction"
        )
    );
});

test("detects accessibility challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve accessibility",
                "Support keyboard navigation and reduced motion."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "accessibility"
        )
    );
});

test("detects API integration challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update API endpoints",
                "Implement REST API responses and validation."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "api-integration"
        )
    );
});

test("detects cross-file changes", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update application",
                "Modify multiple files and multiple components."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "cross-file"
        )
    );
});

// =============================================
// DEBUGGING CHALLENGES
// =============================================

test("detects bug reproduction challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix application crash",
                "Reproduce the crash and investigate the stack trace."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "debugging"
        )
    );
});

test("detects browser debugging challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix layout",
                "Resolve horizontal overflow and layout shift."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "browser-debugging"
        )
    );
});

test("detects error handling challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve reliability",
                "Handle network failures and invalid inputs."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "error-handling"
        )
    );
});

// =============================================
// TESTING CHALLENGES
// =============================================

test("detects unit testing requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve testing",
                "Add unit tests and improve test coverage."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "unit-testing"
        )
    );
});

test("detects integration testing requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Verify integration",
                "Add integration tests and e2e tests."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "integration-testing"
        )
    );
});

test("detects regression testing requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update implementation",
                "Add regression tests for existing behavior."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "regression-testing"
        )
    );
});

test("detects acceptance validation requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve interface",
                "Verify the acceptance criteria through manual testing."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "manual-validation"
        )
    );
});

// =============================================
// DEPENDENCY CHALLENGES
// =============================================

test("detects dependency upgrade challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update dependencies",
                "Perform a dependency upgrade and validate behavior."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "dependency-management"
        )
    );
});

test("detects breaking change challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Upgrade application",
                "Handle breaking changes after the major version upgrade."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "breaking-changes"
        )
    );
});

test("detects environment challenges", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Update configuration",
                "Configure environment variables and build configuration."
            ),
            createProfile()
        );

    assert.ok(
        getChallenges(result).some(
            item => item.id === "environment"
        )
    );
});

// =============================================
// EVIDENCE INTEGRITY
// =============================================

test("every detected challenge has issue evidence", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.ok(
        getChallenges(result).every(
            item => item.evidence.length > 0
        )
    );
});

test("challenge evidence preserves original text", () => {
    const issue = normalizeIssueEvidence(
        createEvidence()
    );

    const challenges =
        detectTechnicalChallenges(
            createEvidenceEntries(issue)
        );

    assert.ok(
        challenges.some(challenge =>
            challenge.evidence.some(
                item =>
                    issue.description.includes(
                        item.excerpt
                    )
            )
        )
    );
});

test("does not duplicate challenge categories by repeated wording", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix responsive layout",
                "Update responsive CSS. Responsive behavior must improve."
            ),
            createProfile()
        );

    assert.equal(
        getChallenges(result).filter(
            item => item.id === "responsive-layout"
        ).length,
        1
    );
});

test("excludes out-of-scope challenge evidence", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix CSS",
                [
                    "## Out of Scope",
                    "Docker and database schema changes.",
                    "## Requirements",
                    "Update responsive CSS."
                ].join("\n")
            ),
            createProfile()
        );

    const challenges = getChallenges(result);

    assert.ok(
        !challenges.some(
            item => item.id === "environment"
        )
    );

    assert.ok(
        !challenges.some(
            item => item.id === "database"
        )
    );
});

test("ignores clearly negative challenge statements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Fix CSS",
                [
                    "Update responsive CSS.",
                    "No dependency upgrade is required."
                ].join("\n")
            ),
            createProfile()
        );

    assert.ok(
        !getChallenges(result).some(
            item =>
                item.id === "dependency-management"
        )
    );
});

test("repository file names alone do not establish challenges", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.files = [
        { path: "Dockerfile", verified: true },
        { path: "package.json", verified: true }
    ];

    const result =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.equal(
        result.technicalChallenges.dependencies.status,
        "not-established"
    );
});

test("undetected challenges are not described as absent", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.equal(
        result.technicalChallenges.dependencies.status,
        "not-established"
    );

    assert.match(
        result.technicalChallenges.dependencies.explanation,
        /no specific challenge was established/i
    );
});

// =============================================
// IMPLEMENTATION REQUIREMENTS
// =============================================

test("extracts implementation actions", () => {
    const issue = normalizeIssueEvidence(
        createEvidence(
            "Improve application",
            "Update CSS and implement responsive behavior."
        )
    );

    const requirements =
        extractImplementationRequirements(
            createEvidenceEntries(issue)
        );

    assert.equal(requirements.length, 1);

    assert.equal(
        requirements[0].status,
        "candidate-requirement"
    );
});

test("preserves requirement section information", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve interface",
                "## Acceptance Criteria\n- Update responsive CSS."
            ),
            createProfile()
        );

    assert.equal(
        result.implementationRequirements[0].section,
        "Acceptance Criteria"
    );
});

test("deduplicates repeated requirements", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(
                "Improve layout",
                "Update responsive CSS.\nUpdate responsive CSS."
            ),
            createProfile()
        );

    assert.equal(
        result.implementationRequirements.length,
        1
    );
});

// =============================================
// INSUFFICIENT EVIDENCE
// =============================================

test("empty description does not produce Beginner estimate", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence("Fix bug", ""),
            createProfile()
        );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(result.difficulty, null);
    assert.equal(result.difficultyScore, null);
});

test("vague description produces insufficient evidence", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence("Fix issue", "Details later"),
            createProfile()
        );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );
});

test("missing issue evidence produces unknown difficulty", () => {
    const result =
        analyzeDifficultyAndChallenges(
            null,
            createProfile()
        );

    assert.equal(result.difficulty, null);
    assert.equal(result.breakdown, null);
});

test("labels alone cannot establish difficulty", () => {
    const evidence =
        createEvidence("Fix issue", "");

    evidence.issue.labels = [
        "good first issue",
        "easy"
    ];

    const result =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );
});

test("unknown difficulty does not produce a personalized comparison", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence("Fix issue", ""),
            createProfile()
        );

    assert.equal(
        result.developerComparison
            .experienceComparison.status,
        "unknown"
    );

    assert.equal(
        result.developerComparison
            .preferenceComparison.status,
        "unknown"
    );
});

test("sufficient evidence has bounded confidence", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.ok(
        ["low", "moderate"].includes(
            result.evidenceAssessment.confidence
        )
    );
});

// =============================================
// PERSONALIZED COMPARISON
// =============================================

test("identifies difficulty above developer experience", () => {
    const result = compareDeveloperDifficulty(
        "Intermediate",
        createProfile()
    );

    assert.equal(
        result.experienceComparison.status,
        "above-experience"
    );
});

test("identifies matching developer experience", () => {
    const result = compareDeveloperDifficulty(
        "Beginner",
        createProfile()
    );

    assert.equal(
        result.experienceComparison.status,
        "matches-experience"
    );
});

test("identifies difficulty below developer experience", () => {
    const result = compareDeveloperDifficulty(
        "Beginner",
        createProfile({
            experience: "Advanced"
        })
    );

    assert.equal(
        result.experienceComparison.status,
        "below-experience"
    );
});

test("reuses existing difficulty preference matching", () => {
    const expected = calculateDifficultyMatch(
        "Intermediate",
        "Beginner"
    );

    const actual = compareDeveloperDifficulty(
        "Beginner",
        createProfile()
    );

    assert.equal(
        actual.preferenceComparison
            .difficultyMatchScore,
        expected.difficultyMatchScore
    );

    assert.equal(
        actual.preferenceComparison
            .difficultyDirection,
        expected.difficultyDirection
    );
});

test("supports saved database experience field", () => {
    const result = compareDeveloperDifficulty(
        "Beginner",
        createProfile()
    );

    assert.equal(
        result.experienceLevel,
        "Beginner"
    );
});

test("supports camelCase difficulty preference", () => {
    const result = compareDeveloperDifficulty(
        "Intermediate",
        {
            experience: "Beginner",
            preferredDifficulty: "Intermediate"
        }
    );

    assert.equal(
        result.preferredDifficulty,
        "Intermediate"
    );
});

test("missing experience does not prevent preference comparison", () => {
    const result = compareDeveloperDifficulty(
        "Intermediate",
        {
            preferred_difficulty: "Intermediate"
        }
    );

    assert.equal(
        result.experienceComparison.status,
        "unknown"
    );

    assert.equal(
        result.preferenceComparison.status,
        "available"
    );
});

test("invalid preference is treated as unknown", () => {
    const result = compareDeveloperDifficulty(
        "Intermediate",
        createProfile({
            preferred_difficulty: "invalid"
        })
    );

    assert.equal(
        result.preferenceComparison.status,
        "unknown"
    );
});

test("missing profile produces unknown comparisons", () => {
    const result = compareDeveloperDifficulty(
        "Intermediate",
        null
    );

    assert.equal(
        result.experienceComparison.status,
        "unknown"
    );

    assert.equal(
        result.preferenceComparison.status,
        "unknown"
    );
});

test("different profiles produce different experience comparisons", () => {
    const beginner = compareDeveloperDifficulty(
        "Intermediate",
        createProfile({
            experience: "Beginner"
        })
    );

    const advanced = compareDeveloperDifficulty(
        "Intermediate",
        createProfile({
            experience: "Advanced"
        })
    );

    assert.notEqual(
        beginner.experienceComparison.status,
        advanced.experienceComparison.status
    );
});

// =============================================
// OUTPUT INTEGRITY
// =============================================

test("explains every difficulty breakdown component", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.equal(
        result.breakdownExplanation.length,
        Object.keys(result.breakdown).length
    );

    assert.ok(
        result.breakdownExplanation.every(
            item => item.explanation.length > 0
        )
    );
});

test("breakdown explanations preserve original component scores", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    for (const item of result.breakdownExplanation) {
        assert.equal(
            item.score,
            result.breakdown[item.component]
        );
    }
});

test("preserves upstream evidence limitations", () => {
    const evidence = createEvidence();

    evidence.evidence.limitations = [
        "Repository tree unavailable."
    ];

    const result =
        analyzeDifficultyAndChallenges(
            evidence,
            createProfile()
        );

    assert.ok(
        result.limitations.includes(
            "Repository tree unavailable."
        )
    );
});

test("returns all five challenge categories", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.deepEqual(
        Object.keys(result.technicalChallenges),
        [
            "complexity",
            "implementation",
            "debugging",
            "testing",
            "dependencies"
        ]
    );
});

test("challenge summary counts are consistent", () => {
    const result =
        analyzeDifficultyAndChallenges(
            createEvidence(),
            createProfile()
        );

    assert.equal(
        result.summary.totalChallenges,
        getChallenges(result).length
    );
});

test("does not mutate evidence or developer profile", () => {
    const evidence = createEvidence();
    const profile = createProfile();

    const originalEvidence =
        structuredClone(evidence);

    const originalProfile =
        structuredClone(profile);

    analyzeDifficultyAndChallenges(
        evidence,
        profile
    );

    assert.deepEqual(
        evidence,
        originalEvidence
    );

    assert.deepEqual(
        profile,
        originalProfile
    );
});

// =============================================
// SAVED PROFILE RETRIEVAL
// =============================================

test("retrieves saved developer profile", async () => {
    let receivedId = null;

    const result =
        await getPersonalizedDifficultyAnalysis(
            "developer-123",
            createEvidence(),
            {
                loadProfile: async id => {
                    receivedId = id;
                    return createProfile();
                }
            }
        );

    assert.equal(
        receivedId,
        "developer-123"
    );

    assert.equal(
        result.developerComparison.experienceLevel,
        "Beginner"
    );
});

test("rejects invalid userId", async () => {
    await assert.rejects(
        () => getPersonalizedDifficultyAnalysis(
            "",
            createEvidence(),
            {
                loadProfile: async () =>
                    createProfile()
            }
        ),
        error =>
            error.code === "INVALID_USER_ID" &&
            error.status === 400
    );
});

test("rejects missing profile loader", async () => {
    await assert.rejects(
        () => getPersonalizedDifficultyAnalysis(
            "developer-123",
            createEvidence()
        ),
        error =>
            error.code === "PROFILE_LOADER_REQUIRED"
    );
});

test("rejects missing saved developer profile", async () => {
    await assert.rejects(
        () => getPersonalizedDifficultyAnalysis(
            "developer-123",
            createEvidence(),
            {
                loadProfile: async () => null
            }
        ),
        error =>
            error.code === "PROFILE_NOT_FOUND" &&
            error.status === 404
    );
});

test("propagates profile database failures", async () => {
    const databaseError =
        new Error("Database unavailable");

    await assert.rejects(
        () => getPersonalizedDifficultyAnalysis(
            "developer-123",
            createEvidence(),
            {
                loadProfile: async () => {
                    throw databaseError;
                }
            }
        ),
        error => error === databaseError
    );
});
