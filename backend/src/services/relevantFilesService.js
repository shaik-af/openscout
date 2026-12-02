
// =============================================
// OPENSCOUT - RELEVANT FILE IDENTIFICATION
// =============================================

const ANALYSIS_METHOD = "deterministic-evidence-based";

const MAX_INFERRED_FILES = 12;
const MAX_EXPLICIT_REFERENCES = 100;
const MAX_EVIDENCE_PER_FILE = 4;

// =============================================
// FILE TYPES
// =============================================

const SOURCE_EXTENSIONS = new Set([
    "js", "jsx", "ts", "tsx", "mjs", "cjs",
    "html", "htm", "css", "scss", "sass", "less",
    "vue", "svelte", "astro",
    "ejs", "hbs", "handlebars", "pug",
    "njk", "jinja", "jinja2", "twig", "erb",
    "py", "java", "kt", "kts",
    "c", "h", "cpp", "hpp", "cc", "cs",
    "go", "rs", "rb", "php", "swift",
    "sql", "sh", "ps1", "dart", "lua",
    "r", "scala", "ex", "exs"
]);

const DOCUMENTATION_EXTENSIONS = new Set([
    "md", "mdx", "rst", "adoc", "txt"
]);

const ASSET_EXTENSIONS = new Set([
    "png", "jpg", "jpeg", "gif", "svg",
    "webp", "ico", "avif", "woff", "woff2",
    "ttf", "otf", "mp4", "webm"
]);

const CONFIGURATION_EXTENSIONS = new Set([
    "json", "yaml", "yml", "toml",
    "ini", "conf", "config", "xml"
]);

const KNOWN_EXTENSIONLESS_FILES = new Set([
    "Dockerfile",
    "Makefile",
    "README",
    "LICENSE",
    "CHANGELOG",
    "CONTRIBUTING",
    "Gemfile",
    "Rakefile",
    "Procfile",
    "Jenkinsfile",
    "CMakeLists.txt",
    ".gitignore",
    ".dockerignore",
    ".editorconfig",
    ".env",
    ".env.example"
]);

const KNOWN_EXTENSIONS = new Set([
    ...SOURCE_EXTENSIONS,
    ...DOCUMENTATION_EXTENSIONS,
    ...ASSET_EXTENSIONS,
    ...CONFIGURATION_EXTENSIONS,
    "lock", "csv", "graphql", "gql",
    "proto", "properties", "ipynb"
]);

const EXCLUDED_INFERENCE_DIRECTORIES =
    /(?:^|\/)(?:node_modules|vendor|dist|build|coverage|\.git|__pycache__|\.next|\.cache)(?:\/|$)/i;

const STOP_WORDS = new Set([
    "the", "and", "for", "with", "from",
    "this", "that", "into", "file", "files",
    "source", "index", "main", "app",
    "test", "tests", "spec", "code",
    "src", "lib", "docs", "new", "old",
    "utils", "util", "helper", "helpers",
    "component", "components", "service",
    "services", "module", "modules",
    "controller", "controllers",
    "all", "any", "each", "every",
    "some", "other", "both", "only",
    "when", "then", "where", "what",
    "which", "while", "will", "can",
    "could", "should", "would", "must",
    "have", "has", "had", "been",
    "being", "are", "was", "were",
    "not", "more", "most", "less",
    "default", "existing", "updated",
    "added", "using", "uses", "used",
    "routes", "route"
]);

// =============================================
// PATH NORMALIZATION
// =============================================

function normalizeRepositoryPath(value) {
    if (typeof value !== "string") {
        return null;
    }

    let path = value.trim();

    if (!path) {
        return null;
    }

    // Remove surrounding inline-code markers.
    path = path.replace(/^`+|`+$/g, "");

    // Remove GitHub line references.
    path = path.replace(
        /#L\d+(?:-L?\d+)?$/i,
        ""
    );

    // Remove editor-style line/column references.
    path = path.replace(
        /:\d+(?::\d+)?$/,
        ""
    );

    // Normalize common relative path notation.
    path = path.replace(/^(?:\.\/)+/, "");

    // Reject external URLs, absolute paths,
    // traversal and Windows-style paths.
    if (
        !path ||
        path.startsWith("/") ||
        path.includes("\\") ||
        /^[a-z][a-z0-9+.-]*:/i.test(path) ||
        /[\x00-\x1f\x7f]/.test(path) ||
        path.includes("?") ||
        path.includes("#")
    ) {
        return null;
    }

    const segments = path.split("/");

    if (
        segments.some(segment =>
            !segment ||
            segment === "." ||
            segment === ".."
        )
    ) {
        return null;
    }

    return path;
}

function getBasename(path) {
    return path.split("/").at(-1);
}

function getExtension(path) {
    const basename = getBasename(path);

    const index = basename.lastIndexOf(".");

    if (index <= 0) {
        return "";
    }

    return basename
        .slice(index + 1)
        .toLowerCase();
}

function looksLikeFilePath(path) {
    const normalized =
        normalizeRepositoryPath(path);

    if (!normalized) {
        return false;
    }

    const basename = getBasename(normalized);

    return (
        KNOWN_EXTENSIONLESS_FILES.has(basename) ||
        KNOWN_EXTENSIONS.has(
            getExtension(normalized)
        )
    );
}

// =============================================
// FILE CLASSIFICATION
// =============================================

function isToolingConfiguration(path) {
    const basename = getBasename(path);

    return (
        /^(?:eslint\.config\..+|\.eslintrc(?:\..+)?|\.eslintignore)$/i
            .test(basename) ||

        /^(?:prettier\.config\..+|\.prettierrc(?:\..+)?|\.prettierignore)$/i
            .test(basename) ||

        /^(?:package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|composer\.lock|poetry\.lock|Pipfile\.lock)$/i
            .test(basename) ||

        /^(?:\.gitignore|\.gitattributes|\.editorconfig|\.dockerignore)$/i
            .test(basename)
    );
}

function classifyRepositoryFile(path) {
    const basename = getBasename(path);
    const extension = getExtension(path);

    if (isToolingConfiguration(path)) {
        return "configuration";
    }

    if (
        /(?:^|\/)(?:tests?|__tests__|specs?|__mocks__)(?:\/|$)/i
            .test(path) ||
        /(?:\.test\.|\.spec\.|^test_|_test\.)/i
            .test(basename)
    ) {
        return "test";
    }

    if (
        /(?:^|\/)(?:docs?|documentation)(?:\/|$)/i
            .test(path) ||
        /^(?:readme|contributing|changelog|license|agents)(?:\.|$)/i
            .test(basename) ||
        DOCUMENTATION_EXTENSIONS.has(extension)
    ) {
        return "documentation";
    }

    if (
        /^(?:Dockerfile|Makefile|Gemfile|Jenkinsfile|Procfile)(?:\.|$)/i
            .test(basename) ||
        /(?:^|\/)\.github\/workflows\//i
            .test(path) ||
        /^(?:\.env|\.gitignore|\.dockerignore|\.editorconfig)(?:\.|$)/i
            .test(basename) ||
        /(?:^|[.-])config(?:[.-]|$)/i
            .test(basename) ||
        /^(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock)$/i
            .test(basename) ||
        CONFIGURATION_EXTENSIONS.has(extension)
    ) {
        return "configuration";
    }

    if (SOURCE_EXTENSIONS.has(extension)) {
        return "source";
    }

    if (ASSET_EXTENSIONS.has(extension)) {
        return "asset";
    }

    return "other";
}

// =============================================
// REPOSITORY TREE NORMALIZATION
// =============================================

function normalizeRepositoryTreeEvidence(
    analysisEvidence
) {
    const tree =
        analysisEvidence?.repositoryTree;

    const available =
        tree?.available === true &&
        Array.isArray(tree.files);

    const files = [];
    const seen = new Set();

    let invalidEntries = false;

    if (available) {
        for (const file of tree.files) {
            if (
                !file ||
                typeof file !== "object" ||
                file.verified !== true ||
                (file.type && file.type !== "blob")
            ) {
                invalidEntries = true;
                continue;
            }

            const path =
                normalizeRepositoryPath(file.path);

            // Do not normalize a malformed tree path
            // into a different supposedly verified path.
            if (!path || path !== file.path) {
                invalidEntries = true;
                continue;
            }

            if (seen.has(path)) {
                continue;
            }

            seen.add(path);

            files.push({
                path,
                verified: true,
                source: "repository-tree",
                category: classifyRepositoryFile(path)
            });
        }
    }

    const truncated = Boolean(
        tree?.truncated ||
        tree?.githubTruncated ||
        tree?.locallyTruncated
    );

    const complete =
        available &&
        tree.complete === true &&
        !truncated &&
        !invalidEntries &&
        !tree.invalidEntries;

    return {
        available,
        complete,
        truncated,
        invalidEntries:
            invalidEntries ||
            Boolean(tree?.invalidEntries),

        status:
            !available
                ? "unavailable"
                : complete
                    ? "complete"
                    : "incomplete",

        reference:
            typeof tree?.reference === "string"
                ? tree.reference
                : null,

        sha:
            typeof tree?.sha === "string"
                ? tree.sha
                : null,

        files
    };
}

// =============================================
// ISSUE TEXT EVIDENCE
// =============================================

function createIssueFileEvidence(
    analysisEvidence
) {
    const issue = analysisEvidence?.issue;

    if (!issue || typeof issue !== "object") {
        return [];
    }

    const entries = [];

    if (
        typeof issue.title === "string" &&
        issue.title.trim()
    ) {
        entries.push({
            source: "issue-title",
            section: null,
            text: issue.title.trim()
        });
    }

    const description =
        typeof issue.description === "string"
            ? issue.description
            : typeof issue.body === "string"
                ? issue.body
                : "";

    let section = null;
    let excludedLevel = null;

    for (const rawLine of description.split(/\r?\n/)) {
        const line = rawLine.trim();

        if (!line) {
            continue;
        }

        const heading =
            line.match(/^(#{1,6})\s+(.+)$/);

        if (heading) {
            const level = heading[1].length;

            if (
                excludedLevel !== null &&
                level <= excludedLevel
            ) {
                excludedLevel = null;
            }

            section = heading[2];

            if (
                /out of scope|non-goals?|excluded|not required/i
                    .test(section)
            ) {
                excludedLevel = level;
            }

            continue;
        }

        if (excludedLevel !== null) {
            continue;
        }

        if (
            /^(?:[-*]\s*)?(?:no changes? to|do not modify|do not change|don't modify|don't change|not required)\b/i
                .test(line)
        ) {
            continue;
        }

        entries.push({
            source: "issue-description",
            section,
            text: line
        });
    }

    return entries;
}

function createExcerpt(text, index = 0) {
    const maxLength = 240;

    if (text.length <= maxLength) {
        return text;
    }

    const start = Math.max(0, index - 80);
    const end = Math.min(
        text.length,
        start + maxLength
    );

    return (
        (start > 0 ? "..." : "") +
        text.slice(start, end) +
        (end < text.length ? "..." : "")
    );
}

function escapeRegExp(value) {
    return value.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );
}

// =============================================
// EXPLICIT FILE REFERENCES
// =============================================

function extractMentionedFilePaths(entries) {
    const references = new Map();

    function addReference(rawPath, entry, index) {
        const path =
            normalizeRepositoryPath(rawPath);

        if (!path || !looksLikeFilePath(path)) {
            return;
        }

        if (
            !references.has(path) &&
            references.size >= MAX_EXPLICIT_REFERENCES
        ) {
            return;
        }

        if (!references.has(path)) {
            references.set(path, {
                path,
                evidence: []
            });
        }

        const reference = references.get(path);

        const evidence = {
            source: entry.source,
            section: entry.section,
            matchedText: rawPath,
            excerpt: createExcerpt(entry.text, index)
        };

        const duplicate = reference.evidence.some(
            item =>
                item.source === evidence.source &&
                item.excerpt === evidence.excerpt
        );

        if (
            !duplicate &&
            reference.evidence.length <
                MAX_EVIDENCE_PER_FILE
        ) {
            reference.evidence.push(evidence);
        }
    }

    for (const entry of entries) {
        // Remove external URLs so their path segments
        // are not mistaken for local repository files.
        const text = entry.text.replace(
            /https?:\/\/[^\s<>"`]+/gi,
            match => " ".repeat(match.length)
        );

        // Extract inline-code file paths, including
        // paths containing spaces.
        for (const match of text.matchAll(/`([^`\r\n]+)`/g)) {
            addReference(
                match[1],
                entry,
                match.index
            );
        }

        // Extract Markdown relative link destinations.
        for (const match of text.matchAll(
            /\]\(([^)\r\n]+)\)/g
        )) {
            addReference(
                match[1],
                entry,
                match.index
            );
        }

        // Extract plain-text paths and filenames.
        const pattern =
            /(?:^|[\s("'`<>=,\[])(\.\/)?([A-Za-z0-9_.@-]+(?:\/[A-Za-z0-9_.@-]+)*)(?=$|[\s)"'`>,;:!?\].#])/g;

        for (const match of text.matchAll(pattern)) {
            const candidate =
                (match[1] ?? "") +
                match[2].replace(/\.+$/, "");

            addReference(
                candidate,
                entry,
                match.index
            );
        }
    }

    return [...references.values()];
}

// =============================================
// VERIFIED PATH RESOLUTION
// =============================================

function resolveMentionedFiles(
    references,
    tree
) {
    const exactPaths = new Map();
    const basenameIndex = new Map();

    for (const file of tree.files) {
        exactPaths.set(file.path, file);

        const basename = getBasename(file.path);

        if (!basenameIndex.has(basename)) {
            basenameIndex.set(basename, []);
        }

        basenameIndex.get(basename).push(file);
    }

    const verified = new Map();
    const unverified = [];

    for (const reference of references) {
        const exact = exactPaths.get(
            reference.path
        );

        let file = exact ?? null;

        let resolution =
            exact
                ? "exact-path"
                : null;

        let ambiguousCandidates = [];

        // A basename is only resolved automatically
        // when the complete tree establishes uniqueness.
        if (
            !file &&
            !reference.path.includes("/")
        ) {
            const candidates =
                basenameIndex.get(reference.path) ?? [];

            if (
                tree.complete &&
                candidates.length === 1
            ) {
                file = candidates[0];
                resolution = "unique-basename";
            } else {
                ambiguousCandidates =
                    candidates.map(item => item.path);
            }
        }

        if (file) {
            if (!verified.has(file.path)) {
                verified.set(file.path, {
                    path: file.path,
                    category: file.category,
                    verified: true,
                    existenceStatus:
                        "verified-in-retrieved-tree",

                    relevanceStatus:
                        "explicit-reference",

                    source: "repository-tree",

                    resolution,

                    mentionedAs: [],

                    reason:
                        resolution === "exact-path"
                            ? "The issue explicitly mentions this exact repository path."
                            : "The issue mentions this filename, which has a unique match in the complete repository tree.",

                    evidence: []
                });
            }

            const result = verified.get(file.path);

            if (
                !result.mentionedAs.includes(
                    reference.path
                )
            ) {
                result.mentionedAs.push(
                    reference.path
                );
            }

            if (resolution === "exact-path") {
                result.resolution = "exact-path";

                result.reason =
                    "The issue explicitly mentions this exact repository path.";
            }

            for (const evidence of reference.evidence) {
                if (
                    result.evidence.length >=
                    MAX_EVIDENCE_PER_FILE
                ) {
                    break;
                }

                if (
                    !result.evidence.some(item =>
                        item.source === evidence.source &&
                        item.excerpt === evidence.excerpt
                    )
                ) {
                    result.evidence.push(evidence);
                }
            }

            continue;
        }

        let existenceStatus;
        let reason;

        if (ambiguousCandidates.length > 0) {
            existenceStatus =
                "unresolved-basename";

            reason =
                "The mentioned filename cannot be uniquely resolved to a repository path.";
        } else if (!tree.available) {
            existenceStatus =
                "tree-unavailable";

            reason =
                "The issue mentions this path, but repository tree evidence is unavailable.";
        } else if (!tree.complete) {
            existenceStatus =
                "not-observed-in-incomplete-tree";

            reason =
                "The path was not observed in the incomplete repository tree. Its existence remains unknown.";
        } else {
            existenceStatus =
                "not-observed-in-retrieved-tree";

            reason =
                "The issue mentions this path, but it was not observed in the retrieved complete repository tree. It may refer to another revision or a proposed file.";
        }

        unverified.push({
            path: reference.path,

            category:
                classifyRepositoryFile(reference.path),

            verified: false,

            existenceStatus,

            relevanceStatus:
                "explicit-reference-unverified",

            source: "issue-text",

            reason,

            candidatePaths:
                ambiguousCandidates.slice(0, 10),

            evidence: reference.evidence
        });
    }

    return {
        verified: [...verified.values()],
        unverified
    };
}

// =============================================
// FILE RELEVANCE SIGNALS
// =============================================

const TECHNOLOGY_SIGNALS = [
    {
        name: "HTML",
        pattern:
            /\b(?:html|markup|semantic elements?|page structure)\b/i,
        extensions: ["html", "htm"]
    },
    {
        name: "CSS",
        pattern:
            /\b(?:css|stylesheets?|responsive|media queries|styling|layout|breakpoints?)\b/i,
        extensions: ["css", "scss", "sass", "less"]
    },
    {
        name: "JavaScript",
        pattern:
            /\b(?:javascript|event handlers?|dom manipulation|addeventlistener|intersectionobserver)\b/i,
        extensions: ["js", "mjs", "cjs", "jsx"]
    },
    {
        name: "TypeScript",
        pattern: /\btypescript\b/i,
        extensions: ["ts", "tsx"]
    },
    {
        name: "React",
        pattern:
            /\b(?:react|jsx|tsx|react hooks?)\b/i,
        extensions: ["jsx", "tsx"]
    },
    {
        name: "Python",
        pattern: /\bpython\b/i,
        extensions: ["py"]
    },
    {
        name: "Java",
        pattern: /\bjava\b/i,
        extensions: ["java"]
    },
    {
        name: "SQL",
        pattern:
            /\b(?:sql|database schema|database migrations?)\b/i,
        extensions: ["sql"]
    },
    {
        name: "Go",
        pattern: /\b(?:golang|go language)\b/i,
        extensions: ["go"]
    },
    {
        name: "Rust",
        pattern: /\brust\b/i,
        extensions: ["rs"]
    },
    {
        name: "Vue",
        pattern: /\bvue(?:\.js)?\b/i,
        extensions: ["vue"]
    },
    {
        name: "Svelte",
        pattern: /\bsvelte\b/i,
        extensions: ["svelte"]
    },
    {
        name: "PHP",
        pattern: /\bphp\b/i,
        extensions: ["php"]
    }
];

function tokenizeFileName(path) {
    const basename = getBasename(path);

    return basename
        .replace(/\.[^.]+$/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[^A-Za-z0-9]+/g, " ")
        .toLowerCase()
        .split(/\s+/)
        .filter(token =>
            token.length >= 3 &&
            !STOP_WORDS.has(token)
        );
}

function findTextEvidence(entries, pattern) {
    for (const entry of entries) {
        const match = entry.text.match(pattern);

        if (match) {
            return {
                source: entry.source,
                section: entry.section,
                matchedText: match[0],
                excerpt: createExcerpt(
                    entry.text,
                    match.index
                )
            };
        }
    }

    return null;
}

// =============================================
// INFERRED REPOSITORY CANDIDATES
// =============================================

function hasToolingChangeEvidence(path, entries) {
    const basename = getBasename(path);

    const primaryEntries = entries.filter(entry =>
        entry.source === "issue-title" ||
        !/acceptance criteria|validation|testing checklist/i
            .test(entry.section ?? "")
    );

    const text = primaryEntries
        .map(entry => entry.text)
        .join("\n");

    const changeAction =
        /\b(?:update|configure|change|fix|replace|remove|add|migrate|upgrade|regenerate|enable|disable|adjust)\b/i;

    const lines = text.split(/\r?\n/);

    function matchesChange(pattern) {
        return lines.some(line =>
            changeAction.test(line) &&
            pattern.test(line)
        );
    }

    if (/eslint/i.test(basename)) {
        return matchesChange(
            /\b(?:eslint (?:configuration|config|rules?|plugins?|settings?)|lint(?:ing)? rules?)\b/i
        );
    }

    if (/prettier/i.test(basename)) {
        return matchesChange(
            /\b(?:prettier (?:configuration|config|rules?|settings?)|formatting configuration|formatter settings?)\b/i
        );
    }

    if (/lock(?:b)?(?:\.|$)/i.test(basename)) {
        return matchesChange(
            /\b(?:dependencies|dependency versions?|lockfiles?|packages?)\b/i
        );
    }

    if (/gitignore|gitattributes|dockerignore/i.test(basename)) {
        return matchesChange(
            /\b(?:ignore rules?|ignored files?|gitignore|gitattributes|dockerignore)\b/i
        );
    }

    if (/editorconfig/i.test(basename)) {
        return matchesChange(
            /\b(?:editorconfig|editor configuration|indentation settings?)\b/i
        );
    }

    return false;
}

function inferRelevantRepositoryFiles(
    tree,
    entries,
    explicitFiles = []
) {
    if (
        !tree.available ||
        entries.length === 0
    ) {
        return [];
    }

    const explicitPaths = new Set(
        explicitFiles.map(file => file.path)
    );

    const explicitSourceFiles =
        explicitFiles.filter(
            file => file.category === "source"
        );

    const explicitSourceTokens = new Set(
        explicitSourceFiles.flatMap(
            file => tokenizeFileName(file.path)
        )
    );

    const technologyEvidence =
        TECHNOLOGY_SIGNALS.map(signal => ({
            ...signal,
            evidence: findTextEvidence(
                entries,
                signal.pattern
            )
        })).filter(signal => signal.evidence);

    const testingEvidence = findTextEvidence(
        entries,
        /\b(?:tests?|testing|regression|test coverage|acceptance criteria|validation)\b/i
    );

    const documentationEvidence = findTextEvidence(
        entries,
        /\b(?:documentation|readme|contributing|setup instructions?|usage guide)\b/i
    );

    const configurationEvidence = findTextEvidence(
        entries,
        /\b(?:configuration|dependencies|dependency|build tools?|package manager|environment variables?|deployment|docker)\b/i
    );

    const candidates = [];

    for (const file of tree.files) {
        if (
            explicitPaths.has(file.path) ||
            EXCLUDED_INFERENCE_DIRECTORIES
                .test(file.path)
        ) {
            continue;
        }

        if (
            file.category === "asset" ||
            file.category === "other"
        ) {
            continue;
        }

        // Explicit references have already been
        // resolved separately. Apply this guard only
        // to inferred candidates.

        if (
            isToolingConfiguration(file.path) &&
            !hasToolingChangeEvidence(
                file.path,
                entries
            )
        ) {
            continue;
        }

        const reasons = [];
        const evidence = [];

        let score = 0;

        function addSignal(
            points,
            reason,
            supportingEvidence
        ) {
            score += points;
            reasons.push(reason);

            if (
                supportingEvidence &&
                !evidence.some(item =>
                    item.source ===
                        supportingEvidence.source &&
                    item.excerpt ===
                        supportingEvidence.excerpt
                )
            ) {
                evidence.push(supportingEvidence);
            }
        }

        const tokens =
            tokenizeFileName(file.path);

        // Match meaningful filename words to issue text.
        for (const token of new Set(tokens)) {
            const pattern = new RegExp(
                `\\b${escapeRegExp(token)}\\b`,
                "i"
            );

            const match =
                findTextEvidence(entries, pattern);

            if (match) {
                addSignal(
                    4,
                    `The filename contains "${token}", which also appears in the issue.`,
                    match
                );
            }
        }

        if (file.category === "source") {
            const extension =
                getExtension(file.path);

            for (const signal of technologyEvidence) {
                if (
                    signal.extensions.includes(
                        extension
                    )
                ) {
                    addSignal(
                        2,
                        `The file type is associated with ${signal.name}, which is mentioned in the issue.`,
                        signal.evidence
                    );
                }
            }
        }

        if (file.category === "test") {
            if (testingEvidence) {
                addSignal(
                    3,
                    "The issue contains testing or validation signals.",
                    testingEvidence
                );
            }

            const sharedTokens = tokens.filter(
                token =>
                    explicitSourceTokens.has(token)
            );

            if (sharedTokens.length > 0) {
                addSignal(
                    5,
                    `The test filename shares "${sharedTokens.join(", ")}" with an explicitly referenced source file.`,
                    {
                        source:
                            "repository-path-comparison",

                        section: null,

                        matchedText:
                            sharedTokens.join(", "),

                        excerpt:
                            explicitSourceFiles
                                .map(item => item.path)
                                .join(", ")
                    }
                );
            }
        }

        if (file.category === "documentation") {
            if (documentationEvidence) {
                addSignal(
                    3,
                    "The issue mentions documentation or setup information.",
                    documentationEvidence
                );
            }

            if (
                /^(?:readme|contributing)(?:\.|$)/i
                    .test(getBasename(file.path))
            ) {
                addSignal(
                    1,
                    "This existing project document may provide repository context or contribution instructions.",
                    {
                        source: "repository-tree",
                        section: null,
                        matchedText: file.path,
                        excerpt: file.path
                    }
                );
            }
        }

        if (
            file.category === "configuration" &&
            configurationEvidence
        ) {
            addSignal(
                2,
                "The issue contains configuration or dependency-related signals.",
                configurationEvidence
            );
        }

        if (
            isToolingConfiguration(file.path) &&
            hasToolingChangeEvidence(
                file.path,
                entries
            )
        ) {
            addSignal(
                5,
                "The issue contains a tooling-specific change requirement.",
                null
            );
        }

        if (score === 0) {
            continue;
        }

        candidates.push({
            path: file.path,

            category: file.category,

            verified: true,

            existenceStatus:
                "verified-in-retrieved-tree",

            relevanceStatus:
                "inferred-candidate",

            source: "repository-tree",

            relevanceStrength:
                score >= 7
                    ? "stronger-signal"
                    : score >= 3
                        ? "moderate-signal"
                        : "weak-signal",

            rankingScore: score,

            reason: reasons.join(" "),

            evidence:
                evidence.slice(
                    0,
                    MAX_EVIDENCE_PER_FILE
                )
        });
    }

    candidates.sort(
        (a, b) =>
            b.rankingScore - a.rankingScore ||
            a.path.localeCompare(b.path)
    );

    return candidates;
}

// =============================================
// INSPECTION GROUPS
// =============================================

function groupRelevantFiles(files) {
    const groups = {
        source: [],
        test: [],
        documentation: [],
        configuration: [],
        asset: [],
        other: []
    };

    for (const file of files) {
        const category =
            Object.hasOwn(groups, file.category)
                ? file.category
                : "other";

        groups[category].push(file);
    }

    return groups;
}

// =============================================
// MAIN RELEVANT FILE ANALYSIS
// =============================================

function identifyRelevantFiles(
    analysisEvidence
) {
    const tree =
        normalizeRepositoryTreeEvidence(
            analysisEvidence
        );

    const entries =
        createIssueFileEvidence(
            analysisEvidence
        );

    const references =
        extractMentionedFilePaths(entries);

    const resolved =
        resolveMentionedFiles(
            references,
            tree
        );

    const allInferred =
        inferRelevantRepositoryFiles(
            tree,
            entries,
            resolved.verified
        );

    const inferred =
        allInferred.slice(
            0,
            MAX_INFERRED_FILES
        );

    const verifiedFiles = [
        ...resolved.verified,
        ...inferred
    ];

    const limitations = [];

    const upstreamLimitations =
        analysisEvidence?.evidence?.limitations;

    if (Array.isArray(upstreamLimitations)) {
        limitations.push(
            ...upstreamLimitations.filter(
                item => typeof item === "string"
            )
        );
    }

    limitations.push(
        "Verified means the path was observed in the retrieved repository tree, not that the file must be modified."
    );

    limitations.push(
        "Inferred relevance is based on filenames, file types and issue text, not inspected source-code contents."
    );

    limitations.push(
        "Repository paths are case-sensitive."
    );

    if (!tree.available) {
        limitations.push(
            "Repository tree unavailable. Only unverified issue references can be reported."
        );
    } else if (!tree.complete) {
        limitations.push(
            "Repository tree incomplete. Unobserved paths cannot be treated as nonexistent."
        );
    }

    if (tree.invalidEntries) {
        limitations.push(
            "Invalid or unverified tree entries were excluded."
        );
    }

    if (
        references.length >=
        MAX_EXPLICIT_REFERENCES
    ) {
        limitations.push(
            "The explicit reference output reached its configured limit."
        );
    }

    if (
        allInferred.length >
        MAX_INFERRED_FILES
    ) {
        limitations.push(
            `Inferred suggestions were limited to the top ${MAX_INFERRED_FILES} candidates.`
        );
    }

    if (entries.length === 0) {
        limitations.push(
            "No usable issue text was available for relevance analysis."
        );
    }

    let assessmentStatus;

    if (!tree.available) {
        assessmentStatus =
            references.length > 0
                ? "references-only"
                : "insufficient-evidence";
    } else if (verifiedFiles.length > 0) {
        assessmentStatus =
            tree.complete
                ? "available"
                : "partial-evidence";
    } else if (references.length > 0) {
        assessmentStatus =
            "references-only";
    } else {
        assessmentStatus =
            "insufficient-evidence";
    }

    return {
        analysisMethod: ANALYSIS_METHOD,

        assessmentStatus,

        repositoryTree: {
            status: tree.status,
            available: tree.available,
            complete: tree.complete,
            truncated: tree.truncated,
            reference: tree.reference,
            sha: tree.sha,
            inspectedPathCount:
                tree.files.length
        },

        explicitlyReferencedFiles:
            resolved.verified,

        inferredRelevantFiles:
            inferred,

        unverifiedReferences:
            resolved.unverified,

        verifiedFiles,

        fileGroups:
            groupRelevantFiles(
                verifiedFiles
            ),

        summary: {
            mentionedPathCount:
                references.length,

            verifiedExplicitCount:
                resolved.verified.length,

            inferredCandidateCount:
                inferred.length,

            totalInferredCandidates:
                allInferred.length,

            unverifiedReferenceCount:
                resolved.unverified.length,

            totalVerifiedFiles:
                verifiedFiles.length
        },

        limitations:
            [...new Set(limitations)]
    };
}

// =============================================
// EXPORTS
// =============================================

export {
    normalizeRepositoryPath,
    looksLikeFilePath,
    classifyRepositoryFile,
    normalizeRepositoryTreeEvidence,
    createIssueFileEvidence,
    extractMentionedFilePaths,
    resolveMentionedFiles,
    inferRelevantRepositoryFiles,
    groupRelevantFiles,
    identifyRelevantFiles
};
