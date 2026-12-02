const EFFORT_RANGES = {
    beginner: [1, 3],
    intermediate: [3, 8],
    advanced: [8, 20]
};

// =============================================
// SHARED UTILITIES
// =============================================

function asArray(value) {
    return Array.isArray(value) ? value : [];
}

function cleanText(value) {
    return typeof value === "string"
        ? value.trim()
        : "";
}

function uniqueStrings(values) {
    return [...new Set(
        values.map(cleanText).filter(Boolean)
    )];
}

function getSkillNames(items) {
    return uniqueStrings(
        asArray(items).map(item =>
            typeof item === "string"
                ? item
                : item?.skill ?? item?.name
        )
    );
}

function hasContributionBlockers(recommendation) {
    return asArray(
        recommendation?.availability?.blockers
    ).length > 0;
}

function hasInsufficientEvidence(context) {
    return (
        context.recommendation?.status ===
            "insufficient-evidence" ||

        context.skillAnalysis?.assessmentStatus ===
            "insufficient-evidence" ||

        context.difficultyAnalysis?.assessmentStatus ===
            "insufficient-evidence" ||

        context.difficultyAnalysis?.evidenceAssessment?.status ===
            "insufficient"
    );
}

// =============================================
// TIME AND EFFORT ESTIMATION
// =============================================

function estimateContributionEffort(context = {}) {
    const {
        profile = {},
        difficultyAnalysis = {},
        skillAnalysis = {},
        recommendation = {}
    } = context;

    const rawHours =
        profile.weekly_hours ??
        profile.weeklyHours;

    const numericHours = Number(rawHours);

    const weeklyHours =
        rawHours != null &&
        (
            typeof rawHours === "number" ||
            typeof rawHours === "string"
        ) &&
        String(rawHours).trim() !== "" &&
        Number.isFinite(numericHours) &&
        numericHours >= 0
            ? numericHours
            : null;

    const difficulty = cleanText(
        difficultyAnalysis.difficulty ??
        difficultyAnalysis.level
    ).toLowerCase();

    const confidence = cleanText(
        difficultyAnalysis.evidenceAssessment?.confidence
    ).toLowerCase();

    const unavailable = reason => ({
        status: "not-established",

        minHours: null,
        maxHours: null,

        openEnded: false,

        weeklyHours,

        minWeeklyPercentage: null,
        maxWeeklyPercentage: null,

        availabilityStatus:
            weeklyHours === 0
                ? "no-availability"
                : "unknown",

        confidence:
            confidence || "not-established",

        reason,

        method: "heuristic-planning-range",

        factors: [],

        disclaimer:
            "Additional technical evidence is required before estimating implementation effort."
    });

    if (hasContributionBlockers(recommendation)) {
        return unavailable(
            "Resolve contribution blockers before planning implementation."
        );
    }

    if (
        hasInsufficientEvidence(context) ||
        !["moderate", "high"].includes(confidence)
    ) {
        return unavailable(
            "The available technical evidence does not support a reliable planning range."
        );
    }

    const baseRange = EFFORT_RANGES[difficulty];

    if (!baseRange) {
        return unavailable(
            "Implementation difficulty has not been established."
        );
    }

    let [minHours, maxHours] = baseRange;

    const factors = [
        `Initial planning range based on ${difficulty} difficulty.`
    ];

    const experience = cleanText(
        profile.experience ??
        profile.experienceLevel
    ).toLowerCase();

    const partialCount =
        asArray(
            skillAnalysis.partiallyMatchedSkills
        ).length;

    const confirmedGaps =
        asArray(skillAnalysis.missingSkills).filter(
            skill =>
                skill?.knowledgeStatus ===
                "self-reported-not-known"
        ).length;

    if (
        experience === "beginner" &&
        difficulty !== "beginner"
    ) {
        maxHours += 2;

        factors.push(
            "Additional familiarization time for the developer's experience level."
        );
    }

    if (partialCount > 0) {
        maxHours += Math.min(partialCount, 3);

        factors.push(
            "Additional preparation time for partially matched skills."
        );
    }

    if (confirmedGaps > 0) {
        minHours += Math.min(confirmedGaps, 3);

        maxHours += Math.min(
            confirmedGaps * 2,
            6
        );

        factors.push(
            "Preparation allowance for self-reported knowledge gaps."
        );
    }

    let availabilityStatus = "unknown";

    let minWeeklyPercentage = null;
    let maxWeeklyPercentage = null;

    if (weeklyHours === 0) {
        availabilityStatus = "no-availability";

    } else if (weeklyHours > 0) {
        minWeeklyPercentage = Math.round(
            minHours / weeklyHours * 100
        );

        maxWeeklyPercentage = Math.round(
            maxHours / weeklyHours * 100
        );

        if (difficulty === "advanced") {
            availabilityStatus =
                minHours > weeklyHours
                    ? "multi-week"
                    : "may-exceed";

        } else if (maxHours <= weeklyHours) {
            availabilityStatus = "fits";

        } else if (minHours <= weeklyHours) {
            availabilityStatus = "may-exceed";

        } else {
            availabilityStatus = "multi-week";
        }
    }

    return {
        status: "estimated",

        minHours,
        maxHours,

        openEnded: difficulty === "advanced",

        weeklyHours,

        minWeeklyPercentage,
        maxWeeklyPercentage,

        availabilityStatus,

        confidence,

        method: "heuristic-planning-range",

        factors,

        disclaimer:
            "Approximate planning guidance, not a measured or guaranteed completion time."
    };
}

// =============================================
// VERIFIED GITHUB FILE NAVIGATION
// =============================================

function validRepositoryName(value) {
    return (
        typeof value === "string" &&

        /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/
            .test(value) &&

        value.split("/").every(
            part =>
                part !== "." &&
                part !== ".."
        )
    );
}

function validRepositoryPath(value) {
    return (
        typeof value === "string" &&

        value.length > 0 &&

        !value.includes("\\") &&

        !/[\u0000-\u001f\u007f]/.test(value) &&

        value.split("/").every(
            part =>
                part.length > 0 &&
                part !== "." &&
                part !== ".."
        )
    );
}

function encodeRepositoryPath(path) {
    return path
        .split("/")
        .map(encodeURIComponent)
        .join("/");
}

function buildRepositoryNavigation(
    evidence = {},
    relevantFiles = {}
) {
    const repository = evidence.repository ?? {};

    const fullName =
        repository.fullName ??
        repository.full_name;

    if (!validRepositoryName(fullName)) {
        return {
            repositoryUrl: null,
            targets: [],
            unverifiedReferences: []
        };
    }

    const repositoryUrl =
        `https://github.com/${fullName}`;

    const branch = cleanText(
        repository.defaultBranch ??
        repository.default_branch
    );

    // A Git tree SHA is not necessarily a commit SHA.
    // Use the repository's default branch for navigation.

    const treeReference =
        validRepositoryPath(branch)
            ? branch
            : "";

    const explicit = asArray(
        relevantFiles.explicitlyReferencedFiles
    );

    const inferred = asArray(
        relevantFiles.inferredRelevantFiles
    );

    const verifiedPaths = new Set(
        asArray(relevantFiles.verifiedFiles)
            .filter(
                file => file?.verified === true
            )
            .map(file => file.path)
    );

    const targets = [];
    const seen = new Set();

    function addTarget(file, relevance) {
        const path = file?.path;

        if (
            !validRepositoryPath(path) ||
            !verifiedPaths.has(path) ||
            seen.has(path)
        ) {
            return;
        }

        seen.add(path);

        const reason = cleanText(
            file.reason ??
            file.relevanceReason
        );

        targets.push({
            path,

            relevance,

            verified: true,

            reason:
                reason ||
                (
                    relevance === "explicit"
                        ? "Referenced by the issue and observed in the repository tree."
                        : "Potential inspection target inferred from available evidence."
                ),

            url: treeReference
                ? `${repositoryUrl}/blob/${encodeRepositoryPath(
                    treeReference
                )}/${encodeRepositoryPath(path)}`
                : null
        });
    }

    // Explicit references always receive priority.

    explicit.forEach(
        file => addTarget(file, "explicit")
    );

    inferred.forEach(
        file => addTarget(file, "inferred")
    );

    return {
        repositoryUrl,

        targets: targets.slice(0, 5),

        unverifiedReferences: uniqueStrings(
            asArray(
                relevantFiles.unverifiedReferences
            ).map(file =>
                typeof file === "string"
                    ? file
                    : file?.path ?? file?.reference
            )
        ).slice(0, 5)
    };
}

// =============================================
// ISSUE CONTEXT AND CLASSIFICATION
// =============================================

function getIssueContext(context = {}) {
    const evidence = context.evidence ?? {};
    const issue = evidence.issue ?? {};

    const title = cleanText(issue.title);

    const description =
        cleanText(issue.description) ||
        cleanText(issue.body);

    const comments = asArray(evidence.comments)
        .map(comment =>
            cleanText(
                comment?.body ??
                comment?.description
            )
        )
        .filter(Boolean);

    const labels = asArray(issue.labels)
        .map(label =>
            typeof label === "string"
                ? label
                : label?.name
        )
        .filter(Boolean)
        .join(" ");

    const combinedText = [
        description,
        ...comments
    ].join("\n");

    const classificationText = [
        title,
        labels
    ].join(" ");

    const text = [
        title,
        combinedText,
        labels
    ].join("\n");

    // WORKSPACE_ACCURACY_V2

    const bugPattern =
        /\b(?:bug|incorrect|unexpected|crash(?:es|ed|ing)?|regression|not working|broken|fix(?:es|ing)?|fails?|failure)\b/i;

    const documentationPattern =
        /\b(?:documentation|readme|docs|typo|spelling|installation instructions?|usage guide)\b/i;

    const documentationAction =
        /\b(?:add|update|improve|fix|correct|write|revise|document|clarify|expand)\s+(?:(?:the|a|new|existing|project)\s+)*(?:documentation|readme|docs|typos?|instructions?|guides?|examples?)\b/i;

    const featurePattern =
        /\b(?:feature|enhancement|feature request|add support|support for|implement|introduce|enable|extend|add)\b/i;

    const refactorPattern =
        /\b(?:refactor(?:ing)?|cleanup|clean up|code quality)\b/i;

    const implementationPattern =
        /\b(?:filtering|filters?|keyword search|pagination|paginated|api endpoints?|api routes?|authentication|authorization|frontend|backend|database queries|user interface|request handling|application functionality)\b/i;

    const testingPattern =
        /\b(?:end-to-end tests?|e2e tests?|unit tests?|integration tests?|test coverage|persistence checks|playwright|cypress)\b/i;

    const titleAndLabels = classificationText;

    const scopeText = description
        .split(/\r?\n/)
        .filter(line =>
            !/^\s*(?:[-*]\s*)?(?:no changes? to|do not|don't|not required)\b/i
                .test(line)
        )
        .join("\n");

    const explicitDocumentationTask =
        documentationAction.test(title) ||
        /^(?:docs?|documentation|readme)\s*[:\-]/i
            .test(title);

    const implementationScope =
        implementationPattern.test(title) ||
        (
            implementationPattern.test(scopeText) &&
            /\b(?:add|implement|introduce|enable|extend|support)\b/i
                .test(titleAndLabels + " " + scopeText)
        );

    let type = "general";

    // Classify the primary requested outcome, rather
    // than incidental keywords in acceptance criteria.

    if (explicitDocumentationTask) {
        type = "documentation";

    } else if (refactorPattern.test(titleAndLabels)) {
        type = "refactor";

    } else if (bugPattern.test(titleAndLabels)) {
        type = "bug";

    } else if (
        testingPattern.test(title) &&
        !implementationPattern.test(title)
    ) {
        type = "testing";

    } else if (
        featurePattern.test(titleAndLabels) ||
        implementationScope
    ) {
        type = "feature";

    } else if (
        documentationPattern.test(titleAndLabels)
    ) {
        type = "documentation";

    } else if (bugPattern.test(scopeText)) {
        type = "bug";

    } else if (
        featurePattern.test(scopeText) &&
        implementationPattern.test(scopeText)
    ) {
        type = "feature";

    } else if (testingPattern.test(scopeText)) {
        type = "testing";

    } else if (refactorPattern.test(scopeText)) {
        type = "refactor";

    } else if (
        documentationAction.test(scopeText)
    ) {
        type = "documentation";
    }

    return {
        title,
        description,
        comments,
        labels,
        combinedText,
        text,
        type
    };
}

// =============================================
// MISSING CONTEXT AND INVESTIGATION PROMPTS
// =============================================

function buildInvestigationPrompts(context = {}) {
    const issue = getIssueContext(context);

    const prompts = [];

    function addPrompt(id, label, question) {
        if (
            prompts.some(
                prompt => prompt.id === id
            )
        ) {
            return;
        }

        prompts.push({
            id,
            label,
            question
        });
    }

    if (
        hasContributionBlockers(
            context.recommendation
        )
    ) {
        return {
            status: "blocked",

            prompts: [],

            question: "",

            disclaimer:
                "Resolve contribution availability before beginning implementation."
        };
    }

    if (!issue.description) {
        addPrompt(
            "description",

            "No issue description was available",

            "Could you provide more details about the requested change?"
        );

    } else if (
        issue.description.length < 40 &&
        hasInsufficientEvidence(context)
    ) {
        addPrompt(
            "description",

            "The implementation requirements are not sufficiently described.",

            "Could you clarify the intended change and its acceptance criteria?"
        );
    }

    const hasExpectedBehavior =
        /\b(expected|should|acceptance criteria|desired behavior|intended behavior|supposed to)\b/i
            .test(issue.combinedText);

    if (issue.type === "bug") {
        const hasReproduction =
            /\b(reproduce|reproduction|reproducible example|minimal reproduction)\b/i
                .test(issue.combinedText);

        if (!hasReproduction) {
            addPrompt(
                "reproduction",

                "Reproduction instructions were not detected",

                "Could you share the steps or conditions needed to reproduce this behavior?"
            );
        }

        if (!hasExpectedBehavior) {
            addPrompt(
                "expected-behavior",

                "Expected behavior or acceptance criteria were not detected",

                "What should happen instead of the currently reported behavior?"
            );
        }

        const indicatesRuntimeError =
            /\b(crash(?:es|ed|ing)?|exception|runtime error|stack trace|traceback|uncaught)\b/i
                .test(issue.text);

        const hasErrorOutput =
            /(?:^|\n)\s*at\s+[\w.$<>]+\s*\(|Traceback\s*\(most recent call last\)|(?:TypeError|ReferenceError|SyntaxError|RuntimeError|ValueError|Exception|Error)\s*:\s*\S/i
                .test(issue.combinedText);

        if (
            indicatesRuntimeError &&
            !hasErrorOutput
        ) {
            addPrompt(
                "error-details",

                "Diagnostic logs or stack trace were not detected",

                "Could you share the relevant error output or stack trace, with sensitive information removed?"
            );
        }
    }

    if (issue.type === "feature") {
        const hasAcceptanceCriteria =
            /acceptance criteria|requirements|expected behavior|expected result|should support|must support/i
                .test(issue.combinedText);

        if (!hasAcceptanceCriteria) {
            addPrompt(
                "acceptance-criteria",

                "Feature acceptance criteria are unclear.",

                "What behavior and edge cases should the proposed feature support?"
            );
        }
    }

    if (
        issue.type === "documentation" &&
        hasInsufficientEvidence(context)
    ) {
        const hasDocumentationScope =
            /installation|configuration|usage|example|tutorial|readme|section|instructions|guide/i
                .test(issue.combinedText);

        if (!hasDocumentationScope) {
            addPrompt(
                "documentation-scope",

                "The affected documentation section is unclear.",

                "Which documentation section or example should be updated?"
            );
        }
    }

    if (issue.type === "refactor") {
        const hasCompatibilityRequirements =
            /preserve|backward compatible|unchanged|compatibility|existing behavior/i
                .test(issue.combinedText);

        if (!hasCompatibilityRequirements) {
            addPrompt(
                "compatibility",

                "Compatibility requirements are unclear.",

                "Which existing behavior and interfaces must remain unchanged?"
            );
        }
    }

    if (
        issue.type === "general" &&
        !hasExpectedBehavior &&
        hasInsufficientEvidence(context)
    ) {
        addPrompt(
            "expected-behavior",

            "Expected behavior or acceptance criteria were not detected",

            "What is the expected result or acceptance criteria for this issue?"
        );
    }

    // Missing file references are not automatically
    // considered missing requirements.

    if (
        hasInsufficientEvidence(context) &&

        issue.type !== "documentation" &&

        asArray(
            context.relevantFiles
                ?.explicitlyReferencedFiles
        ).length === 0 &&

        asArray(
            context.relevantFiles
                ?.inferredRelevantFiles
        ).length === 0
    ) {
        addPrompt(
            "source-location",

            "No reliable source file inspection target was established.",

            "Is there a particular component or source file you recommend investigating?"
        );
    }

    if (
        hasInsufficientEvidence(context) &&
        prompts.length === 0
    ) {
        addPrompt(
            "implementation-scope",

            "Implementation scope remains uncertain",

            "Could you clarify the intended implementation scope and how the change should be validated?"
        );
    }

    const selected = prompts.slice(0, 4);

    const question = selected.length
        ? [
            "Hi! I'm interested in contributing to this issue.",

            "",

            "Before I start, could you help clarify the following?",

            "",

            ...selected.map(
                item => `- ${item.question}`
            ),

            "",

            "Thanks! This would help me investigate the issue correctly."
        ].join("\n")
        : "";

    return {
        status: selected.length
            ? "clarification-suggested"
            : "no-specific-prompt",

        prompts: selected,

        question,

        disclaimer:
            "Review the existing discussion before posting. Information may already exist in linked resources or discussions not retrieved by the analysis."
    };
}

// =============================================
// PERSONALIZED PREPARATION
// =============================================

function buildPreparation(context = {}) {
    const skills = context.skillAnalysis ?? {};

    const matched = getSkillNames(
        skills.matchedSkills
    );

    const partial = getSkillNames(
        skills.partiallyMatchedSkills
    );

    const unlisted = getSkillNames(
        asArray(skills.missingSkills).filter(
            item =>
                item?.knowledgeStatus !==
                "self-reported-not-known"
        )
    );

    const confirmedGaps = getSkillNames(
        asArray(skills.missingSkills).filter(
            item =>
                item?.knowledgeStatus ===
                "self-reported-not-known"
        )
    );

    const challenges = [];

    const groups =
        context.difficultyAnalysis
            ?.technicalChallenges ??
        {};

    for (const group of Object.values(groups)) {
        for (const item of asArray(group?.items)) {
            const text =
                typeof item === "string"
                    ? cleanText(item)
                    : cleanText(
                        item?.title ??
                        item?.description ??
                        item?.explanation
                    );

            if (text) {
                challenges.push(text);
            }
        }
    }

    return {
        matched,

        partial,

        unlisted,

        confirmedGaps,

        challenges:
            uniqueStrings(challenges).slice(0, 3)
    };
}

// =============================================
// ISSUE-SPECIFIC CONTRIBUTION PLANS
// =============================================

const CONTRIBUTION_PLANS = {
    testing: {
        understand: {
            title: "Understand the testing scope",

            description:
                "Identify the workflows, expected behavior and acceptance criteria that require test coverage."
        },

        implement: {
            title: "Implement the required tests",

            description:
                "Follow the existing test conventions and cover the requested workflows, failure conditions and persistence behavior where applicable."
        },

        validate: {
            title: "Run and validate the tests",

            description:
                "Run the relevant test suite, investigate failures and confirm that the tests reliably validate the requested behavior."
        }
    },

    bug: {
        understand: {
            title:
                "Reproduce the reported behavior",

            description:
                "Reproduce the issue and compare the actual behavior with the expected result."
        },

        implement: {
            title:
                "Fix the underlying cause",

            description:
                "Identify the cause of the incorrect behavior and implement a focused fix without changing unrelated functionality."
        },

        validate: {
            title:
                "Verify the fix",

            description:
                "Repeat the original reproduction scenario, check related behavior and run applicable regression tests."
        }
    },

    feature: {
        understand: {
            title:
                "Confirm feature requirements",

            description:
                "Establish the expected behavior, acceptance criteria and supported use cases."
        },

        implement: {
            title:
                "Implement the requested feature",

            description:
                "Extend the existing implementation while preserving unrelated behavior and following repository conventions."
        },

        validate: {
            title:
                "Validate feature behavior",

            description:
                "Test the expected use cases, edge cases and compatibility with existing functionality."
        }
    },

    documentation: {
        understand: {
            title:
                "Identify the documentation gap",

            description:
                "Confirm which instructions, examples or explanations need correction."
        },

        implement: {
            title:
                "Update the documentation",

            description:
                "Make accurate, focused changes using the repository's documentation conventions."
        },

        validate: {
            title:
                "Verify documentation accuracy",

            description:
                "Check links, examples, formatting and instructions against the current implementation."
        }
    },

    refactor: {
        understand: {
            title:
                "Establish existing behavior",

            description:
                "Understand the current implementation and identify behavior that must remain unchanged."
        },

        implement: {
            title:
                "Refactor the implementation",

            description:
                "Improve the identified code without introducing unrelated functionality changes."
        },

        validate: {
            title:
                "Verify behavioral compatibility",

            description:
                "Run existing tests and confirm that supported interfaces and behavior remain unchanged."
        }
    },

    general: {
        understand: {
            title:
                "Understand the contribution",

            description:
                "Confirm the requirements and expected outcome before editing."
        },

        implement: {
            title:
                "Implement a focused solution",

            description:
                "Make the smallest appropriate change that satisfies the confirmed requirements."
        },

        validate: {
            title:
                "Validate the contribution",

            description:
                "Run applicable checks, review the diff and prepare the contribution for review."
        }
    }
};

// =============================================
// ACTIONABLE CONTRIBUTION ROADMAP
// =============================================

function buildFeatureGuidance(issue) {
    const text = issue.title + "\n" + issue.description;

    const implementation = [];
    const validation = [];

    if (/\b(?:filtering|filters?)\b/i.test(text)) {
        implementation.push(
            "Implement the specified filters and their combination rules."
        );

        validation.push(
            "Check individual and combined filters."
        );
    }

    if (/\b(?:keyword search|search terms?|search input|search functionality)\b/i.test(text)) {
        implementation.push(
            "Implement keyword matching according to the specified search behavior."
        );

        validation.push(
            "Check matching and non-matching keywords."
        );
    }

    if (/\bcase-insensitive\b/i.test(text)) {
        validation.push(
            "Verify case-insensitive matching."
        );
    }

    if (/\bliteral (?:text|keyword|search|matching)\b/i.test(text)) {
        validation.push(
            "Verify that search input is treated as literal text."
        );
    }

    if (/\b(?:pagination|paginated|page size|pageSize|totalPages)\b/i.test(text)) {
        implementation.push(
            "Coordinate pagination with the filtered result set and response metadata."
        );

        validation.push(
            "Check page boundaries, pagination defaults and result counts."
        );
    }

    if (/\b(?:frontend|user interface|search input|dropdowns?|pagination controls)\b/i.test(text)) {
        implementation.push(
            "Connect the affected interface controls to the updated application behavior."
        );
    }

    if (/\b(?:older search requests|stale requests?|out-of-order responses?|race conditions?|latest request)\b/i.test(text)) {
        implementation.push(
            "Prevent outdated responses from replacing newer results."
        );

        validation.push(
            "Check rapid input changes and out-of-order responses."
        );
    }

    if (/\b(?:empty results?|empty states?|no trips match|no results?|no matches)\b/i.test(text)) {
        validation.push(
            "Verify the empty-result state."
        );
    }

    if (/\b(?:eslint|linting|lint checks?)\b/i.test(text)) {
        validation.push(
            "Run the repository's documented lint checks."
        );
    }

    return {
        implementation: uniqueStrings(implementation),
        validation: uniqueStrings(validation)
    };
}

function buildWorkspaceRoadmap(
    context = {},
    navigation = {},
    preparation = {}
) {
    if (
        hasContributionBlockers(
            context.recommendation
        )
    ) {
        return [
            {
                id: "resolve-blockers",

                title:
                    "Resolve contribution blockers",

                description:
                    "Review repository availability and coordinate with maintainers before starting work."
            }
        ];
    }

    if (hasInsufficientEvidence(context)) {
        return [
            {
                id: "clarify",

                title:
                    "Clarify the requirements",

                description:
                    "Review the issue discussion and resolve the investigation questions."
            },

            {
                id: "explore",

                title:
                    "Locate the affected code",

                description:
                    "Read the contribution guide and investigate the relevant repository components."
            },

            {
                id: "confirm-scope",

                title:
                    "Confirm implementation scope",

                description:
                    "Identify the required changes and establish acceptance criteria before implementation."
            },

            {
                id: "reassess",

                title:
                    "Reassess contribution readiness",

                description:
                    "Run Intelli Analysis again after additional technical evidence becomes available."
            }
        ];
    }

    const issue = getIssueContext(context);

    const targets = asArray(
        navigation.targets
    ).filter(
        file =>
            file?.verified === true &&
            validRepositoryPath(file.path)
    );

    const preparationSkills = uniqueStrings([
        ...asArray(preparation.partial),

        ...asArray(preparation.confirmedGaps)
    ]).slice(0, 3);

    const unlistedSkills = uniqueStrings(
        asArray(preparation.unlisted)
    ).slice(0, 3);

    const backendTesting = uniqueStrings(
        asArray(
            context.suggestedApproach
                ?.testingStrategy
        )
    ).slice(0, 2);

    const targetDescription = targets.length
        ? `Inspect ${targets
            .slice(0, 5)
            .map(file => file.path)
            .join(", ")}. Confirm relevance before editing.`
        : "Locate the affected component using the issue description and repository structure.";

    const preparationDescription =
        preparationSkills.length
            ? `Review ${preparationSkills.join(", ")} before implementation.`
            : "Review the existing implementation and repository conventions.";

    const selfAssessmentDescription =
        unlistedSkills.length
            ? `Check your familiarity with ${unlistedSkills.join(", ")}; these skills are not established by your saved profile.`
            : "";

    const plan =
        CONTRIBUTION_PLANS[issue.type] ??
        CONTRIBUTION_PLANS.general;

    const featureGuidance =
        issue.type === "feature"
            ? buildFeatureGuidance(issue)
            : {
                implementation: [],
                validation: []
            };

    const implementationDescription = uniqueStrings([
        plan.implement.description,
        ...featureGuidance.implementation
    ]).join(" ");

    const validationDescription = uniqueStrings([
        plan.validate.description,
        ...featureGuidance.validation,
        ...backendTesting
    ]).join(" ");

    return [
        {
            id: "understand",

            title: plan.understand.title,

            description:
                plan.understand.description
        },

        {
            id: "inspect",

            title: "Inspect and prepare",

            description: [
                targetDescription,

                preparationDescription,

                selfAssessmentDescription
            ].filter(Boolean).join(" ")
        },

        {
            id: "implement",

            title: plan.implement.title,

            description:
                implementationDescription
        },

        {
            id: "validate",

            title: plan.validate.title,

            description:
                validationDescription
        }
    ];
}

// =============================================
// COMPLETE CONTRIBUTION WORKSPACE
// =============================================

function buildContributionWorkspace(context = {}) {
    const navigation = buildRepositoryNavigation(
        context.evidence,
        context.relevantFiles
    );

    const preparation = buildPreparation(
        context
    );

    return {
        version: "1.0",

        effort:
            estimateContributionEffort(context),

        navigation,

        preparation,

        investigation:
            buildInvestigationPrompts(context),

        roadmap:
            buildWorkspaceRoadmap(
                context,
                navigation,
                preparation
            )
    };
}

// =============================================
// EXPORTS
// =============================================

export {
    estimateContributionEffort,

    buildRepositoryNavigation,

    buildInvestigationPrompts,

    buildPreparation,

    buildWorkspaceRoadmap,

    buildContributionWorkspace
};