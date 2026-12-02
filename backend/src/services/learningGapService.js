
/**
 * OpenScout - Learning Gap and Preparation Roadmap
 *
 * Deterministic, evidence-based learning guidance.
 *
 * This service does not assume that unlisted skills
 * represent a confirmed lack of knowledge.
 */

const ANALYSIS_METHOD = "deterministic-evidence-based";

const PRIORITY_ORDER = {
    essential: 0,
    recommended: 1,
    optional: 2
};

// =============================================
// LEARNING KNOWLEDGE BASE
// =============================================

const LEARNING_GUIDES = {
    "HTML": {
        topics: [
            "Semantic HTML elements",
            "Document structure",
            "Forms and accessible markup"
        ],
        practice:
            "Create a small semantic webpage with headings, navigation and accessible controls.",
        readiness:
            "Explain the page structure and modify HTML without breaking existing behavior."
    },

    "CSS": {
        topics: [
            "Selectors and specificity",
            "Box model and positioning",
            "Flexbox and Grid",
            "CSS transitions"
        ],
        practice:
            "Build and style a responsive page using Flexbox or Grid.",
        readiness:
            "Identify which CSS rules control an element and modify them predictably."
    },

    "JavaScript": {
        topics: [
            "Variables and functions",
            "Arrays and objects",
            "Events and asynchronous behavior",
            "Error handling"
        ],
        practice:
            "Build a small interactive webpage with event listeners and state updates.",
        readiness:
            "Trace JavaScript execution and explain how an interaction changes application state."
    },

    "TypeScript": {
        topics: [
            "Type annotations",
            "Interfaces and type aliases",
            "Union types",
            "Type narrowing"
        ],
        practice:
            "Convert a small JavaScript module to TypeScript and resolve its type errors.",
        readiness:
            "Modify typed functions while preserving their expected input and output contracts."
    },

    "React": {
        topics: [
            "Components and props",
            "State and hooks",
            "Conditional rendering",
            "Component testing"
        ],
        practice:
            "Build a component with state, user interactions and loading or error states.",
        readiness:
            "Explain component rendering and update behavior without introducing unnecessary state."
    },

    "Node.js": {
        topics: [
            "JavaScript runtime fundamentals",
            "Modules",
            "Asynchronous operations",
            "Environment variables"
        ],
        practice:
            "Create a small Node.js module that performs an asynchronous operation and handles failures.",
        readiness:
            "Trace asynchronous execution and diagnose common runtime errors."
    },

    "Express": {
        topics: [
            "Routing",
            "Middleware",
            "Request validation",
            "Centralized error handling"
        ],
        practice:
            "Create an Express endpoint with input validation and error responses.",
        readiness:
            "Trace a request through middleware, controller and service layers."
    },

    "Python": {
        topics: [
            "Python syntax and data structures",
            "Functions and modules",
            "Exceptions",
            "Virtual environments"
        ],
        practice:
            "Write a small Python module with input validation and unit tests.",
        readiness:
            "Understand and safely modify Python functions and their dependencies."
    },

    "Java": {
        topics: [
            "Classes and interfaces",
            "Collections",
            "Exception handling",
            "Build and test tools"
        ],
        practice:
            "Implement a small Java class and test its public methods.",
        readiness:
            "Trace object interactions and modify a class without breaking its contract."
    },

    "C": {
        topics: [
            "Pointers and memory",
            "Arrays and structures",
            "Compilation",
            "Memory safety"
        ],
        practice:
            "Write and test a small C program using arrays and functions.",
        readiness:
            "Explain memory ownership and identify common pointer-related errors."
    },

    "C++": {
        topics: [
            "Classes and references",
            "Standard library containers",
            "Resource management",
            "Compilation and testing"
        ],
        practice:
            "Implement a small C++ class using standard library containers.",
        readiness:
            "Modify C++ code while preserving resource lifetime and expected behavior."
    },

    "C#": {
        topics: [
            "Classes and interfaces",
            "Collections and LINQ",
            "Asynchronous methods",
            ".NET testing"
        ],
        practice:
            "Create a small C# service with a unit-tested method.",
        readiness:
            "Trace typed application logic and handle common runtime exceptions."
    },

    "Go": {
        topics: [
            "Functions and structs",
            "Interfaces",
            "Error handling",
            "Go modules and testing"
        ],
        practice:
            "Implement a small Go package with table-driven tests.",
        readiness:
            "Explain explicit error handling and safely modify package behavior."
    },

    "Rust": {
        topics: [
            "Ownership and borrowing",
            "Structs and enums",
            "Result and Option",
            "Cargo and testing"
        ],
        practice:
            "Write a small Rust function that handles recoverable errors.",
        readiness:
            "Resolve basic ownership and borrowing errors without unsafe workarounds."
    },

    "PHP": {
        topics: [
            "PHP syntax",
            "Functions and classes",
            "Request handling",
            "Dependency management"
        ],
        practice:
            "Build a small PHP function that validates and processes input.",
        readiness:
            "Trace PHP application behavior and identify input-handling errors."
    },

    "SQL": {
        topics: [
            "SELECT and filtering",
            "Joins",
            "Data constraints",
            "Transactions"
        ],
        practice:
            "Create a sample database and write queries using joins and filters.",
        readiness:
            "Explain query behavior and verify changes against sample data."
    },

    "PostgreSQL": {
        topics: [
            "PostgreSQL data types",
            "Constraints and indexes",
            "Transactions",
            "Parameterized queries"
        ],
        practice:
            "Create a small PostgreSQL schema and execute parameterized queries.",
        readiness:
            "Modify database queries without compromising data integrity."
    },

    "MySQL": {
        topics: [
            "MySQL data types",
            "Indexes and constraints",
            "Joins",
            "Transactions"
        ],
        practice:
            "Create related MySQL tables and test common queries.",
        readiness:
            "Explain how schema and query changes affect stored data."
    },

    "MongoDB": {
        topics: [
            "Documents and collections",
            "CRUD operations",
            "Query filters",
            "Indexes and validation"
        ],
        practice:
            "Create a sample collection and test filtered document updates.",
        readiness:
            "Explain how document structure and queries affect application behavior."
    },

    "REST API": {
        topics: [
            "HTTP methods",
            "Status codes",
            "Request and response formats",
            "Validation and error responses"
        ],
        practice:
            "Implement and test a small JSON API endpoint.",
        readiness:
            "Explain the API contract and verify successful and unsuccessful requests."
    },

    "Git": {
        topics: [
            "Branches",
            "Commits",
            "Diff inspection",
            "Pull requests"
        ],
        practice:
            "Create a branch, modify a file, inspect the diff and commit the change.",
        readiness:
            "Prepare a focused contribution without including unrelated changes."
    },

    "Docker": {
        topics: [
            "Images and containers",
            "Dockerfiles",
            "Environment configuration",
            "Container logs"
        ],
        practice:
            "Run a small application in a container and inspect its logs.",
        readiness:
            "Explain how the application starts and diagnose basic container failures."
    },

    "Responsive Design": {
        topics: [
            "Flexible layouts",
            "Media queries",
            "Viewport behavior",
            "Responsive testing"
        ],
        practice:
            "Adapt a small layout for mobile, tablet and desktop widths.",
        readiness:
            "Verify that a layout remains usable across different viewport sizes."
    },

    "DOM Manipulation": {
        topics: [
            "DOM selection",
            "Event listeners",
            "Element updates",
            "Event propagation"
        ],
        practice:
            "Build a small interaction that updates elements in response to user input.",
        readiness:
            "Trace an event from its listener to the resulting DOM change."
    },

    "Accessibility": {
        topics: [
            "Semantic markup",
            "Keyboard navigation",
            "Focus management",
            "Accessible names",
            "Reduced-motion preferences"
        ],
        practice:
            "Inspect a small webpage using keyboard navigation and accessibility tools.",
        readiness:
            "Identify and correct basic accessibility problems without removing existing functionality."
    },

    "Web Performance": {
        topics: [
            "Browser developer tools",
            "Rendering and layout",
            "Animation performance",
            "Resource loading"
        ],
        practice:
            "Profile a small webpage and compare its behavior before and after a targeted optimization.",
        readiness:
            "Measure a performance problem rather than assuming an optimization is beneficial."
    },

    "Testing": {
        topics: [
            "Unit testing",
            "Integration testing",
            "Regression testing",
            "Edge cases and assertions"
        ],
        practice:
            "Write tests for expected behavior, invalid input and a regression scenario.",
        readiness:
            "Reproduce a failure with a test and verify that the fix passes."
    },

    "Documentation": {
        topics: [
            "README structure",
            "Markdown",
            "Setup instructions",
            "Usage examples"
        ],
        practice:
            "Write and verify a short setup or usage guide for a sample project.",
        readiness:
            "Explain a change clearly and ensure documented instructions are reproducible."
    }
};

// =============================================
// GENERAL HELPERS
// =============================================

function normalizeText(value) {
    return typeof value === "string"
        ? value.trim()
        : "";
}

function uniqueStrings(values) {
    if (!Array.isArray(values)) {
        return [];
    }

    return [...new Set(
        values
            .map(normalizeText)
            .filter(Boolean)
    )];
}

function normalizeExperience(value) {
    const normalized =
        normalizeText(value).toLowerCase();

    if (
        ["beginner", "novice"].includes(normalized)
    ) {
        return "Beginner";
    }

    if (
        ["intermediate"].includes(normalized)
    ) {
        return "Intermediate";
    }

    if (
        ["advanced", "expert"].includes(normalized)
    ) {
        return "Advanced";
    }

    return "Unknown";
}

function normalizeLearningProfile(
    skillAssessment,
    profile = {}
) {
    const experienceLevel = normalizeExperience(
        profile?.experienceLevel ??
        profile?.experience_level ??
        profile?.experience ??
        skillAssessment?.profile?.experienceLevel
    );

    const rawWeeklyHours =
        profile?.weeklyHours ??
        profile?.weekly_hours;

    const parsedWeeklyHours =
        typeof rawWeeklyHours === "number" ||
        (
            typeof rawWeeklyHours === "string" &&
            rawWeeklyHours.trim() !== ""
        )
            ? Number(rawWeeklyHours)
            : NaN;

    const weeklyHours =
        Number.isFinite(parsedWeeklyHours) &&
        parsedWeeklyHours > 0 &&
        parsedWeeklyHours <= 168
            ? parsedWeeklyHours
            : null;

    return {
        experienceLevel,

        weeklyHours,

        listedSkills: uniqueStrings(
            skillAssessment?.profile?.listedSkills
        )
    };
}

// =============================================
// KNOWLEDGE STATUS
// =============================================

function normalizeKnowledgeStatus(skill) {
    const status = skill?.knowledgeStatus;

    const allowedStatuses = new Set([
        "listed-in-profile",
        "related-skill-listed",
        "not-listed",
        "self-reported-not-known",
        "conflicting-profile-data"
    ]);

    return allowedStatuses.has(status)
        ? status
        : "unknown";
}

function explainKnowledgeStatus(status) {
    switch (status) {
        case "listed-in-profile":
            return "This skill is listed in your profile. Its proficiency level has not been independently verified.";

        case "related-skill-listed":
            return "Your profile contains related knowledge, but direct proficiency in this skill has not been established.";

        case "not-listed":
            return "This skill is not listed in your profile. You may already know it, so confirm your knowledge before starting preparation.";

        case "self-reported-not-known":
            return "Your profile explicitly reports that you do not know this skill.";

        case "conflicting-profile-data":
            return "Your profile contains conflicting information about this skill. Clarify your knowledge before deciding what to learn.";

        default:
            return "Available profile information does not establish your knowledge of this skill.";
    }
}

// =============================================
// PRIORITY CLASSIFICATION
// =============================================

function determineLearningPriority(
    skill,
    category
) {
    if (
        skill?.requirementStatus === "optional" ||
        skill?.requirementStatus === "supporting"
    ) {
        return "optional";
    }

    if (category === "matched") {
        return "optional";
    }

    if (category === "partial") {
        return "recommended";
    }

    return "essential";
}

function explainPriority(priority, category) {
    if (priority === "essential") {
        return "The issue evidence indicates that this skill is likely required, but a direct or related profile match has not been established.";
    }

    if (priority === "recommended") {
        return "Related knowledge may reduce the learning effort, but targeted preparation could help with the issue.";
    }

    if (category === "matched") {
        return "This is an existing profile strength. Review it only if the issue exposes a specific knowledge gap.";
    }

    return "This skill is supporting or supplementary rather than an established core requirement.";
}

// =============================================
// LEARNING GUIDE LOOKUP
// =============================================

function getLearningGuide(skillName) {
    const normalized = normalizeText(skillName);

    if (
        Object.hasOwn(
            LEARNING_GUIDES,
            normalized
        )
    ) {
        return {
            guideSource: "curated-knowledge-base",

            topics: [
                ...LEARNING_GUIDES[normalized].topics
            ],

            practice:
                LEARNING_GUIDES[normalized].practice,

            readiness:
                LEARNING_GUIDES[normalized].readiness
        };
    }

    const matchingName =
        Object.keys(LEARNING_GUIDES).find(
            name =>
                name.toLowerCase() ===
                normalized.toLowerCase()
        );

    if (matchingName) {
        return getLearningGuide(matchingName);
    }

    return {
        guideSource: "generic-fallback",

        topics: [
            `Core concepts of ${normalized}`,
            `How ${normalized} is used in the selected repository`,
            "Relevant implementation and testing conventions"
        ],

        practice:
            `Follow the official documentation for ${normalized} and reproduce a small example related to the issue.`,

        readiness:
            `Explain how ${normalized} relates to the issue and complete a small working example.`
    };
}

// =============================================
// EXPERIENCE-BASED GUIDANCE
// =============================================

function createExperienceGuidance(
    experienceLevel,
    category,
    relatedSkills = []
) {
    const related = uniqueStrings(relatedSkills);

    const bridge =
        related.length > 0
            ? `Build on your existing knowledge of ${related.join(", ")}.`
            : "";

    if (category === "matched") {
        return [
            "Use your existing knowledge and review only unfamiliar issue-specific concepts.",
            bridge
        ].filter(Boolean).join(" ");
    }

    if (experienceLevel === "Beginner") {
        return [
            "Start with the fundamentals, follow a small guided example and practice independently before modifying the repository.",
            bridge
        ].filter(Boolean).join(" ");
    }

    if (experienceLevel === "Intermediate") {
        return [
            "Review unfamiliar concepts selectively, then complete a focused exercise resembling the issue.",
            bridge
        ].filter(Boolean).join(" ");
    }

    if (experienceLevel === "Advanced") {
        return [
            "Check the specific knowledge gap, review project conventions and validate your understanding with a targeted experiment.",
            bridge
        ].filter(Boolean).join(" ");
    }

    return [
        "Assess your current knowledge first and choose a preparation depth that matches your familiarity with the skill.",
        bridge
    ].filter(Boolean).join(" ");
}

// =============================================
// EVIDENCE NORMALIZATION
// =============================================

function normalizeSkillEvidence(evidence) {
    if (!Array.isArray(evidence)) {
        return [];
    }

    return evidence
        .filter(item =>
            item &&
            typeof item === "object"
        )
        .map(item => ({
            source:
                normalizeText(item.source) ||
                "unspecified",

            section:
                normalizeText(item.section) ||
                null,

            matchedText:
                normalizeText(item.matchedText),

            excerpt:
                normalizeText(item.excerpt)
        }))
        .filter(item =>
            item.matchedText ||
            item.excerpt
        )
        .slice(0, 5);
}

// =============================================
// PREPARATION STEPS
// =============================================

function createSkillPreparationSteps(
    skillName,
    status,
    category,
    guide,
    experienceLevel
) {
    const steps = [];

    if (status === "conflicting-profile-data") {
        steps.push({
            action: "clarify-profile",

            description:
                `Resolve the conflicting profile information about ${skillName} before deciding whether preparation is necessary.`
        });
    } else if (
        status === "not-listed" ||
        status === "unknown"
    ) {
        steps.push({
            action: "self-assess",

            description:
                `Check whether you already understand ${skillName}. Skip introductory material if you can demonstrate the required knowledge.`
        });
    } else if (
        status === "related-skill-listed"
    ) {
        steps.push({
            action: "identify-transferable-knowledge",

            description:
                `Identify which existing skills transfer to ${skillName} and which concepts remain unfamiliar.`
        });
    }

    if (category === "matched") {
        steps.push({
            action: "review-if-needed",

            description:
                `Review ${skillName} only if the issue requires concepts you have not previously used.`
        });

        steps.push({
            action: "check-readiness",

            description: guide.readiness
        });

        return steps;
    }

    steps.push({
        action: "review-concepts",

        description:
            experienceLevel === "Beginner"
                ? `Learn the fundamentals: ${guide.topics.join("; ")}.`
                : `Review unfamiliar concepts: ${guide.topics.join("; ")}.`
    });

    steps.push({
        action: "practice",

        description: guide.practice
    });

    steps.push({
        action: "connect-to-issue",

        description:
            `Inspect the issue requirements and relevant repository files to understand where ${skillName} may be applied.`
    });

    steps.push({
        action: "check-readiness",

        description: guide.readiness
    });

    return steps;
}

// =============================================
// INDIVIDUAL LEARNING GAP
// =============================================

function createLearningGap(
    skill,
    category,
    profile
) {
    const skillName =
        normalizeText(skill?.skill);

    if (!skillName) {
        return null;
    }

    const knowledgeStatus =
        normalizeKnowledgeStatus(skill);

    const priority =
        determineLearningPriority(
            skill,
            category
        );

    const guide =
        getLearningGuide(skillName);

    const relatedSkills = uniqueStrings(
        skill.matchedProfileSkills
    );

    return {
        skill: skillName,

        category,

        priority,

        requirementStatus:
            normalizeText(
                skill.requirementStatus
            ) || "unspecified",

        knowledgeStatus,

        confirmedKnowledgeGap:
            knowledgeStatus ===
            "self-reported-not-known",

        requiresSelfAssessment:
            [
                "not-listed",
                "unknown",
                "conflicting-profile-data",
                "related-skill-listed"
            ].includes(knowledgeStatus),

        relatedProfileSkills:
            relatedSkills,

        assessmentReason:
            normalizeText(skill.reason) ||
            "No detailed skill assessment reason was supplied.",

        knowledgeExplanation:
            explainKnowledgeStatus(
                knowledgeStatus
            ),

        priorityExplanation:
            explainPriority(
                priority,
                category
            ),

        experienceGuidance:
            createExperienceGuidance(
                profile.experienceLevel,
                category,
                relatedSkills
            ),

        learningTopics:
            guide.topics,

        practicalExercise:
            guide.practice,

        readinessCheck:
            guide.readiness,

        guideSource:
            guide.guideSource,

        preparationSteps:
            createSkillPreparationSteps(
                skillName,
                knowledgeStatus,
                category,
                guide,
                profile.experienceLevel
            ),

        evidence:
            normalizeSkillEvidence(
                skill.evidence
            )
    };
}

// =============================================
// COLLECT LEARNING GAPS
// =============================================

function collectLearningGaps(
    skillAssessment,
    profile
) {
    const groups = [
        {
            category: "missing",
            skills:
                skillAssessment?.missingSkills
        },
        {
            category: "partial",
            skills:
                skillAssessment?.partiallyMatchedSkills
        },
        {
            category: "matched",
            skills:
                skillAssessment?.matchedSkills
        }
    ];

    const candidates = new Map();

    for (const group of groups) {
        if (!Array.isArray(group.skills)) {
            continue;
        }

        for (const skill of group.skills) {
            const gap = createLearningGap(
                skill,
                group.category,
                profile
            );

            if (!gap) {
                continue;
            }

            const key =
                gap.skill.toLowerCase();

            if (!candidates.has(key)) {
                candidates.set(key, gap);
                continue;
            }

            // Do not silently choose between
            // conflicting skill classifications.

            const existing =
                candidates.get(key);

            if (
                existing.category !==
                    gap.category ||
                existing.knowledgeStatus !==
                    gap.knowledgeStatus
            ) {
                const conflictingSkill = {
                    ...skill,

                    skill: existing.skill,

                    knowledgeStatus:
                        "conflicting-profile-data",

                    requirementStatus:
                        existing.requirementStatus,

                    reason:
                        "The supplied skill assessment contains conflicting classifications.",

                    matchedProfileSkills:
                        uniqueStrings([
                            ...existing.relatedProfileSkills,
                            ...gap.relatedProfileSkills
                        ]),

                    evidence: [
                        ...existing.evidence,
                        ...gap.evidence
                    ]
                };

                candidates.set(
                    key,

                    createLearningGap(
                        conflictingSkill,
                        "missing",
                        profile
                    )
                );
            }
        }
    }

    return [...candidates.values()].sort(
        (a, b) =>
            PRIORITY_ORDER[a.priority] -
                PRIORITY_ORDER[b.priority] ||
            a.skill.localeCompare(b.skill)
    );
}

// =============================================
// WEEKLY AVAILABILITY GUIDANCE
// =============================================

function createAvailabilityGuidance(
    weeklyHours
) {
    if (weeklyHours === null) {
        return {
            weeklyHours: null,

            guidance:
                "Weekly availability is unknown. Complete the preparation stages at a sustainable pace.",

            estimatedCompletionTime: null
        };
    }

    let guidance;

    if (weeklyHours <= 3) {
        guidance =
            "Focus on one essential learning gap at a time using short preparation sessions.";
    } else if (weeklyHours <= 8) {
        guidance =
            "Divide your available time between essential learning, targeted practice and repository familiarization.";
    } else {
        guidance =
            "Use your available time for focused preparation, practical exercises and repository-specific testing.";
    }

    return {
        weeklyHours,
        guidance,

        // Do not invent learning durations.
        estimatedCompletionTime: null
    };
}

// =============================================
// ROADMAP STAGES
// =============================================

function createRoadmapStages(
    essentialGaps,
    recommendedGaps,
    optionalGaps,
    experienceLevel,
    assessmentStatus
) {
    const stages = [];

    stages.push({
        order: 1,

        id: "understand-issue",

        title: "Understand the selected issue",

        skills: [],

        actions: [
            "Read the issue description and acceptance criteria.",
            "Identify expected behavior and any unclear requirements.",
            "Review repository setup and contribution instructions.",
            "Inspect verified relevant files when available."
        ]
    });

    if (
        assessmentStatus ===
        "insufficient-evidence"
    ) {
        stages.push({
            order: stages.length + 1,

            id: "clarify-requirements",

            title: "Collect missing evidence",

            skills: [],

            actions: [
                "Clarify the technical requirements with the issue description or maintainers.",
                "Identify the actual technologies involved.",
                "Confirm your existing knowledge before selecting learning material."
            ]
        });

        return stages;
    }

    if (essentialGaps.length > 0) {
        stages.push({
            order: stages.length + 1,

            id: "essential-preparation",

            title: "Address essential learning gaps",

            skills:
                essentialGaps.map(
                    gap => gap.skill
                ),

            actions: [
                "Confirm which unlisted skills you already know.",
                "Resolve conflicting profile information.",
                "Study unfamiliar essential concepts.",
                "Complete the relevant practical exercises and readiness checks."
            ]
        });
    }

    if (recommendedGaps.length > 0) {
        stages.push({
            order: stages.length + 1,

            id: "recommended-preparation",

            title: "Strengthen related knowledge",

            skills:
                recommendedGaps.map(
                    gap => gap.skill
                ),

            actions: [
                "Build on related skills already listed in your profile.",
                "Review concepts that do not directly transfer.",
                "Complete targeted exercises related to the issue."
            ]
        });
    }

    stages.push({
        order: stages.length + 1,

        id: "repository-practice",

        title: "Prepare in the repository",

        skills: [],

        actions: [
            "Set up the project using its documented instructions.",
            "Reproduce the current behavior where applicable.",

            experienceLevel === "Beginner"
                ? "Trace a small existing feature before attempting the complete change."
                : "Trace the affected implementation and identify relevant dependencies.",

            "Identify existing tests or manual validation procedures.",
            "Outline a small, focused implementation plan."
        ]
    });

    if (optionalGaps.length > 0) {
        stages.push({
            order: stages.length + 1,

            id: "optional-review",

            title: "Optional reinforcement",

            skills:
                optionalGaps.map(
                    gap => gap.skill
                ),

            actions: [
                "Review existing strengths only where necessary.",
                "Explore supplementary topics if they improve confidence.",
                "Avoid delaying the contribution for unrelated learning."
            ]
        });
    }

    stages.push({
        order: stages.length + 1,

        id: "readiness-review",

        title: "Check contribution readiness",

        skills: [],

        actions: [
            "Explain the issue and expected result in your own words.",
            "Confirm the essential knowledge needed for the change.",
            "Identify how the implementation will be tested.",
            "Clarify remaining uncertainties before making substantial changes."
        ]
    });

    return stages;
}

// =============================================
// MAIN LEARNING ROADMAP
// =============================================

function buildLearningRoadmap(
    skillAssessment,
    developerProfile = {}
) {
    const profile =
        normalizeLearningProfile(
            skillAssessment,
            developerProfile
        );

    const hasAvailableAssessment =
        skillAssessment?.assessmentStatus ===
        "available";

    const learningGaps =
        hasAvailableAssessment
            ? collectLearningGaps(
                skillAssessment,
                profile
            )
            : [];

    const essentialGaps =
        learningGaps.filter(
            gap => gap.priority === "essential"
        );

    const recommendedGaps =
        learningGaps.filter(
            gap =>
                gap.priority === "recommended"
        );

    const optionalGaps =
        learningGaps.filter(
            gap => gap.priority === "optional"
        );

    const confirmedKnowledgeGaps =
        learningGaps.filter(
            gap => gap.confirmedKnowledgeGap
        );

    const selfAssessmentRequired =
        learningGaps.filter(
            gap => gap.requiresSelfAssessment
        );

    const assessmentStatus =
        !hasAvailableAssessment ||
        learningGaps.length === 0
            ? "insufficient-evidence"
            : "available";

    const limitations = [
        "Learning guidance is deterministic and based on the supplied skill assessment.",

        "Unlisted skills are not confirmed knowledge gaps.",

        "Experience level and listed skills do not independently establish proficiency.",

        "Essential priority reflects likely issue requirements, not independently confirmed implementation requirements.",

        "Preparation steps are guidance, not a guarantee of contribution readiness.",

        "No fixed learning duration or completion date is predicted."
    ];

    if (
        Array.isArray(
            skillAssessment?.limitations
        )
    ) {
        limitations.push(
            ...uniqueStrings(
                skillAssessment.limitations
            )
        );
    }

    if (
        profile.experienceLevel === "Unknown"
    ) {
        limitations.push(
            "Developer experience is unavailable or unrecognized. General preparation guidance was used."
        );
    }

    if (profile.weeklyHours === null) {
        limitations.push(
            "Weekly availability was not established."
        );
    }

    if (
        assessmentStatus ===
        "insufficient-evidence"
    ) {
        limitations.push(
            "Insufficient skill evidence to construct a reliable issue-specific learning roadmap."
        );
    }

    if (
        learningGaps.some(
            gap =>
                gap.guideSource ===
                "generic-fallback"
        )
    ) {
        limitations.push(
            "Some skills do not have curated learning guides and received general preparation guidance."
        );
    }

    const preparationStatus =
        assessmentStatus ===
        "insufficient-evidence"
            ? "assessment-needed"
            : essentialGaps.length > 0
                ? "essential-preparation-to-review"
                : recommendedGaps.length > 0
                    ? "targeted-preparation-recommended"
                    : "no-major-gap-identified";

    return {
        analysisMethod: ANALYSIS_METHOD,

        assessmentStatus,

        preparationStatus,

        profile,

        summary: {
            totalLearningItems:
                learningGaps.length,

            essentialCount:
                essentialGaps.length,

            recommendedCount:
                recommendedGaps.length,

            optionalCount:
                optionalGaps.length,

            confirmedKnowledgeGapCount:
                confirmedKnowledgeGaps.length,

            selfAssessmentRequiredCount:
                selfAssessmentRequired.length,

            unlistedSkillCount:
                learningGaps.filter(
                    gap =>
                        gap.knowledgeStatus ===
                        "not-listed"
                ).length,

            conflictingSkillCount:
                learningGaps.filter(
                    gap =>
                        gap.knowledgeStatus ===
                        "conflicting-profile-data"
                ).length
        },

        essentialGaps,

        recommendedGaps,

        optionalGaps,

        learningGaps,

        roadmap: createRoadmapStages(
            essentialGaps,
            recommendedGaps,
            optionalGaps,
            profile.experienceLevel,
            assessmentStatus
        ),

        availability:
            createAvailabilityGuidance(
                profile.weeklyHours
            ),

        limitations:
            [...new Set(limitations)]
    };
}

// =============================================
// EXPORTS
// =============================================

export {
    normalizeExperience,
    normalizeLearningProfile,
    normalizeKnowledgeStatus,
    explainKnowledgeStatus,
    determineLearningPriority,
    getLearningGuide,
    createExperienceGuidance,
    createSkillPreparationSteps,
    createLearningGap,
    collectLearningGaps,
    createAvailabilityGuidance,
    createRoadmapStages,
    buildLearningRoadmap
};
