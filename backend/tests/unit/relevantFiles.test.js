
import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeRepositoryPath,
    looksLikeFilePath,
    classifyRepositoryFile,
    normalizeRepositoryTreeEvidence,
    createIssueFileEvidence,
    extractMentionedFilePaths,
    resolveMentionedFiles,
    identifyRelevantFiles
} from "../../src/services/relevantFilesService.js";

// =============================================
// FIXTURES
// =============================================

function createTreeFile(path, overrides = {}) {
    return {
        path,
        type: "blob",
        verified: true,
        source: "repository-tree",
        ...overrides
    };
}

function createEvidence(
    description = "Update `css/style.css` and `index.html`.",
    paths = [
        "css/style.css",
        "index.html",
        "README.md"
    ],
    overrides = {}
) {
    return {
        issue: {
            title: "Improve responsive layout",
            description,
            labels: []
        },

        repository: {
            language: "CSS",
            defaultBranch: "master"
        },

        repositoryTree: {
            available: true,
            complete: true,
            truncated: false,
            reference: "master",
            sha: "example-tree-sha",
            files: paths.map(
                path => createTreeFile(path)
            )
        },

        evidence: {
            limitations: []
        },

        ...overrides
    };
}

function getMentionedPaths(description) {
    const evidence =
        createEvidence(description);

    return extractMentionedFilePaths(
        createIssueFileEvidence(evidence)
    ).map(item => item.path);
}

// =============================================
// PATH NORMALIZATION
// =============================================

test("normalizes relative repository paths", () => {
    assert.equal(
        normalizeRepositoryPath("./src/App.jsx"),
        "src/App.jsx"
    );
});

test("removes inline-code markers", () => {
    assert.equal(
        normalizeRepositoryPath("`src/App.jsx`"),
        "src/App.jsx"
    );
});

test("removes GitHub line references", () => {
    assert.equal(
        normalizeRepositoryPath(
            "src/App.jsx#L10-L20"
        ),
        "src/App.jsx"
    );
});

test("removes editor line and column references", () => {
    assert.equal(
        normalizeRepositoryPath(
            "src/App.jsx:10:4"
        ),
        "src/App.jsx"
    );
});

test("rejects absolute paths", () => {
    assert.equal(
        normalizeRepositoryPath("/src/App.jsx"),
        null
    );
});

test("rejects path traversal", () => {
    assert.equal(
        normalizeRepositoryPath("../src/App.jsx"),
        null
    );

    assert.equal(
        normalizeRepositoryPath("src/../App.jsx"),
        null
    );
});

test("rejects external URLs", () => {
    assert.equal(
        normalizeRepositoryPath(
            "https://example.com/App.jsx"
        ),
        null
    );
});

test("rejects Windows filesystem paths", () => {
    assert.equal(
        normalizeRepositoryPath(
            "C:\\project\\App.jsx"
        ),
        null
    );
});

test("rejects invalid path values", () => {
    assert.equal(
        normalizeRepositoryPath(null),
        null
    );

    assert.equal(
        normalizeRepositoryPath(""),
        null
    );
});

test("recognizes common source file paths", () => {
    assert.equal(
        looksLikeFilePath("src/App.jsx"),
        true
    );

    assert.equal(
        looksLikeFilePath("css/style.css"),
        true
    );
});

test("recognizes extensionless repository files", () => {
    assert.equal(
        looksLikeFilePath("Dockerfile"),
        true
    );

    assert.equal(
        looksLikeFilePath("Makefile"),
        true
    );
});

test("does not treat directories as files", () => {
    assert.equal(
        looksLikeFilePath("src/components/"),
        false
    );

    assert.equal(
        looksLikeFilePath("src/components"),
        false
    );
});

// =============================================
// FILE CLASSIFICATION
// =============================================

test("classifies source files", () => {
    assert.equal(
        classifyRepositoryFile("src/App.jsx"),
        "source"
    );

    assert.equal(
        classifyRepositoryFile("css/style.css"),
        "source"
    );
});

test("classifies test filenames", () => {
    assert.equal(
        classifyRepositoryFile(
            "src/App.test.jsx"
        ),
        "test"
    );

    assert.equal(
        classifyRepositoryFile(
            "src/auth.spec.js"
        ),
        "test"
    );
});

test("classifies test directories", () => {
    assert.equal(
        classifyRepositoryFile(
            "tests/unit/auth.js"
        ),
        "test"
    );
});

test("classifies documentation files", () => {
    assert.equal(
        classifyRepositoryFile("README.md"),
        "documentation"
    );

    assert.equal(
        classifyRepositoryFile(
            "docs/setup.md"
        ),
        "documentation"
    );
});

test("classifies configuration files", () => {
    assert.equal(
        classifyRepositoryFile("package.json"),
        "configuration"
    );

    assert.equal(
        classifyRepositoryFile("vite.config.js"),
        "configuration"
    );

    assert.equal(
        classifyRepositoryFile("Dockerfile"),
        "configuration"
    );
});

test("classifies repository assets", () => {
    assert.equal(
        classifyRepositoryFile(
            "images/profile.jpg"
        ),
        "asset"
    );
});

// =============================================
// EXPLICIT PATH EXTRACTION
// =============================================

test("extracts inline-code paths", () => {
    const paths = getMentionedPaths(
        "Update `src/App.jsx`."
    );

    assert.ok(
        paths.includes("src/App.jsx")
    );
});

test("extracts plain-text file paths", () => {
    const paths = getMentionedPaths(
        "Update css/style.css and index.html."
    );

    assert.ok(
        paths.includes("css/style.css")
    );

    assert.ok(
        paths.includes("index.html")
    );
});

test("extracts paths from issue titles", () => {
    const evidence = createEvidence("");

    evidence.issue.title =
        "Fix src/App.jsx";

    const paths = extractMentionedFilePaths(
        createIssueFileEvidence(evidence)
    );

    assert.ok(
        paths.some(
            item => item.path === "src/App.jsx"
        )
    );
});

test("extracts Markdown relative links", () => {
    const paths = getMentionedPaths(
        "Inspect [styles](css/style.css)."
    );

    assert.ok(
        paths.includes("css/style.css")
    );
});

test("extracts quoted paths containing spaces", () => {
    const paths = getMentionedPaths(
        "Update `docs/setup guide.md`."
    );

    assert.ok(
        paths.includes("docs/setup guide.md")
    );
});

test("deduplicates repeated path references", () => {
    const paths = getMentionedPaths(
        "`index.html` and index.html."
    );

    assert.equal(
        paths.filter(
            path => path === "index.html"
        ).length,
        1
    );
});

test("does not extract paths from external URLs", () => {
    const paths = getMentionedPaths(
        "See https://example.com/src/App.jsx"
    );

    assert.ok(
        !paths.includes("src/App.jsx")
    );

    assert.ok(
        !paths.includes("App.jsx")
    );
});

test("excludes out-of-scope references", () => {
    const paths = getMentionedPaths([
        "## Requirements",
        "Update `index.html`.",
        "## Out of Scope",
        "Modify `film/brief.md`."
    ].join("\n"));

    assert.ok(
        paths.includes("index.html")
    );

    assert.ok(
        !paths.includes("film/brief.md")
    );
});

test("preserves exclusion across nested headings", () => {
    const paths = getMentionedPaths([
        "## Out of Scope",
        "### Documentation",
        "Update `docs/old.md`.",
        "## Requirements",
        "Update `index.html`."
    ].join("\n"));

    assert.ok(
        !paths.includes("docs/old.md")
    );

    assert.ok(
        paths.includes("index.html")
    );
});

test("ignores clearly excluded file changes", () => {
    const paths = getMentionedPaths([
        "Update `index.html`.",
        "Do not modify `package.json`."
    ].join("\n"));

    assert.ok(
        paths.includes("index.html")
    );

    assert.ok(
        !paths.includes("package.json")
    );
});

test("preserves explicit reference evidence", () => {
    const evidence = createEvidence(
        "## Requirements\nUpdate `index.html`."
    );

    const paths = extractMentionedFilePaths(
        createIssueFileEvidence(evidence)
    );

    const result = paths.find(
        item => item.path === "index.html"
    );

    assert.equal(
        result.evidence[0].source,
        "issue-description"
    );

    assert.equal(
        result.evidence[0].section,
        "Requirements"
    );
});

// =============================================
// REPOSITORY TREE VALIDATION
// =============================================

test("recognizes complete repository trees", () => {
    const result =
        normalizeRepositoryTreeEvidence(
            createEvidence()
        );

    assert.equal(result.status, "complete");
    assert.equal(result.files.length, 3);
});

test("handles unavailable repository trees", () => {
    const result =
        normalizeRepositoryTreeEvidence({
            repositoryTree: {
                available: false,
                files: []
            }
        });

    assert.equal(
        result.status,
        "unavailable"
    );
});

test("recognizes truncated repository trees", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.truncated = true;

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.equal(
        result.status,
        "incomplete"
    );

    assert.equal(result.complete, false);
});

test("recognizes GitHub truncation flags", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.githubTruncated =
        true;

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.equal(result.truncated, true);
    assert.equal(result.complete, false);
});

test("recognizes local truncation flags", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.locallyTruncated =
        true;

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.equal(result.complete, false);
});

test("excludes unverified tree entries", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.files.push(
        createTreeFile(
            "src/unverified.js",
            { verified: false }
        )
    );

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.ok(
        !result.files.some(
            file =>
                file.path === "src/unverified.js"
        )
    );

    assert.equal(result.complete, false);
});

test("excludes directory tree entries", () => {
    const evidence = createEvidence();

    evidence.repositoryTree.files.push(
        createTreeFile(
            "src",
            { type: "tree" }
        )
    );

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.ok(
        !result.files.some(
            file => file.path === "src"
        )
    );
});

test("deduplicates verified repository paths", () => {
    const evidence = createEvidence(
        "",
        ["index.html", "index.html"]
    );

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.equal(result.files.length, 1);
});

test("rejects malformed repository tree paths", () => {
    const evidence = createEvidence(
        "",
        ["../index.html", "./src/App.jsx"]
    );

    const result =
        normalizeRepositoryTreeEvidence(
            evidence
        );

    assert.equal(result.files.length, 0);
    assert.equal(result.complete, false);
});

// =============================================
// VERIFIED REFERENCE RESOLUTION
// =============================================

test("verifies exact issue paths", () => {
    const result = identifyRelevantFiles(
        createEvidence()
    );

    assert.equal(
        result.explicitlyReferencedFiles.length,
        2
    );

    assert.ok(
        result.explicitlyReferencedFiles.every(
            file =>
                file.verified === true &&
                file.resolution === "exact-path"
        )
    );
});

test("resolves unique filenames in complete trees", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `App.jsx`.",
            ["src/App.jsx"]
        )
    );

    assert.equal(
        result.explicitlyReferencedFiles[0].path,
        "src/App.jsx"
    );

    assert.equal(
        result.explicitlyReferencedFiles[0]
            .resolution,
        "unique-basename"
    );
});

test("does not resolve ambiguous filenames", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `App.jsx`.",
            [
                "src/App.jsx",
                "examples/App.jsx"
            ]
        )
    );

    assert.equal(
        result.explicitlyReferencedFiles.length,
        0
    );

    assert.equal(
        result.unverifiedReferences[0]
            .existenceStatus,
        "unresolved-basename"
    );

    assert.equal(
        result.unverifiedReferences[0]
            .candidatePaths.length,
        2
    );
});

test("does not resolve basename uniqueness in truncated trees", () => {
    const evidence = createEvidence(
        "Update `App.jsx`.",
        ["src/App.jsx"]
    );

    evidence.repositoryTree.complete = false;
    evidence.repositoryTree.truncated = true;

    const result =
        identifyRelevantFiles(evidence);

    assert.equal(
        result.explicitlyReferencedFiles.length,
        0
    );

    assert.equal(
        result.unverifiedReferences[0]
            .existenceStatus,
        "unresolved-basename"
    );
});

test("verifies exact paths in incomplete trees", () => {
    const evidence = createEvidence(
        "Update `src/App.jsx`.",
        ["src/App.jsx"]
    );

    evidence.repositoryTree.complete = false;
    evidence.repositoryTree.truncated = true;

    const result =
        identifyRelevantFiles(evidence);

    assert.equal(
        result.explicitlyReferencedFiles[0]
            .verified,
        true
    );

    assert.equal(
        result.assessmentStatus,
        "partial-evidence"
    );
});

test("preserves case-sensitive path verification", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `src/app.jsx`.",
            ["src/App.jsx"]
        )
    );

    assert.equal(
        result.explicitlyReferencedFiles.length,
        0
    );

    assert.equal(
        result.unverifiedReferences[0]
            .verified,
        false
    );
});

test("does not silently resolve incorrect directory paths", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `wrong/App.jsx`.",
            ["src/App.jsx"]
        )
    );

    assert.equal(
        result.explicitlyReferencedFiles.length,
        0
    );
});

test("preserves missing references in complete trees", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `AGENTS.md`.",
            ["README.md"]
        )
    );

    assert.equal(
        result.unverifiedReferences[0].path,
        "AGENTS.md"
    );

    assert.equal(
        result.unverifiedReferences[0]
            .existenceStatus,
        "not-observed-in-retrieved-tree"
    );
});

test("does not claim missing paths are absent in incomplete trees", () => {
    const evidence = createEvidence(
        "Update `src/missing.js`.",
        ["index.html"]
    );

    evidence.repositoryTree.complete = false;
    evidence.repositoryTree.truncated = true;

    const result =
        identifyRelevantFiles(evidence);

    assert.equal(
        result.unverifiedReferences[0]
            .existenceStatus,
        "not-observed-in-incomplete-tree"
    );
});

test("preserves unverified references when tree is unavailable", () => {
    const evidence = createEvidence(
        "Update `src/App.jsx`."
    );

    evidence.repositoryTree = {
        available: false,
        files: []
    };

    const result =
        identifyRelevantFiles(evidence);

    assert.equal(
        result.assessmentStatus,
        "references-only"
    );

    assert.equal(
        result.unverifiedReferences[0]
            .existenceStatus,
        "tree-unavailable"
    );

    assert.equal(
        result.verifiedFiles.length,
        0
    );
});

test("merges exact and basename references to the same file", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `App.jsx` and `src/App.jsx`.",
            ["src/App.jsx"]
        )
    );

    assert.equal(
        result.explicitlyReferencedFiles.length,
        1
    );

    assert.equal(
        result.explicitlyReferencedFiles[0]
            .resolution,
        "exact-path"
    );

    assert.equal(
        result.explicitlyReferencedFiles[0]
            .mentionedAs.length,
        2
    );
});

// =============================================
// INFERRED RELEVANCE
// =============================================

test("infers relevant source files from technology evidence", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Improve CSS responsive styling.",
            [
                "css/layout.css",
                "src/server.py"
            ]
        )
    );

    assert.ok(
        result.inferredRelevantFiles.some(
            file =>
                file.path === "css/layout.css"
        )
    );

    assert.ok(
        !result.inferredRelevantFiles.some(
            file =>
                file.path === "src/server.py"
        )
    );
});

test("infers files using meaningful filename tokens", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Fix authentication behavior.",
            [
                "src/authentication.js",
                "src/unrelated.py"
            ]
        )
    );

    assert.ok(
        result.inferredRelevantFiles.some(
            file =>
                file.path ===
                    "src/authentication.js"
        )
    );
});

test("identifies related test files", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Fix `src/authentication.js`.",
            [
                "src/authentication.js",
                "tests/authentication.test.js"
            ]
        )
    );

    assert.ok(
        result.inferredRelevantFiles.some(
            file =>
                file.path ===
                    "tests/authentication.test.js"
        )
    );
});

test("identifies tests from testing evidence", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Add regression tests.",
            ["tests/layout.test.js"]
        )
    );

    assert.ok(
        result.fileGroups.test.some(
            file =>
                file.path ===
                    "tests/layout.test.js"
        )
    );
});

test("identifies existing project documentation", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Improve responsive layout.",
            ["README.md"]
        )
    );

    assert.equal(
        result.inferredRelevantFiles[0].path,
        "README.md"
    );

    assert.equal(
        result.inferredRelevantFiles[0]
            .relevanceStrength,
        "weak-signal"
    );
});

test("identifies configuration inspection candidates", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update dependency configuration.",
            ["package.json"]
        )
    );

    assert.equal(
        result.fileGroups.configuration[0].path,
        "package.json"
    );
});

test("excludes generated directories from inference", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update JavaScript behavior.",
            [
                "node_modules/example/index.js",
                "dist/bundle.js",
                "src/app.js"
            ]
        )
    );

    assert.deepEqual(
        result.inferredRelevantFiles.map(
            file => file.path
        ),
        ["src/app.js"]
    );
});

test("does not infer unrelated binary assets", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update responsive CSS.",
            [
                "images/profile.jpg",
                "css/style.css"
            ]
        )
    );

    assert.ok(
        !result.inferredRelevantFiles.some(
            file =>
                file.path ===
                    "images/profile.jpg"
        )
    );
});

test("preserves explicitly referenced assets", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `images/profile.jpg`.",
            ["images/profile.jpg"]
        )
    );

    assert.equal(
        result.fileGroups.asset.length,
        1
    );
});

test("does not duplicate explicit files as inferred candidates", () => {
    const result = identifyRelevantFiles(
        createEvidence()
    );

    const explicitPaths = new Set(
        result.explicitlyReferencedFiles.map(
            file => file.path
        )
    );

    assert.ok(
        result.inferredRelevantFiles.every(
            file => !explicitPaths.has(file.path)
        )
    );
});

test("never fabricates inferred repository paths", () => {
    const evidence = createEvidence(
        "Implement React components and unit tests.",
        ["README.md"]
    );

    const result =
        identifyRelevantFiles(evidence);

    const treePaths = new Set(
        evidence.repositoryTree.files.map(
            file => file.path
        )
    );

    assert.ok(
        result.inferredRelevantFiles.every(
            file => treePaths.has(file.path)
        )
    );

    assert.equal(
        result.fileGroups.source.length,
        0
    );

    assert.equal(
        result.fileGroups.test.length,
        0
    );
});

test("limits inferred file suggestions", () => {
    const paths = Array.from(
        { length: 30 },
        (_, index) =>
            `src/component${index}.js`
    );

    const result = identifyRelevantFiles(
        createEvidence(
            "Update JavaScript behavior.",
            paths
        )
    );

    assert.equal(
        result.inferredRelevantFiles.length,
        12
    );

    assert.equal(
        result.summary.totalInferredCandidates,
        30
    );
});

test("provides explanations for every inferred file", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update JavaScript and CSS.",
            [
                "src/app.js",
                "css/style.css",
                "README.md"
            ]
        )
    );

    assert.ok(
        result.inferredRelevantFiles.every(
            file =>
                file.reason.length > 0 &&
                file.evidence.length > 0
        )
    );
});

// =============================================
// OUTPUT INTEGRITY
// =============================================

test("verified output contains only observed tree paths", () => {
    const evidence = createEvidence(
        "Update `index.html` and `missing.js`."
    );

    const result =
        identifyRelevantFiles(evidence);

    const treePaths = new Set(
        evidence.repositoryTree.files.map(
            file => file.path
        )
    );

    assert.ok(
        result.verifiedFiles.every(
            file =>
                file.verified === true &&
                treePaths.has(file.path)
        )
    );
});

test("does not include unverified references in verified groups", () => {
    const result = identifyRelevantFiles(
        createEvidence(
            "Update `missing.js`.",
            []
        )
    );

    const grouped = Object.values(
        result.fileGroups
    ).flat();

    assert.equal(grouped.length, 0);

    assert.equal(
        result.unverifiedReferences.length,
        1
    );
});

test("handles missing issue evidence", () => {
    const result =
        identifyRelevantFiles(null);

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(
        result.verifiedFiles.length,
        0
    );
});

test("does not infer relevance without issue text", () => {
    const evidence = createEvidence("");

    evidence.issue.title = "";

    const result =
        identifyRelevantFiles(evidence);

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(
        result.inferredRelevantFiles.length,
        0
    );
});

test("preserves upstream evidence limitations", () => {
    const evidence = createEvidence();

    evidence.evidence.limitations = [
        "Repository metadata unavailable."
    ];

    const result =
        identifyRelevantFiles(evidence);

    assert.ok(
        result.limitations.includes(
            "Repository metadata unavailable."
        )
    );
});

test("reports repository revision information", () => {
    const result = identifyRelevantFiles(
        createEvidence()
    );

    assert.equal(
        result.repositoryTree.reference,
        "master"
    );

    assert.equal(
        result.repositoryTree.sha,
        "example-tree-sha"
    );
});

test("summary counts remain consistent", () => {
    const result = identifyRelevantFiles(
        createEvidence()
    );

    assert.equal(
        result.summary.totalVerifiedFiles,
        result.summary.verifiedExplicitCount +
            result.summary.inferredCandidateCount
    );

    assert.equal(
        result.summary.totalVerifiedFiles,
        result.verifiedFiles.length
    );
});

test("file groups contain every verified file exactly once", () => {
    const result = identifyRelevantFiles(
        createEvidence()
    );

    const grouped = Object.values(
        result.fileGroups
    ).flat();

    assert.equal(
        grouped.length,
        result.verifiedFiles.length
    );

    assert.equal(
        new Set(
            grouped.map(file => file.path)
        ).size,
        grouped.length
    );
});

test("does not mutate original evidence", () => {
    const evidence = createEvidence();

    const original =
        structuredClone(evidence);

    identifyRelevantFiles(evidence);

    assert.deepEqual(
        evidence,
        original
    );
});

test("produces deterministic results", () => {
    const evidence = createEvidence();

    assert.deepEqual(
        identifyRelevantFiles(evidence),
        identifyRelevantFiles(evidence)
    );
});
