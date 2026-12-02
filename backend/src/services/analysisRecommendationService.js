
const RECOMMENDATION_STATUS = Object.freeze({
    RECOMMENDED: "recommended",
    PREPARATION: "recommended-with-preparation",
    CHALLENGING: "challenging-for-current-profile",
    NOT_RECOMMENDED: "not-recommended-currently",
    INSUFFICIENT: "insufficient-evidence"
});

const RECOMMENDATION_LABELS = Object.freeze({
    [RECOMMENDATION_STATUS.RECOMMENDED]:
        "Recommended",
    [RECOMMENDATION_STATUS.PREPARATION]:
        "Recommended with preparation",
    [RECOMMENDATION_STATUS.CHALLENGING]:
        "Challenging for current profile",
    [RECOMMENDATION_STATUS.NOT_RECOMMENDED]:
        "Not recommended currently",
    [RECOMMENDATION_STATUS.INSUFFICIENT]:
        "Insufficient evidence"
});

const ANALYSIS_METHOD = "deterministic-evidence-based";

function asArray(value) {
    return Array.isArray(value) ? value : [];
}

function normalizeText(value) {
    return typeof value === "string"
        ? value.trim().toLowerCase()
        : "";
}

function uniqueStrings(values) {
    return [...new Set(
        values.filter(
            value =>
                typeof value === "string" &&
                value.trim()
        )
    )];
}

function normalizeLevel(value) {
    const level = normalizeText(value);

    const levels = {
        easy: 1,
        beginner: 1,
        medium: 2,
        intermediate: 2,
        hard: 3,
        advanced: 3,
        expert: 3
    };

    return levels[level] ?? null;
}

function readDifficulty(difficultyAnalysis = {}) {
    if (
        difficultyAnalysis.assessmentStatus ===
            "insufficient-evidence" ||
        difficultyAnalysis.status ===
            "insufficient-evidence"
    ) {
        return null;
    }

    const candidates = [
        difficultyAnalysis.estimatedDifficulty,
        difficultyAnalysis.difficulty,
        difficultyAnalysis.estimate,
        difficultyAnalysis.difficulty?.level,
        difficultyAnalysis.difficulty?.difficulty,
        difficultyAnalysis.estimate?.difficulty,
        difficultyAnalysis.estimate?.level
    ];

    return candidates.find(
        candidate => normalizeLevel(candidate) !== null
    ) ?? null;
}

function assessContributionAvailability(evidence = {}) {
    const issue = evidence.issue ?? {};
    const repository = evidence.repository ?? {};

    const blockers = [];
    const warnings = [];

    const state = normalizeText(issue.state);

    const archived =
        typeof repository.archived === "boolean"
            ? repository.archived
            : typeof repository.isArchived === "boolean"
                ? repository.isArchived
                : null;

    const assignees = asArray(issue.assignees);

    const assigned =
        assignees.length > 0 ||
        Boolean(issue.assignee) ||
        issue.isAssigned === true ||
        Number(issue.assigneeCount) > 0;

    if (state === "closed") {
        blockers.push({
            code: "ISSUE_CLOSED",
            severity: "blocking",
            message:
                "The issue is closed. Confirm that further work is wanted before contributing."
        });
    }

    if (archived === true) {
        blockers.push({
            code: "REPOSITORY_ARCHIVED",
            severity: "blocking",
            message:
                "The repository is archived and is not accepting normal contributions."
        });
    }

    if (repository.disabled === true) {
        blockers.push({
            code: "REPOSITORY_DISABLED",
            severity: "blocking",
            message:
                "The repository is currently disabled."
        });
    }

    if (assigned) {
        warnings.push({
            code: "ISSUE_ASSIGNED",
            severity: "coordination-required",
            message:
                "The issue has an existing assignment. Coordinate with the assignee or maintainer before starting."
        });
    }

    if (!["open", "closed"].includes(state)) {
        warnings.push({
            code: "ISSUE_STATE_UNKNOWN",
            severity: "verification-required",
            message:
                "The current issue state could not be established."
        });
    }

    if (archived === null) {
        warnings.push({
            code: "REPOSITORY_STATUS_UNKNOWN",
            severity: "verification-required",
            message:
                "The repository archive status could not be established."
        });
    }

    return {
        issueState: state || null,
        repositoryArchived: archived,
        assigned,
        canProceed:
            blockers.length === 0 &&
            state === "open" &&
            archived === false,
        blockers,
        warnings
    };
}

function assessProfileReadiness(
    skillAnalysis = {},
    difficultyAnalysis = {},
    profile = {}
) {
    const matched = asArray(skillAnalysis.matchedSkills);

    const partial = asArray(
        skillAnalysis.partiallyMatchedSkills
    );

    const missing = asArray(skillAnalysis.missingSkills);

    const total =
        matched.length + partial.length + missing.length;

    const explicitlyUnknown = missing.filter(
        skill =>
            skill.knowledgeStatus ===
            "self-reported-not-known"
    );

    const unlisted = missing.filter(
        skill => skill.knowledgeStatus === "not-listed"
    );

    const difficulty = readDifficulty(difficultyAnalysis);

    const experience =
        profile.experience ??
        profile.experienceLevel ??
        profile.experience_level ??
        skillAnalysis.profile?.experienceLevel ??
        null;

    const preference =
        profile.preferred_difficulty ??
        profile.preferredDifficulty ??
        null;

    const difficultyLevel = normalizeLevel(difficulty);
    const experienceLevel = normalizeLevel(experience);
    const preferenceLevel = normalizeLevel(preference);

    return {
        totalRequiredSkills: total,
        matchedCount: matched.length,
        partialCount: partial.length,
        missingCount: missing.length,
        unlistedCount: unlisted.length,
        explicitlyUnknownCount: explicitlyUnknown.length,

        matchedPercentage:
            total > 0
                ? Math.round(matched.length / total * 100)
                : null,

        missingPercentage:
            total > 0
                ? Math.round(missing.length / total * 100)
                : null,

        estimatedDifficulty: difficulty,
        experience,
        preferredDifficulty: preference,

        experienceGap:
            difficultyLevel !== null &&
            experienceLevel !== null
                ? Math.max(
                    0,
                    difficultyLevel - experienceLevel
                )
                : null,

        preferenceGap:
            difficultyLevel !== null &&
            preferenceLevel !== null
                ? Math.max(
                    0,
                    difficultyLevel - preferenceLevel
                )
                : null,

        skillEvidenceAvailable:
            skillAnalysis.assessmentStatus === "available" &&
            total > 0,

        difficultyEvidenceAvailable:
            difficultyLevel !== null,

        profileExperienceAvailable:
            experienceLevel !== null
    };
}

function generateSuitabilityRecommendation({
    evidence = {},
    skillAnalysis = {},
    difficultyAnalysis = {},
    profile = {}
} = {}) {
    const availability =
        assessContributionAvailability(evidence);

    const readiness = assessProfileReadiness(
        skillAnalysis,
        difficultyAnalysis,
        profile
    );

    const reasons = [];
    let status;

    // Confirmed blockers always take precedence.

    if (availability.blockers.length > 0) {
        status = RECOMMENDATION_STATUS.NOT_RECOMMENDED;

        reasons.push(
            ...availability.blockers.map(
                blocker => blocker.message
            )
        );
    }

    // Unknown evidence must not become a positive assessment.

    else if (
        !availability.canProceed ||
        !readiness.skillEvidenceAvailable ||
        !readiness.difficultyEvidenceAvailable ||
        !readiness.profileExperienceAvailable
    ) {
        status = RECOMMENDATION_STATUS.INSUFFICIENT;

        if (!availability.canProceed) {
            reasons.push(
                "Contribution availability could not be fully verified."
            );
        }

        if (!readiness.skillEvidenceAvailable) {
            reasons.push(
                "There is insufficient evidence about the required skills."
            );
        }

        if (!readiness.difficultyEvidenceAvailable) {
            reasons.push(
                "The estimated difficulty could not be established reliably."
            );
        }

        if (!readiness.profileExperienceAvailable) {
            reasons.push(
                "The developer's experience level could not be established."
            );
        }
    }

    // Major difficulty or explicitly reported knowledge gaps.

    else if (
        readiness.experienceGap >= 2 ||
        (
            readiness.experienceGap >= 1 &&
            readiness.missingPercentage >= 50
        ) ||
        readiness.explicitlyUnknownCount >= 2
    ) {
        status = RECOMMENDATION_STATUS.CHALLENGING;

        reasons.push(
            "The estimated technical requirements may exceed the developer's current preparation."
        );
    }

    // Manageable preparation or coordination requirements.

    else if (
        readiness.missingCount > 0 ||
        readiness.partialCount > 0 ||
        readiness.experienceGap > 0 ||
        readiness.preferenceGap > 0 ||
        availability.assigned
    ) {
        status = RECOMMENDATION_STATUS.PREPARATION;

        reasons.push(
            "The issue may be suitable after completing targeted preparation and resolving contribution prerequisites."
        );
    }

    else {
        status = RECOMMENDATION_STATUS.RECOMMENDED;

        reasons.push(
            "The listed skills and experience align with the estimated issue requirements."
        );
    }

    if (readiness.unlistedCount > 0) {
        reasons.push(
            `${readiness.unlistedCount} required skill(s) are not listed in the profile. Their actual knowledge level is unknown.`
        );
    }

    if (readiness.partialCount > 0) {
        reasons.push(
            `${readiness.partialCount} required skill(s) have related skills listed in the profile.`
        );
    }

    if (readiness.preferenceGap > 0) {
        reasons.push(
            "The estimated difficulty exceeds the developer's preferred difficulty."
        );
    }

    if (availability.assigned) {
        reasons.push(
            "An existing assignment requires coordination before implementation."
        );
    }

    return {
        status,
        label: RECOMMENDATION_LABELS[status],
        analysisMethod: ANALYSIS_METHOD,
        reasons: uniqueStrings(reasons),
        availability,
        readiness,

        limitations: [
            "Suitability is a deterministic estimate, not a guarantee of contribution success.",
            "Profile skills are self-reported and do not establish proficiency.",
            "Unlisted skills do not establish lack of knowledge.",
            "Maintainer expectations and repository conditions may change."
        ]
    };
}

function generateContributionApproach({
    evidence = {},
    skillAnalysis = {},
    difficultyAnalysis = {},
    relevantFiles = {},
    learningRoadmap = {},
    profile = {},
    recommendation
} = {}) {
    const finalRecommendation =
        recommendation ??
        generateSuitabilityRecommendation({
            evidence,
            skillAnalysis,
            difficultyAnalysis,
            profile
        });

    const prerequisites = [];
    const potentialBlockers = [
        ...finalRecommendation.availability.blockers,
        ...finalRecommendation.availability.warnings
    ];

    const steps = [];
    const implementationStrategy = [];
    const testingStrategy = [];

    const addStep = (phase, title, actions) => {
        steps.push({
            order: steps.length + 1,
            phase,
            title,
            actions: uniqueStrings(actions)
        });
    };

    const verifiedFiles = asArray(
        relevantFiles.verifiedFiles
    ).filter(
        file =>
            typeof file?.path === "string" &&
            file.path.trim()
    );

    const sourceFiles = verifiedFiles.filter(
        file => !/(^|\/)(tests?|__tests__|docs?)(\/|$)|\.(test|spec)\.|\.md$/i.test(
            file.path
        )
    );

    const testFiles = verifiedFiles.filter(
        file => /(^|\/)(tests?|__tests__)(\/|$)|\.(test|spec)\./i.test(
            file.path
        )
    );

    const documentationFiles = verifiedFiles.filter(
        file => /(^|\/)docs?(\/|$)|\.md$/i.test(
            file.path
        )
    );

    const missingSkills = asArray(
        skillAnalysis.missingSkills
    );

    const partialSkills = asArray(
        skillAnalysis.partiallyMatchedSkills
    );

    const preparationSkills = uniqueStrings([
        ...missingSkills.map(item => item.skill),
        ...partialSkills.map(item => item.skill)
    ]);

    prerequisites.push({
        code: "CONFIRM_SCOPE",
        description:
            "Read the issue and confirm the expected behavior and acceptance criteria."
    });

    prerequisites.push({
        code: "READ_CONTRIBUTION_GUIDELINES",
        description:
            "Check the repository's contribution instructions and development setup."
    });

    if (finalRecommendation.availability.assigned) {
        prerequisites.push({
            code: "COORDINATE_ASSIGNMENT",
            description:
                "Confirm with the existing assignee or maintainer that additional work is welcome."
        });
    }

    if (preparationSkills.length > 0) {
        prerequisites.push({
            code: "SKILL_PREPARATION",
            description:
                "Review the personalized learning roadmap and verify readiness.",
            skills: preparationSkills
        });
    }

    if (
        finalRecommendation.status ===
        RECOMMENDATION_STATUS.NOT_RECOMMENDED
    ) {
        addStep(
            "verification",
            "Resolve confirmed contribution blockers",
            finalRecommendation.availability.blockers.map(
                blocker => blocker.message
            )
        );

        addStep(
            "alternative",
            "Identify an available contribution",
            [
                "Ask whether the issue should be reopened or work continued elsewhere.",
                "Consider a similar open issue in an active repository."
            ]
        );

        return {
            status: "blocked",
            analysisMethod: ANALYSIS_METHOD,
            prerequisites,
            potentialBlockers,
            steps,
            implementationStrategy: [],
            testingStrategy: [],
            referencedFiles: [],
            limitations: [
                "Implementation guidance is withheld until confirmed contribution blockers are resolved."
            ]
        };
    }

    if (
        finalRecommendation.status ===
        RECOMMENDATION_STATUS.INSUFFICIENT
    ) {
        addStep(
            "verification",
            "Collect missing evidence",
            [
                ...finalRecommendation.reasons,
                "Clarify the expected behavior with the maintainer.",
                "Inspect the repository and confirm the development requirements."
            ]
        );

        return {
            status: "verification-required",
            analysisMethod: ANALYSIS_METHOD,
            prerequisites,
            potentialBlockers,
            steps,
            implementationStrategy: [],
            testingStrategy: [],
            referencedFiles: [],
            limitations: [
                "A detailed implementation plan would be premature until the missing evidence is resolved."
            ]
        };
    }

    addStep(
        "planning",
        "Understand the issue and confirm contribution scope",
        [
            "Read the issue description and available discussion.",
            "Identify expected behavior and acceptance criteria.",
            finalRecommendation.availability.assigned
                ? "Coordinate with the current assignee before making changes."
                : "Confirm that the issue remains available for contribution."
        ]
    );

    if (preparationSkills.length > 0) {
        addStep(
            "preparation",
            "Complete targeted learning preparation",
            [
                ...preparationSkills.map(
                    skill =>
                        `Review or validate your knowledge of ${skill}.`
                ),
                "Follow the essential preparation steps in the learning roadmap.",
                "Complete the relevant readiness checks before implementing changes."
            ]
        );
    }

    addStep(
        "setup",
        "Prepare the development environment",
        [
            "Follow the repository's documented setup instructions.",
            "Create an isolated contribution branch using the repository's preferred workflow.",
            "Run the existing checks before modifying code.",
            ...documentationFiles.slice(0, 5).map(
                file => `Inspect ${file.path} for relevant guidance.`
            )
        ]
    );

    addStep(
        "investigation",
        "Inspect relevant code and reproduce the issue",
        [
            "Trace the existing behavior before deciding what to change.",
            "Reproduce the reported problem or establish a baseline for the requested enhancement.",
            ...sourceFiles.slice(0, 8).map(
                file =>
                    `Inspect ${file.path}; confirm its relevance before editing.`
            )
        ]
    );

    implementationStrategy.push(
        "Prefer a minimal change that addresses the confirmed acceptance criteria.",
        "Follow existing architecture, naming conventions and coding patterns.",
        "Avoid unrelated refactoring or unnecessary dependency changes.",
        "Validate assumptions against the repository before editing."
    );

    if (
        finalRecommendation.status ===
        RECOMMENDATION_STATUS.CHALLENGING
    ) {
        implementationStrategy.push(
            "Divide the implementation into smaller independently verifiable changes.",
            "Request maintainer guidance when architectural decisions are unclear."
        );
    }

    addStep(
        "implementation",
        "Implement the smallest appropriate solution",
        implementationStrategy
    );

    testingStrategy.push(
        "Run the repository's existing tests using documented commands.",
        "Add or update tests covering the requested behavior where appropriate.",
        "Check normal behavior, relevant edge cases and regression risks.",
        "Run the applicable lint and build checks.",
        "Compare the result against the issue's acceptance criteria."
    );

    for (const file of testFiles.slice(0, 5)) {
        testingStrategy.push(
            `Inspect ${file.path} for existing test patterns.`
        );
    }

    const skillNames = uniqueStrings([
        ...asArray(skillAnalysis.requiredSkills).map(
            skill => skill.skill
        )
    ]).map(normalizeText);

    if (
        skillNames.includes("css") ||
        skillNames.includes("responsive design")
    ) {
        testingStrategy.push(
            "Check relevant layouts at different viewport sizes."
        );
    }

    if (skillNames.includes("accessibility")) {
        testingStrategy.push(
            "Check relevant keyboard interactions and accessibility behavior."
        );
    }

    if (skillNames.includes("rest api")) {
        testingStrategy.push(
            "Check relevant successful requests, invalid inputs and error responses."
        );
    }

    if (
        skillNames.includes("sql") ||
        skillNames.includes("postgresql") ||
        skillNames.includes("mysql")
    ) {
        testingStrategy.push(
            "Validate affected database behavior using a safe test environment."
        );
    }

    addStep(
        "testing",
        "Validate the implementation",
        testingStrategy
    );

    addStep(
        "submission",
        "Prepare the contribution for review",
        [
            "Review the complete diff and remove unrelated changes.",
            "Document the implementation and verification results.",
            "Follow the repository's pull request instructions.",
            "Link the relevant issue and explain remaining limitations."
        ]
    );

    if (verifiedFiles.length === 0) {
        potentialBlockers.push({
            code: "NO_VERIFIED_FILE_GUIDANCE",
            severity: "investigation-required",
            message:
                "No relevant repository paths were verified. Locate the affected code before implementation."
        });
    }

    return {
        status: "available",
        analysisMethod: ANALYSIS_METHOD,
        prerequisites,
        potentialBlockers,
        steps,
        implementationStrategy,
        testingStrategy: uniqueStrings(testingStrategy),

        referencedFiles: verifiedFiles.map(file => ({
            path: file.path,
            reason:
                file.reason ??
                file.relevanceReason ??
                "Inspect this verified repository path and confirm its relevance."
        })),

        learningRoadmapAvailable:
            Object.keys(learningRoadmap).length > 0,

        limitations: [
            "Suggested steps are guidance rather than a verified implementation.",
            "Repository path existence does not guarantee relevance.",
            "No repository-specific commands or unverified file paths are fabricated."
        ]
    };
}

function generateAnalysisRecommendation(context = {}) {
    const recommendation =
        generateSuitabilityRecommendation(context);

    const suggestedApproach =
        generateContributionApproach({
            ...context,
            recommendation
        });

    return {
        recommendation,
        suggestedApproach
    };
}

export {
    RECOMMENDATION_STATUS,
    RECOMMENDATION_LABELS,
    assessContributionAvailability,
    assessProfileReadiness,
    generateSuitabilityRecommendation,
    generateContributionApproach,
    generateAnalysisRecommendation
};
