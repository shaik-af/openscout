
import {
    estimateDifficulty,
    DIFFICULTY_LEVELS
} from "./difficultyService.js";

import {
    calculateDifficultyMatch
} from "./difficultyMatchingService.js";

import {
    extractIssueSkills
} from "./skillExtractionService.js";

import {
    normalizeDeveloperProfile
} from "./personalizedSkillService.js";

// =============================================
// OPENSCOUT - DIFFICULTY AND CHALLENGE ANALYSIS
// =============================================

const ANALYSIS_METHOD =
    "deterministic-evidence-based";

// =============================================
// CHALLENGE DEFINITIONS
// =============================================

const CHALLENGE_RULES = [
    {
        id: "combined-filtering",
        category: "implementation",
        title: "Filtering and combined query conditions",

        pattern:
            /\b(?:combined filters?|multiple filters?|exact-match (?:region|season|filters?)|all selected filters|filtering and search|filter trips by|optional .{0,30} filters?)\b/i,

        explanation:
            "The issue describes filtering requirements that may require coordinating multiple query conditions.",

        approach:
            "Inspect existing query construction and verify individual and combined filters."
    },

    {
        id: "keyword-search",
        category: "implementation",
        title: "Keyword matching and search semantics",

        pattern:
            /\b(?:keyword search|case-insensitive matching|case-insensitively|literal (?:text|keyword|search|matching)|search terms?)\b/i,

        explanation:
            "The issue describes keyword matching behavior that requires consistent interpretation of search input.",

        approach:
            "Verify the specified matching behavior, input normalization and literal search semantics."
    },

    {
        id: "pagination",
        category: "implementation",
        title: "Pagination and result metadata",

        pattern:
            /\b(?:pagination|paginated results?|page size|pageSize|totalPages|totalItems|pagination metadata)\b/i,

        explanation:
            "The issue requires paginated results or pagination metadata that must remain consistent with the result set.",

        approach:
            "Check result counts, page boundaries, limits and pagination after filtering."
    },

    {
        id: "request-ordering",
        category: "complexity",
        title: "Asynchronous request ordering",

        pattern:
            /\b(?:older search requests|stale requests?|out-of-order responses?|outdated responses?|latest request|request cancellation|race conditions?)\b/i,

        explanation:
            "The issue describes request ordering requirements that may cause outdated responses to overwrite current state.",

        approach:
            "Inspect request lifecycle handling and test rapid changes with responses completing out of order."
    },

    {
        id: "session-persistence",
        category: "implementation",
        title: "Session persistence and state restoration",

        pattern:
            /\b(?:persistence across sessions|session persistence|persistence checks|persist(?:ed|ence)? state|restore session|state restoration)\b/i,

        explanation:
            "The issue mentions retaining or restoring state across sessions.",

        approach:
            "Inspect the persistence mechanism and verify that expected state survives session boundaries."
    },

    {
        id: "pagination-validation",
        category: "debugging",
        title: "Input validation and boundary conditions",

        pattern:
            /\b(?:invalid pagination|invalid page|invalid limit|maximum page size|limit is capped|pagination defaults|empty results?|empty states?)\b/i,

        explanation:
            "The issue describes invalid inputs, boundary conditions or empty result handling.",

        approach:
            "Verify invalid values, documented defaults, limits and empty result behavior."
    },

    {
        id: "architecture",
        category: "complexity",
        title: "Architecture and code structure",
        pattern:
            /\b(?:architecture|refactor(?:ing)?|design patterns?|modularization|distributed systems?)\b/i,
        explanation:
            "The issue mentions structural changes that may require understanding existing component boundaries and application behavior.",
        approach:
            "Inspect the existing architecture and identify affected components before making changes."
    },
    {
        id: "concurrency",
        category: "complexity",
        title: "Concurrency and asynchronous behavior",
        pattern:
            /\b(?:concurrency|race conditions?|deadlocks?|thread safety|asynchronous|async\/await)\b/i,
        explanation:
            "The issue mentions concurrent or asynchronous behavior that may introduce ordering and timing challenges.",
        approach:
            "Trace execution order and reproduce timing-sensitive behavior before implementing a fix."
    },
    {
        id: "security",
        category: "complexity",
        title: "Security and authorization",
        pattern:
            /\b(?:authentication|authorization|security|permissions?|access control|vulnerabilit(?:y|ies))\b/i,
        explanation:
            "The issue mentions security-related behavior that may require careful validation of access and trust boundaries.",
        approach:
            "Review existing security controls and test both authorized and unauthorized scenarios."
    },
    {
        id: "database",
        category: "complexity",
        title: "Database and data consistency",
        pattern:
            /\b(?:database schema|database migration|transactions?|data consistency|query optimization|sql queries)\b/i,
        explanation:
            "The issue mentions database behavior that may require preserving data integrity and compatibility.",
        approach:
            "Inspect the schema, existing queries and data validation requirements."
    },
    {
        id: "performance",
        category: "complexity",
        title: "Performance optimization",
        pattern:
            /\b(?:performance optimization|performance constraints?|memory leaks?|requestAnimationFrame|debounc(?:e|ing)|throttl(?:e|ing)|passive scroll listeners?|rendering performance)\b/i,
        explanation:
            "The issue mentions performance-sensitive behavior. Changes may need measurement rather than visual inspection alone.",
        approach:
            "Measure existing behavior and compare it with the implementation after changes."
    },
    {
        id: "responsive-layout",
        category: "implementation",
        title: "Responsive layout implementation",
        pattern:
            /\b(?:responsive|media queries|mobile layouts?|horizontal overflow|breakpoints?|viewport)\b/i,
        explanation:
            "The issue mentions layout behavior that may vary across screen sizes.",
        approach:
            "Inspect the existing layout and validate changes at representative viewport sizes."
    },
    {
        id: "interaction",
        category: "implementation",
        title: "Interactive behavior",
        pattern:
            /\b(?:event handling|addEventListener|pointermove|IntersectionObserver|DOM manipulation|user interactions?|animations?|motion)\b/i,
        explanation:
            "The issue mentions interactive or animated behavior that may require coordinating state, events and rendering.",
        approach:
            "Trace the relevant event handlers and check normal and edge-case interactions."
    },
    {
        id: "accessibility",
        category: "implementation",
        title: "Accessibility requirements",
        pattern:
            /\b(?:accessibility|a11y|wcag|aria-[a-z-]+|screen[- ]readers?|keyboard navigation|keyboard-only|reduced motion)\b/i,
        explanation:
            "The issue mentions accessibility-related behavior that may require more than visual validation.",
        approach:
            "Review the stated accessibility requirements and test the affected interaction modes."
    },
    {
        id: "api-integration",
        category: "implementation",
        title: "API and application integration",
        pattern:
            /\b(?:api endpoints?|api routes?|rest(?:ful)? apis?|http requests?|api responses?|request and response|backend integration|frontend integration)\b/i,
        explanation:
            "The issue mentions communication between application components or services.",
        approach:
            "Review request and response contracts, error handling and integration boundaries."
    },
    {
        id: "cross-file",
        category: "implementation",
        title: "Cross-file implementation",
        pattern:
            /\b(?:multiple files|cross-file|multiple modules|multiple components|database schema|frontend and backend)\b/i,
        explanation:
            "The issue mentions changes spanning more than one part of the application.",
        approach:
            "Map the affected components and check compatibility between them."
    },
    {
        id: "debugging",
        category: "debugging",
        title: "Bug reproduction and diagnosis",
        pattern:
            /\b(?:bug|crash(?:es|ing)?|unexpected behavior|reproduc(?:e|tion|ible)|stack trace|exception|debug(?:ging)?|fails?|broken)\b/i,
        explanation:
            "The issue describes a possible defect or failure that may require reproduction and diagnosis.",
        approach:
            "Reproduce the reported behavior, isolate its cause and verify the fix."
    },
    {
        id: "browser-debugging",
        category: "debugging",
        title: "Browser and layout debugging",
        pattern:
            /\b(?:browser compatibility|horizontal overflow|layout shift|rendering issues?|flicker(?:ing)?|scroll jank)\b/i,
        explanation:
            "The issue mentions browser or rendering behavior that may require inspecting computed styles and runtime behavior.",
        approach:
            "Use browser developer tools to inspect layout, rendering and interaction behavior."
    },
    {
        id: "error-handling",
        category: "debugging",
        title: "Error and edge-case handling",
        pattern:
            /\b(?:error handling|edge cases?|timeouts?|invalid inputs?|null values?|network failures?)\b/i,
        explanation:
            "The issue mentions failure conditions or unusual inputs that may require additional debugging.",
        approach:
            "Identify failure paths and verify how the application responds to them."
    },
    {
        id: "unit-testing",
        category: "testing",
        title: "Unit testing",
        pattern:
            /\b(?:unit tests?|unit testing|test coverage)\b/i,
        explanation:
            "The issue explicitly mentions unit testing or test coverage.",
        approach:
            "Inspect existing test conventions and add focused tests for changed behavior."
    },
    {
        id: "integration-testing",
        category: "testing",
        title: "Integration and end-to-end testing",
        pattern:
            /\b(?:integration tests?|integration testing|end-to-end tests?|e2e tests?|playwright|cypress)\b/i,
        explanation:
            "The issue mentions testing interactions between application components.",
        approach:
            "Verify the affected workflow and its dependencies using integration tests."
    },
    {
        id: "regression-testing",
        category: "testing",
        title: "Regression testing",
        pattern:
            /\b(?:regression tests?|regression testing|backward compatibility|existing behavior)\b/i,
        explanation:
            "The issue mentions preserving or validating existing behavior.",
        approach:
            "Run relevant existing tests and add coverage for the changed behavior."
    },
    {
        id: "manual-validation",
        category: "testing",
        title: "Manual and acceptance validation",
        pattern:
            /\b(?:acceptance criteria|manual testing|verify|validation checklist|test cases?)\b/i,
        explanation:
            "The issue contains validation or acceptance-related language.",
        approach:
            "Convert the stated acceptance criteria into reproducible verification steps."
    },
    {
        id: "dependency-management",
        category: "dependencies",
        title: "Dependency management",
        pattern:
            /\b(?:dependency upgrade|dependency updates?|package upgrades?|package updates?|dependency conflicts?|dependency migration|upgrade dependencies)\b/i,
        explanation:
            "The issue mentions dependency changes that may introduce compatibility problems.",
        approach:
            "Inspect dependency versions, lockfiles and relevant compatibility requirements."
    },
    {
        id: "breaking-changes",
        category: "dependencies",
        title: "Breaking changes and compatibility",
        pattern:
            /\b(?:breaking changes?|deprecated|version conflicts?|api compatibility|major version upgrade)\b/i,
        explanation:
            "The issue mentions compatibility or version-related concerns.",
        approach:
            "Review migration requirements and identify affected consumers."
    },
    {
        id: "environment",
        category: "dependencies",
        title: "Build and environment configuration",
        pattern:
            /\b(?:build configuration|environment variables?|docker|webpack|vite configuration|ci\/cd|deployment configuration)\b/i,
        explanation:
            "The issue mentions tooling or environment configuration that may affect implementation.",
        approach:
            "Review the existing build and runtime configuration before changing it."
    }
];

const CATEGORY_NAMES = [
    "complexity",
    "implementation",
    "debugging",
    "testing",
    "dependencies"
];

const DIFFICULTY_ORDER = DIFFICULTY_LEVELS.map(
    level => level.name
);

// =============================================
// NORMALIZATION
// =============================================

function normalizeDifficultyLevel(value) {
    if (typeof value !== "string") {
        return null;
    }

    const key = value
        .trim()
        .toLowerCase()
        .replace(/(?:->|→|–|—)/g, " to ")
        .replace(/\s+/g, " ");

    return DIFFICULTY_ORDER.find(level => {
        const normalized = level
            .toLowerCase()
            .replace(/(?:->|→|–|—)/g, " to ")
            .replace(/\s+/g, " ");

        return normalized === key;
    }) ?? null;
}

function normalizeIssueEvidence(analysisEvidence) {
    const issue = analysisEvidence?.issue;

    if (
        !issue ||
        typeof issue !== "object" ||
        Array.isArray(issue)
    ) {
        return {
            title: "",
            description: "",
            labels: []
        };
    }

    return {
        title:
            typeof issue.title === "string"
                ? issue.title.trim()
                : "",

        description:
            typeof issue.description === "string"
                ? issue.description.trim()
                : typeof issue.body === "string"
                    ? issue.body.trim()
                    : "",

        labels: Array.isArray(issue.labels)
            ? issue.labels
                .map(label =>
                    typeof label === "string"
                        ? label
                        : label?.name
                )
                .filter(label =>
                    typeof label === "string"
                )
            : []
    };
}

// =============================================
// ISSUE EVIDENCE ENTRIES
// =============================================

function createEvidenceEntries(issue) {
    const entries = [];

    if (issue.title) {
        entries.push({
            source: "issue-title",
            section: null,
            text: issue.title
        });
    }

    let section = null;
    let excluded = false;

    for (const rawLine of issue.description.split(/\r?\n/)) {
        const line = rawLine.trim();

        if (!line) {
            continue;
        }

        const heading = line.match(/^#{1,6}\s+(.+)$/);

        if (heading) {
            section = heading[1];

            excluded =
                /out of scope|non-goals?|not required|excluded/i
                    .test(section);

            continue;
        }

        if (excluded) {
            continue;
        }

        if (
            /^(?:[-*]\s*)?(?:no\b|do not\b|don't\b|not required\b)/i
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

function createExcerpt(text, matchIndex = 0) {
    const maxLength = 240;

    if (text.length <= maxLength) {
        return text;
    }

    const start = Math.max(0, matchIndex - 80);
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

// =============================================
// CHALLENGE DETECTION
// =============================================

function detectTechnicalChallenges(entries) {
    const challenges = [];

    for (const rule of CHALLENGE_RULES) {
        const evidence = [];
        const seen = new Set();

        for (const entry of entries) {
            const match = entry.text.match(rule.pattern);

            if (!match) {
                continue;
            }

            const excerpt = createExcerpt(
                entry.text,
                match.index
            );

            const key =
                `${entry.source}:${excerpt}`;

            if (seen.has(key)) {
                continue;
            }

            seen.add(key);

            evidence.push({
                source: entry.source,
                section: entry.section,
                matchedText: match[0],
                excerpt
            });

            if (evidence.length >= 3) {
                break;
            }
        }

        if (evidence.length === 0) {
            continue;
        }

        challenges.push({
            id: rule.id,
            category: rule.category,
            title: rule.title,
            status: "potential-challenge",
            explanation: rule.explanation,
            suggestedApproach: rule.approach,
            evidence
        });
    }

    return challenges;
}

// =============================================
// IMPLEMENTATION REQUIREMENTS
// =============================================

function extractImplementationRequirements(entries) {
    const requirements = [];
    const seen = new Set();

    const actionPattern =
        /\b(?:add|implement|update|remove|replace|fix|create|modify|configure|support|ensure|refactor|migrate|validate|optimize|improve|handle|reduce|introduce)\b/i;

    const bulletPattern =
        /^(?:[-*]\s+|\d+[.)]\s+)/;

    for (const entry of entries) {
        if (entry.source !== "issue-description") {
            continue;
        }

        const action = entry.text.match(actionPattern);

        const requirementSection =
            /requirements?|acceptance criteria|tasks?|implementation|proposed solution/i
                .test(entry.section ?? "");

        if (
            !action &&
            !(requirementSection &&
                bulletPattern.test(entry.text))
        ) {
            continue;
        }

        const text = createExcerpt(
            entry.text,
            action?.index ?? 0
        );

        const key = text.toLowerCase();

        if (seen.has(key)) {
            continue;
        }

        seen.add(key);

        requirements.push({
            text,
            source: entry.source,
            section: entry.section,
            status: "candidate-requirement"
        });

        if (requirements.length >= 15) {
            break;
        }
    }

    return requirements;
}

// =============================================
// EVIDENCE SUFFICIENCY
// =============================================

function assessDifficultyEvidence(
    issue,
    entries,
    challenges,
    requirements
) {
    const descriptionEntries = entries.filter(
        entry => entry.source === "issue-description"
    );

    const usableDescription = descriptionEntries
        .map(entry => entry.text)
        .join(" ");

    const wordCount = usableDescription
        .split(/\s+/)
        .filter(Boolean)
        .length;

    const vagueDescription =
        /^(?:todo|tbd|n\/a|none|unknown|fix it|fix this|details later|see title|needs fixing)[.!?]*$/i
            .test(usableDescription.trim());

    const concreteSmallTask =
        /\b(?:typo|spelling mistake|broken link|incorrect link)\b/i
            .test(`${issue.title} ${usableDescription}`);

    const describesIncorrectBehavior =
        /\b(?:wrong|incorrect|unexpected|duplicate|duplicated|overlapping|fails?|crashes?|does not|doesn't|not working)\b/i
            .test(usableDescription);

    const describesTechnicalContext =
        /\b(?:identifier|selector|stylesheet|variant|component|function|method|parameter|property|attribute|element|configuration|rendering|request|response|validation|file|path|logo|rules?)\b/i
            .test(usableDescription);

    const concreteBehaviorReport =
        wordCount >= 15 &&
        describesIncorrectBehavior &&
        describesTechnicalContext;

    const hasScopeSignal =
        challenges.length > 0 ||
        requirements.length > 0 ||
        concreteSmallTask ||
        concreteBehaviorReport;

    const sufficient =
        Boolean(issue.title || usableDescription) &&
        wordCount >= 3 &&
        !vagueDescription &&
        hasScopeSignal;

    return {
        status:
            sufficient
                ? "sufficient"
                : "insufficient",

        confidence:
            !sufficient
                ? "insufficient"
                : wordCount >= 60 &&
                    requirements.length >= 2
                    ? "moderate"
                    : "low",

        descriptionAvailable:
            usableDescription.length > 0,

        descriptionWordCount: wordCount,

        challengeCount: challenges.length,

        requirementCount: requirements.length,

        reason:
            sufficient
                ? "The issue contains usable description and scope signals."
                : "The available issue description does not establish enough implementation scope for a reliable difficulty estimate."
    };
}

// =============================================
// PERSONALIZED COMPARISON
// =============================================

function compareDeveloperDifficulty(
    difficulty,
    profile
) {
    if (!profile || typeof profile !== "object") {
        return {
            experienceLevel: null,
            preferredDifficulty: null,
            experienceComparison: {
                status: "unknown",
                explanation:
                    "No saved developer profile is available."
            },
            preferenceComparison: {
                status: "unknown",
                explanation:
                    "No saved difficulty preference is available."
            }
        };
    }

    const normalizedProfile =
        normalizeDeveloperProfile(profile);

    const experienceLevel =
        normalizeDifficultyLevel(
            normalizedProfile.experienceLevel
        );

    const preferredDifficulty =
        normalizeDifficultyLevel(
            profile.preferred_difficulty ??
            profile.preferredDifficulty
        );

    let experienceComparison = {
        status: "unknown",
        explanation:
            "Developer experience or estimated difficulty is unavailable."
    };

    let preferenceComparison = {
        status: "unknown",
        explanation:
            "Preferred difficulty or estimated difficulty is unavailable."
    };

    if (difficulty && experienceLevel) {
        const estimatedIndex =
            DIFFICULTY_ORDER.indexOf(difficulty);

        const experienceIndex =
            DIFFICULTY_ORDER.indexOf(experienceLevel);

        const difference =
            estimatedIndex - experienceIndex;

        experienceComparison = {
            status:
                difference > 0
                    ? "above-experience"
                    : difference < 0
                        ? "below-experience"
                        : "matches-experience",

            levelDifference: difference,

            explanation:
                difference > 0
                    ? `The estimated difficulty is above your listed ${experienceLevel} experience. Additional learning or guidance may be helpful.`
                    : difference < 0
                        ? `The estimated difficulty is below your listed ${experienceLevel} experience. This does not guarantee an easy implementation.`
                        : `The estimated difficulty aligns with your listed ${experienceLevel} experience.`
        };
    }

    if (difficulty && preferredDifficulty) {
        const match = calculateDifficultyMatch(
            preferredDifficulty,
            difficulty
        );

        preferenceComparison = {
            status: "available",
            ...match,

            explanation:
                `${match.difficultyDirection}. ` +
                "This compares difficulty preferences, not actual ability."
        };
    }

    return {
        experienceLevel,
        preferredDifficulty,
        experienceComparison,
        preferenceComparison
    };
}

// =============================================
// BREAKDOWN EXPLANATIONS
// =============================================

function explainDifficultyBreakdown(
    estimate,
    challenges,
    requirements,
    entries
) {
    const definitions = [
        {
            key: "complexity",
            title: "Technical complexity",
            description:
                "Technical complexity signals identified by the existing difficulty engine.",
            categories: ["complexity"]
        },
        {
            key: "requirements",
            title: "Implementation requirements",
            description:
                "Requirement signals identified in the issue description.",
            categories: ["implementation"]
        },
        {
            key: "implementationSteps",
            title: "Implementation steps",
            description:
                "Implementation action and step signals identified by the existing engine.",
            categories: ["implementation"]
        },
        {
            key: "technologies",
            title: "Technology breadth",
            description:
                "Additional complexity associated with multiple identified technologies.",
            categories: []
        },
        {
            key: "crossFileChanges",
            title: "Cross-file changes",
            description:
                "Signals indicating changes across application components or files.",
            categories: ["implementation"]
        },
        {
            key: "testing",
            title: "Testing requirements",
            description:
                "Testing signals identified by the existing difficulty engine.",
            categories: ["testing"]
        },
        {
            key: "dependencies",
            title: "Dependency challenges",
            description:
                "Dependency and compatibility signals identified by the existing engine.",
            categories: ["dependencies"]
        },
        {
            key: "labelModifier",
            title: "GitHub label adjustment",
            description:
                "Any label adjustment applied by the existing engine.",
            categories: []
        }
    ];

    return definitions.map(definition => {
        const score =
            estimate.breakdown[definition.key] ?? 0;

        let evidence = challenges
            .filter(challenge =>
                definition.categories.includes(
                    challenge.category
                )
            )
            .flatMap(challenge => challenge.evidence);

        if (
            definition.key === "requirements" ||
            definition.key === "implementationSteps"
        ) {
            evidence = requirements.map(item => ({
                source: item.source,
                section: item.section,
                excerpt: item.text
            }));
        }

        if (definition.key === "technologies") {
            evidence = [];

            for (const technology of estimate.technologies) {
                if (typeof technology !== "string") {
                    continue;
                }

                const escaped = technology.replace(
                    /[.*+?^${}()|[\]\\]/g,
                    "\\$&"
                );

                const pattern = new RegExp(
                    `(?:^|[^\\w])(${escaped})(?=$|[^\\w])`,
                    "i"
                );

                const entry = entries.find(item =>
                    pattern.test(item.text)
                );

                if (entry) {
                    const match = entry.text.match(pattern);

                    evidence.push({
                        source: entry.source,
                        section: entry.section,
                        excerpt: createExcerpt(
                            entry.text,
                            match?.index
                        )
                    });
                }
            }
        }

        return {
            component: definition.key,
            title: definition.title,
            score,

            status:
                score !== 0
                    ? "signal-detected"
                    : "no-scoring-signal",

            explanation:
                score !== 0
                    ? definition.description
                    : "No scoring contribution was detected for this component. This does not establish that the challenge is absent.",

            evidence:
                score !== 0
                    ? evidence.slice(0, 5)
                    : [],

            evidenceType:
                score !== 0 && evidence.length > 0
                    ? "supporting-issue-context"
                    : "engine-summary"
        };
    });
}

// =============================================
// CHALLENGE GROUPING
// =============================================

function groupChallenges(challenges) {
    return Object.fromEntries(
        CATEGORY_NAMES.map(category => {
            const items = challenges.filter(
                challenge =>
                    challenge.category === category
            );

            return [
                category,
                {
                    status:
                        items.length > 0
                            ? "signals-detected"
                            : "not-established",

                    count: items.length,
                    items,

                    explanation:
                        items.length > 0
                            ? "Potential challenges identified from issue evidence."
                            : "No specific challenge was established from the available evidence."
                }
            ];
        })
    );
}

// =============================================
// MAIN DIFFICULTY ANALYSIS
// =============================================

function assessImplementationScope(
    entries,
    challenges,
    requirements
) {
    const text = entries
        .map(entry => entry.text)
        .join("\n");

    const challengeIds = new Set(
        challenges.map(item => item.id)
    );

    const frontendScope =
        /\b(?:frontend|user interface|search input|dropdowns?|pagination controls|client-side)\b/i
            .test(text);

    const backendScope =
        /\b(?:backend|api routes?|api endpoints?|api responses?|server-side|database queries|query parameters)\b/i
            .test(text);

    const capabilities = [
        "combined-filtering",
        "keyword-search",
        "pagination",
        "request-ordering",
        "session-persistence",
        "pagination-validation"
    ].filter(id => challengeIds.has(id));

    const crossLayerScope =
        frontendScope && backendScope;

    const substantialScope =
        (
            crossLayerScope &&
            capabilities.length >= 2 &&
            requirements.length >= 2
        ) ||
        (
            capabilities.length >= 3 &&
            requirements.length >= 3
        );

    const reasons = [];

    if (crossLayerScope) {
        reasons.push(
            "The issue describes changes across frontend and backend application layers."
        );
    }

    if (capabilities.length >= 2) {
        reasons.push(
            "Multiple distinct technical implementation requirements were detected."
        );
    }

    if (challengeIds.has("request-ordering")) {
        reasons.push(
            "The issue includes asynchronous request ordering requirements."
        );
    }

    return {
        frontendScope,
        backendScope,
        crossLayerScope,
        capabilities,
        substantialScope,
        reasons
    };
}

function analyzeDifficultyAndChallenges(
    analysisEvidence,
    profile = null
) {
    const issue =
        normalizeIssueEvidence(analysisEvidence);

    const entries = createEvidenceEntries(issue);

    const challenges =
        detectTechnicalChallenges(entries);

    const requirements =
        extractImplementationRequirements(entries);

    const evidenceAssessment =
        assessDifficultyEvidence(
            issue,
            entries,
            challenges,
            requirements
        );

    const limitations = [];

    const upstreamLimitations =
        analysisEvidence?.evidence?.limitations;

    if (Array.isArray(upstreamLimitations)) {
        limitations.push(...upstreamLimitations);
    }

    limitations.push(
        "Difficulty is estimated using the existing rule-based engine, not measured implementation effort."
    );

    limitations.push(
        "Technical challenges are potential challenges inferred from issue text."
    );

    limitations.push(
        "Repository file contents have not been inspected by this assessment."
    );

    limitations.push(
        "An undetected challenge must not be interpreted as an absent challenge."
    );

    if (!profile) {
        limitations.push(
            "Saved developer profile is unavailable."
        );
    }

    const commonResult = {
        analysisMethod: ANALYSIS_METHOD,

        evidenceAssessment,

        implementationRequirements: requirements,

        technicalChallenges:
            groupChallenges(challenges),

        summary: {
            totalChallenges: challenges.length,
            implementationRequirementCount:
                requirements.length
        }
    };

    // Do not turn missing evidence into an easy issue.
    if (
        evidenceAssessment.status === "insufficient"
    ) {
        return {
            ...commonResult,

            assessmentStatus:
                "insufficient-evidence",

            difficulty: null,
            difficultyScore: null,
            technologies: [],
            breakdown: null,
            breakdownExplanation: [],
            reasons: [],

            developerComparison:
                compareDeveloperDifficulty(
                    null,
                    profile
                ),

            limitations: [
                ...limitations,
                evidenceAssessment.reason
            ]
        };
    }

    // Use the same skill extraction and difficulty
    // estimation pipeline as Contribution Fit.
    const extractedSkills = extractIssueSkills(issue);

    const estimate = estimateDifficulty(
        issue,
        extractedSkills
    );

    const implementationScope =
        assessImplementationScope(
            entries,
            challenges,
            requirements
        );

    const baseDifficulty = estimate.difficulty;

    const baseDifficultyIndex =
        DIFFICULTY_ORDER.indexOf(baseDifficulty);

    const intermediateIndex =
        DIFFICULTY_ORDER.indexOf("Intermediate");

    const scopeAdjusted =
        evidenceAssessment.confidence === "moderate" &&
        implementationScope.substantialScope &&
        baseDifficultyIndex >= 0 &&
        intermediateIndex >= 0 &&
        baseDifficultyIndex < intermediateIndex;

    const assessedDifficulty =
        scopeAdjusted
            ? "Intermediate"
            : baseDifficulty;

    const difficultyReasons = [
        ...estimate.reasons,
        ...implementationScope.reasons
    ];

    if (scopeAdjusted) {
        difficultyReasons.push(
            "The Intelli Analysis difficulty was adjusted to Intermediate because the documented implementation scope contains multiple distinct technical requirements."
        );
    }

    const developerComparison =
        compareDeveloperDifficulty(
            assessedDifficulty,
            profile
        );

    return {
        ...commonResult,

        assessmentStatus: "available",

        difficulty: assessedDifficulty,

        // Preserve the existing engine's numeric
        // score instead of inventing a new score.

        difficultyScore:
            estimate.difficultyScore,

        baseDifficulty,

        difficultyScoreBasis:
            "base-difficulty-engine",

        scopeAdjusted,

        implementationScope,

        technologies:
            estimate.technologies,

        breakdown:
            estimate.breakdown,

        breakdownExplanation:
            explainDifficultyBreakdown(
                estimate,
                challenges,
                requirements,
                entries
            ),

        signals: estimate.signals,

        reasons: [...new Set(difficultyReasons)],

        developerComparison,

        limitations
    };
}

// =============================================
// SAVED PROFILE ANALYSIS
// =============================================

async function getPersonalizedDifficultyAnalysis(
    userId,
    analysisEvidence,
    options = {}
) {
    if (
        typeof userId !== "string" ||
        !userId.trim()
    ) {
        const error = new Error(
            "A valid userId is required."
        );

        error.code = "INVALID_USER_ID";
        error.status = 400;
        error.statusCode = 400;

        throw error;
    }

    const { loadProfile } = options;

    if (typeof loadProfile !== "function") {
        const error = new Error(
            "A saved profile loader is required."
        );

        error.code = "PROFILE_LOADER_REQUIRED";
        error.status = 500;
        error.statusCode = 500;

        throw error;
    }

    const profile = await loadProfile(
        userId.trim()
    );

    if (!profile) {
        const error = new Error(
            "Developer profile was not found."
        );

        error.code = "PROFILE_NOT_FOUND";
        error.status = 404;
        error.statusCode = 404;

        throw error;
    }

    return analyzeDifficultyAndChallenges(
        analysisEvidence,
        profile
    );
}

// =============================================
// EXPORTS
// =============================================

export {
    normalizeDifficultyLevel,
    normalizeIssueEvidence,
    createEvidenceEntries,
    detectTechnicalChallenges,
    extractImplementationRequirements,
    assessDifficultyEvidence,
    compareDeveloperDifficulty,
    analyzeDifficultyAndChallenges,
    getPersonalizedDifficultyAnalysis
};
