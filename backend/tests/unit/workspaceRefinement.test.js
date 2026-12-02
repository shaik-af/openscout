import test from "node:test";
import assert from "node:assert/strict";

import {
    estimateContributionEffort,
    buildInvestigationPrompts,
    buildWorkspaceRoadmap
} from "../../src/services/contributionWorkspaceService.js";

function createContext(title, description) {
    return {
        evidence: {
            issue: {
                title,
                description,
                labels: []
            },
            comments: []
        },

        profile: {
            experience: "Beginner",
            weekly_hours: 7
        },

        skillAnalysis: {
            assessmentStatus: "available",
            matchedSkills: [],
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

        recommendation: {
            status: "recommended",
            availability: {
                blockers: []
            }
        }
    };
}

test("documentation issues do not request reproduction steps", () => {
    const context = createContext(
        "Update README documentation",
        "Improve the installation instructions for new contributors."
    );

    const result = buildInvestigationPrompts(context);

    assert.equal(
        result.prompts.some(
            item => item.id === "reproduction"
        ),
        false
    );
});

test("bug reports receive relevant investigation questions", () => {
    const context = createContext(
        "Fix unexpected layout bug",
        "The navigation menu displays incorrect spacing on mobile devices."
    );

    const result = buildInvestigationPrompts(context);

    assert.ok(
        result.prompts.some(
            item => item.id === "reproduction"
        )
    );
});

test("existing reproduction instructions are recognized", () => {
    const context = createContext(
        "Fix layout bug",
        "Steps to reproduce: Open the menu on mobile. Expected behavior: The menu should fit the screen."
    );

    const result = buildInvestigationPrompts(context);

    assert.equal(
        result.prompts.some(
            item => item.id === "reproduction"
        ),
        false
    );
});

test("documentation roadmap focuses on documentation", () => {
    const context = createContext(
        "Update documentation",
        "Improve installation examples in the README."
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(
        roadmap[2].title,
        "Update the documentation"
    );
});

test("feature roadmap focuses on requested functionality", () => {
    const context = createContext(
        "Add support for dark mode",
        "Introduce a theme preference for the application."
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(
        roadmap[2].title,
        "Implement the requested feature"
    );
});

test("bug roadmap includes regression validation", () => {
    const context = createContext(
        "Fix navigation bug",
        "The navigation menu behaves incorrectly on mobile."
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.match(
        roadmap[3].description,
        /regression/i
    );
});

test("roadmap includes verified inspection targets", () => {
    const context = createContext(
        "Fix CSS bug",
        "The layout displays incorrect spacing."
    );

    const roadmap = buildWorkspaceRoadmap(
        context,
        {
            targets: [
                {
                    path: "src/style.css",
                    verified: true
                }
            ]
        }
    );

    assert.match(
        roadmap[1].description,
        /src\/style\.css/
    );
});

test("missing confidence prevents effort estimation", () => {
    const context = createContext(
        "Fix layout bug",
        "The menu displays incorrect spacing."
    );

    delete context.difficultyAnalysis
        .evidenceAssessment.confidence;

    assert.equal(
        estimateContributionEffort(context).status,
        "not-established"
    );
});

test("blank availability is not interpreted as zero hours", () => {
    const context = createContext(
        "Fix layout bug",
        "The menu displays incorrect spacing."
    );

    context.profile.weekly_hours = "";

    const result = estimateContributionEffort(context);

    assert.equal(result.weeklyHours, null);
    assert.equal(result.availabilityStatus, "unknown");
});

test("advanced estimates do not guarantee weekly fit", () => {
    const context = createContext(
        "Implement advanced feature",
        "Extend the existing application functionality."
    );

    context.difficultyAnalysis.difficulty = "Advanced";
    context.profile.weekly_hours = 40;

    const result = estimateContributionEffort(context);

    assert.equal(result.openEnded, true);
    assert.notEqual(result.availabilityStatus, "fits");
});

test("insufficient evidence prevents implementation guidance", () => {
    const context = createContext(
        "Investigate issue",
        ""
    );

    context.recommendation.status =
        "insufficient-evidence";

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(roadmap[0].id, "clarify");

    assert.equal(
        roadmap.some(
            step => step.id === "implement"
        ),
        false
    );
});

test("blocked contributions prioritize resolving blockers", () => {
    const context = createContext(
        "Fix layout bug",
        "The navigation menu displays incorrectly."
    );

    context.recommendation.availability.blockers = [
        "Repository unavailable"
    ];

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(roadmap.length, 1);

    assert.equal(
        roadmap[0].id,
        "resolve-blockers"
    );
});

// WORKSPACE_ACCURACY_V2

import {
    buildRepositoryNavigation
} from "../../src/services/contributionWorkspaceService.js";

import {
    analyzeDifficultyAndChallenges
} from "../../src/services/difficultyAnalysisService.js";

import {
    identifyRelevantFiles,
    classifyRepositoryFile,
    looksLikeFilePath
} from "../../src/services/relevantFilesService.js";

const featureDescription = [
    "## Feature",
    "Add region and season filtering, keyword search and paginated results to the frontend and backend.",
    "",
    "## Backend",
    "- Implement combined filters using query parameters.",
    "- Support case-insensitive literal text matching.",
    "- Validate invalid page and limit values.",
    "- Return pagination metadata from the matching result set.",
    "- Update src/controllers/trips.js.",
    "- Update src/routes/api-routes.js.",
    "- Use src/models/trips.js.",
    "- Update OpenAPI documentation.",
    "",
    "## Frontend",
    "- Update src/views/trips/list.ejs.",
    "- Update public/js/main.js.",
    "- Connect the search input and pagination controls.",
    "- Prevent older search requests from replacing the latest request.",
    "",
    "## Acceptance Criteria",
    "- Combined filters and keyword search work.",
    "- Pagination resets when the search changes.",
    "- Handle empty results.",
    "- ESLint passes with no errors."
].join("\n");

function createFeatureEvidence() {
    const paths = [
        "src/controllers/trips.js",
        "src/routes/api-routes.js",
        "src/models/trips.js",
        "src/views/trips/list.ejs",
        "public/js/main.js",
        "src/routes/ejs-routes.js",
        "eslint.config.js",
        ".prettierrc.json",
        "package-lock.json",
        ".gitignore",
        "public/css/layout/all-layouts.css",
        "README.md"
    ];

    return {
        issue: {
            title: "Add filters and keyword search",
            description: featureDescription,
            labels: []
        },

        repository: {
            fullName: "example/project",
            defaultBranch: "main"
        },

        repositoryTree: {
            available: true,
            complete: true,
            truncated: false,

            files: paths.map(path => ({
                path,
                verified: true,
                type: "blob"
            }))
        },

        comments: []
    };
}

test("feature classification takes precedence over incidental documentation requirements", () => {
    const context = createContext(
        "Add filters and keyword search",
        featureDescription
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(
        roadmap[2].title,
        "Implement the requested feature"
    );

    assert.equal(
        roadmap[3].title,
        "Validate feature behavior"
    );
});

test("feature roadmap contains concrete filtering and pagination guidance", () => {
    const context = createContext(
        "Add filters and keyword search",
        featureDescription
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.match(
        roadmap[2].description,
        /filters/i
    );

    assert.match(
        roadmap[2].description,
        /pagination/i
    );

    assert.match(
        roadmap[3].description,
        /literal text/i
    );

    assert.match(
        roadmap[3].description,
        /out-of-order responses/i
    );
});

test("documentation changes remain documentation tasks", () => {
    const context = createContext(
        "Update documentation",
        "Explain how API filtering and pagination work in the README."
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(
        roadmap[2].title,
        "Update the documentation"
    );
});

test("end-to-end testing issues receive a testing roadmap", () => {
    const context = createContext(
        "End-to-end tests and persistence checks",
        "Add Playwright tests and verify persistence across sessions."
    );

    const roadmap = buildWorkspaceRoadmap(context);

    assert.equal(
        roadmap[2].title,
        "Implement the required tests"
    );
});

test("EJS templates are recognized as source files", () => {
    assert.equal(
        looksLikeFilePath("src/views/trips/list.ejs"),
        true
    );

    assert.equal(
        classifyRepositoryFile("src/views/trips/list.ejs"),
        "source"
    );
});

test("all verified explicit feature files are retained", () => {
    const result = identifyRelevantFiles(
        createFeatureEvidence()
    );

    const paths = result.explicitlyReferencedFiles
        .map(file => file.path);

    for (const expected of [
        "src/controllers/trips.js",
        "src/routes/api-routes.js",
        "src/models/trips.js",
        "src/views/trips/list.ejs",
        "public/js/main.js"
    ]) {
        assert.ok(
            paths.includes(expected),
            "Missing explicit reference: " + expected
        );
    }
});

test("configuration files are not inferred from incidental lint acceptance criteria", () => {
    const result = identifyRelevantFiles(
        createFeatureEvidence()
    );

    const paths = result.inferredRelevantFiles
        .map(file => file.path);

    for (const unwanted of [
        "eslint.config.js",
        ".prettierrc.json",
        "package-lock.json",
        ".gitignore"
    ]) {
        assert.equal(
            paths.includes(unwanted),
            false
        );
    }
});

test("common words do not establish unrelated file relevance", () => {
    const evidence = createFeatureEvidence();

    evidence.issue.description +=
        "\nAll selected filters must match.";

    const result = identifyRelevantFiles(evidence);

    assert.equal(
        result.inferredRelevantFiles.some(
            file =>
                file.path ===
                "public/css/layout/all-layouts.css"
        ),
        false
    );
});

test("explicit configuration references are preserved", () => {
    const evidence = createFeatureEvidence();

    evidence.issue.title =
        "Update ESLint configuration";

    evidence.issue.description =
        "Update eslint.config.js to configure lint rules.";

    const result = identifyRelevantFiles(evidence);

    assert.ok(
        result.explicitlyReferencedFiles.some(
            file => file.path === "eslint.config.js"
        )
    );
});

test("tooling-specific changes can infer relevant configuration files", () => {
    const evidence = createFeatureEvidence();

    evidence.issue.title =
        "Update ESLint configuration";

    evidence.issue.description =
        "Configure ESLint rules for the project.";

    const result = identifyRelevantFiles(evidence);

    assert.ok(
        result.inferredRelevantFiles.some(
            file => file.path === "eslint.config.js"
        )
    );
});

test("workspace prioritizes five verified explicit feature files", () => {
    const evidence = createFeatureEvidence();

    const relevant = identifyRelevantFiles(evidence);

    const navigation = buildRepositoryNavigation(
        evidence,
        relevant
    );

    assert.equal(
        navigation.targets.length,
        5
    );

    assert.ok(
        navigation.targets.every(
            file =>
                file.verified === true &&
                file.relevance === "explicit"
        )
    );
});

test("feature analysis detects filtering search pagination and request ordering", () => {
    const result = analyzeDifficultyAndChallenges(
        createFeatureEvidence()
    );

    const ids = Object.values(
        result.technicalChallenges
    ).flatMap(
        group => group.items ?? []
    ).map(item => item.id);

    for (const expected of [
        "combined-filtering",
        "keyword-search",
        "pagination",
        "request-ordering",
        "pagination-validation"
    ]) {
        assert.ok(
            ids.includes(expected),
            "Missing challenge: " + expected
        );
    }
});

test("substantial cross-layer feature is not classified as beginner", () => {
    const result = analyzeDifficultyAndChallenges(
        createFeatureEvidence()
    );

    assert.equal(
        result.assessmentStatus,
        "available"
    );

    assert.equal(
        result.implementationScope.substantialScope,
        true
    );

    assert.ok(
        ["Intermediate", "Advanced"].includes(
            result.difficulty
        ),
        "Unexpected difficulty: " + result.difficulty
    );
});

test("effort uses the assessed difficulty rather than the original beginner estimate", () => {
    const context = createContext(
        "Add filters and keyword search",
        featureDescription
    );

    context.difficultyAnalysis =
        analyzeDifficultyAndChallenges(
            createFeatureEvidence(),
            context.profile
        );

    const effort =
        estimateContributionEffort(context);

    assert.equal(
        effort.status,
        "estimated"
    );

    assert.ok(effort.maxHours > 3);

    assert.notEqual(
        effort.availabilityStatus,
        "fits"
    );
});

test("sparse issue evidence does not produce a confident difficulty", () => {
    const result = analyzeDifficultyAndChallenges({
        issue: {
            title: "Investigate issue",
            description: "TBD",
            labels: []
        }
    });

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(result.difficulty, null);
});

test("session persistence and browser testing challenges are detected", () => {
    const result = analyzeDifficultyAndChallenges({
        issue: {
            title: "End-to-end tests and persistence checks",

            description:
                "Add Playwright tests and verify persistence across sessions.",

            labels: []
        }
    });

    const ids = Object.values(
        result.technicalChallenges
    ).flatMap(
        group => group.items ?? []
    ).map(item => item.id);

    assert.ok(
        ids.includes("session-persistence")
    );

    assert.ok(
        ids.includes("integration-testing")
    );
});
