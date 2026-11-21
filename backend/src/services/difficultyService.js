
const DIFFICULTY_LEVELS = [
    {
        name: "Beginner",
        min: 0,
        max: 24
    },
    {
        name: "Beginner → Intermediate",
        min: 25,
        max: 44
    },
    {
        name: "Intermediate",
        min: 45,
        max: 69
    },
    {
        name: "Advanced",
        min: 70,
        max: 100
    }
];

const TECHNOLOGY_PATTERNS = [
    /\bjavascript\b/i,
    /\btypescript\b/i,
    /\bjava\b/i,
    /\bpython\b/i,
    /\bc\+\+\b/i,
    /\bhtml\b/i,
    /\bcss\b/i,
    /\breact\b/i,
    /\bangular\b/i,
    /\bvue\b/i,
    /\bnode\.?js\b/i,
    /\bexpress\b/i,
    /\btailwind\b/i,
    /\bbootstrap\b/i,
    /\bsql\b/i,
    /\bpostgres(?:ql)?\b/i,
    /\bmysql\b/i,
    /\bmongodb\b/i,
    /\bredis\b/i,
    /\bdocker\b/i,
    /\bkubernetes\b/i,
    /\baws\b/i,
    /\bgit\b/i
];

const COMPLEXITY_SIGNALS = [
    {
        pattern: /\boptimize performance\b|\bperformance optimization\b|\bmemory optimization\b/i,
        points: 5,
        reason: "Performance or memory optimization"
    },
    {
        pattern: /\bconcurrency\b|\bparallel processing\b|\bthread[- ]safety\b/i,
        points: 5,
        reason: "Concurrency or parallel processing"
    },
    {
        pattern: /\bsecurity vulnerability\b|\bauthentication\b|\bauthorization\b|\bencryption\b/i,
        points: 5,
        reason: "Security-related implementation"
    },
    {
        pattern: /\bcomplex algorithm\b|\bdata structure\b|\balgorithm optimization\b/i,
        points: 5,
        reason: "Algorithmic complexity"
    },
    {
        pattern: /\bbackward compatibility\b|\bbreaking changes\b|\bcompatibility layer\b/i,
        points: 5,
        reason: "Compatibility requirements"
    },
    {
    pattern: /\bresponsive design\b|\bmedia queries\b|\bresponsive layout\b/i,
    points: 5,
    reason: "Responsive interface requirements"
    },
    {
    pattern: /\bevent handling\b|\bevent listeners?\b|\bevent-driven\b/i,
    points: 5,
    reason: "Event handling requirements"
    }
];

const CROSS_FILE_SIGNALS = [
    {
        pattern: /\bmultiple files\b|\bseveral files\b|\bacross files\b|\bmultiple components\b/i,
        points: 8,
        reason: "Changes across multiple files or components"
    },
    {
        pattern: /\barchitecture\b|\barchitectural changes\b|\bsystem[- ]wide\b|\bmajor refactor\b/i,
        points: 12,
        reason: "Architectural or system-wide changes"
    },
    {
        pattern: /\bfrontend and backend\b|\bend[- ]to[- ]end\b|\bfull stack\b/i,
        points: 8,
        reason: "Changes across application layers"
    },
    {
        pattern: /\bdatabase schema\b|\bschema migration\b|\bdata migration\b|\bapi contract\b/i,
        points: 8,
        reason: "Database or API structural changes"
    }
];

const TESTING_SIGNALS = [
    {
        pattern: /\bunit tests?\b|\bunit testing\b/i,
        points: 3,
        reason: "Unit testing required"
    },
    {
        pattern: /\bintegration tests?\b|\bintegration testing\b/i,
        points: 4,
        reason: "Integration testing required"
    },
    {
        pattern: /\be2e tests?\b|\bend[- ]to[- ]end tests?\b/i,
        points: 5,
        reason: "End-to-end testing required"
    },
    {
        pattern: /\bregression tests?\b|\bregression testing\b/i,
        points: 3,
        reason: "Regression testing required"
    }
];

const DEPENDENCY_SIGNALS = [
    {
        pattern: /\bthird[- ]party integration\b|\bexternal apis?\b|\bexternal services?\b/i,
        points: 5,
        reason: "External service integration"
    },
    {
        pattern: /\bdependency upgrade\b|\bupgrade dependencies\b|\bmigration from\b|\bdatabase migration\b|\bschema migration\b/i,
        points: 5,
        reason: "Dependency or migration changes"
    },
    {
        pattern: /\brace conditions?\b|\bdeadlocks?\b|\bdistributed systems?\b|\bdistributed processing\b/i,
        points: 9,
        reason: "Advanced distributed-system challenges"
    },
    {
        pattern: /\bcomplex debugging\b|\broot cause analysis\b|\bintermittent failures?\b/i,
        points: 5,
        reason: "Complex debugging requirements"
    },
    {
    pattern: /\bmigrat(?:e|ing|ion)\s+(?:the\s+)?database schema\b/i,
    points: 5,
    reason: "Database schema migration"
   }
];

function countMatches(pattern, text) {
    return (text.match(pattern) || []).length;
}

function getIssueText(issue) {
    const title = typeof issue.title === "string"
        ? issue.title
        : "";

    const description = typeof issue.description === "string"
        ? issue.description
        : "";

    return {
        title,
        description,
        combined: `${title}\n${description}`
    };
}

function extractTechnologies(issueText, extractedSkills = []) {
    const technologies = new Set();

    for (const pattern of TECHNOLOGY_PATTERNS) {
        const match = issueText.match(pattern);

        if (match) {
            technologies.add(match[0].toLowerCase());
        }
    }

    if (Array.isArray(extractedSkills)) {
        for (const skill of extractedSkills) {
            if (
                typeof skill === "object" &&
                skill !== null &&
                [
                    "Programming Language",
                    "Web Technology",
                    "Framework",
                    "Runtime",
                    "Tool",
                    "Database Technology"
                ].includes(skill.category)
            ) {
                technologies.add(skill.name.toLowerCase());
            }
        }
    }

    return [...technologies];
}

function estimateRequirements(description) {
    const lines = description.split("\n");

    const bulletRequirements = lines.filter(line =>
        /^\s*(?:[-*•]|\d+[.)])\s+/.test(line)
    ).length;

    const actionRequirements = countMatches(
        /\b(?:implement|integrate|refactor|migrate|validate|support|handle|configure|replace|update|introduce)\b/gi,
        description
    );

    const technicalRequirements = countMatches(
        /\b(?:media queries|event handling|authentication|api responses|database schema|error handling|responsive behavior)\b/gi,
        description
    );

    const count = Math.max(
        bulletRequirements,
        actionRequirements,
        technicalRequirements
    );

    return {
        count,
        score: Math.min(count * 3, 15)
    };
}

function estimateImplementationSteps(description) {
    const explicitSteps = countMatches(
        /^\s*(?:step\s+\d+|\d+[.)]|first\b|then\b|finally\b)/gim,
        description
    );

    const implementationActions = countMatches(
        /\b(?:create|modify|remove|add|update|replace|configure|implement|integrate|refactor|migrate)\b/gi,
        description
    );

    const count = Math.max(
        explicitSteps,
        implementationActions
    );

    return {
        count,
        score: Math.min(count * 2, 10)
    };
}

function analyzeSignals(signals, text) {
    const matches = signals.filter(signal =>
        signal.pattern.test(text)
    );

    return {
        score: Math.min(
            matches.reduce((total, signal) => total + signal.points, 0),
            20
        ),
        reasons: matches.map(signal => signal.reason)
    };
}

function estimateDifficulty(issue, extractedSkills = []) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid GitHub issue is required");
    }

    const {
        title,
        description,
        combined
    } = getIssueText(issue);

    if (!title.trim() && !description.trim()) {
        throw new Error("Issue title or description is required");
    }

    const labels = Array.isArray(issue.labels)
        ? issue.labels.map(label =>
            typeof label === "string"
                ? label.toLowerCase()
                : typeof label?.name === "string"
                    ? label.name.toLowerCase()
                    : ""
        )
        : [];

    const complexityMatches = analyzeSignals(
        COMPLEXITY_SIGNALS,
        combined
    );

    const crossFileMatches = analyzeSignals(
        CROSS_FILE_SIGNALS,
        combined
    );

    const testingMatches = analyzeSignals(
        TESTING_SIGNALS,
        combined
    );

    const dependencyMatches = analyzeSignals(
        DEPENDENCY_SIGNALS,
        combined
    );

    const requirements = estimateRequirements(description);

    const implementationSteps =
        estimateImplementationSteps(description);

    const technologies = extractTechnologies(
        combined,
        extractedSkills
    );

    const technologyScore = Math.min(
    Math.max(technologies.length - 1, 0) * 4,
    10
    );

const labelModifier = 0;

    const rawScore =
        complexityMatches.score +
        requirements.score +
        implementationSteps.score +
        technologyScore +
        crossFileMatches.score +
        testingMatches.score +
        dependencyMatches.score +
        labelModifier;

    const difficultyScore = Math.max(
        0,
        Math.min(100, rawScore)
    );

    const difficulty = DIFFICULTY_LEVELS.find(level =>
        difficultyScore >= level.min &&
        difficultyScore <= level.max
    );

    const reasons = [
        ...complexityMatches.reasons,
        ...crossFileMatches.reasons,
        ...testingMatches.reasons,
        ...dependencyMatches.reasons
    ];

    if (requirements.count > 0) {
        reasons.push(
            `${requirements.count} technical requirement signals identified`
        );
    }

    if (implementationSteps.count > 0) {
        reasons.push(
            `${implementationSteps.count} implementation step signals identified`
        );
    }

    if (technologies.length > 0) {
        reasons.push(
            `${technologies.length} technologies identified`
        );
    }

    if (labelModifier !== 0) {
        reasons.push(
            "GitHub difficulty label used as a weak supporting signal"
        );
    }

    return {
        difficulty: difficulty.name,
        difficultyScore,
        technologies,
        breakdown: {
            complexity: complexityMatches.score,
            requirements: requirements.score,
            implementationSteps: implementationSteps.score,
            technologies: technologyScore,
            crossFileChanges: crossFileMatches.score,
            testing: testingMatches.score,
            dependencies: dependencyMatches.score,
            labelModifier
        },
        signals: {
            requirementCount: requirements.count,
            implementationStepCount: implementationSteps.count,
            technologyCount: technologies.length
        },
        reasons
    };
}

export {
    estimateDifficulty,
    DIFFICULTY_LEVELS
};
