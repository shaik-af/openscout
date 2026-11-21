const COMPONENT_WEIGHTS = {
    skillMatch: 0.35,
    difficultyMatch: 0.20,
    repositoryActivity: 0.15,
    issueFreshness: 0.10,
    contributionAccessibility: 0.10,
    repositoryHealth: 0.10
};

function isValidScore(score) {
    return typeof score === "number" &&
        Number.isFinite(score) &&
        score >= 0 &&
        score <= 100;
}

function classifyConfidence(coverage) {
    if (coverage === 0) return "Insufficient";
    if (coverage >= 90) return "High";
    if (coverage >= 75) return "Medium";
    return "Low";
}

function assessEvidenceCoverage({
    extractedSkills,
    skillMatch,
    difficultyMatch,
    repositoryActivity,
    freshness,
    accessibility,
    repositoryHealth
}) {
    const evidenceFactors = {};
    const components = {};

    function addComponent(name, available, factor, reason) {
        const boundedFactor = available
            ? Math.min(1, Math.max(0, factor))
            : 0;

        evidenceFactors[name] = boundedFactor;

        components[name] = {
            originalWeight: COMPONENT_WEIGHTS[name],
            evidenceFactor: boundedFactor,
            effectiveWeight: Number(
                (COMPONENT_WEIGHTS[name] * boundedFactor).toFixed(4)
            ),
            status: boundedFactor === 1
                ? "Available"
                : boundedFactor > 0
                    ? "Partial"
                    : "Unavailable",
            reason
        };
    }

    const hasExtractedSkills =
        Array.isArray(extractedSkills) &&
        extractedSkills.some(skill =>
            typeof skill?.name === "string" &&
            skill.name.trim().length > 0
        );

    const hasSkillScore =
        isValidScore(skillMatch?.skillMatchScore);

    addComponent(
        "skillMatch",
        hasExtractedSkills && hasSkillScore,
        1,
        hasExtractedSkills && hasSkillScore
            ? "Skills were extracted and compared with the developer profile"
            : "No usable extracted skills or skill-match score"
    );

    const hasDifficultyEvidence =
        typeof difficultyMatch?.preferredDifficulty === "string" &&
        typeof difficultyMatch?.estimatedDifficulty === "string" &&
        isValidScore(difficultyMatch?.difficultyMatchScore);

    addComponent(
        "difficultyMatch",
        hasDifficultyEvidence,
        1,
        hasDifficultyEvidence
            ? "Developer preference and estimated issue difficulty are available"
            : "Preferred or estimated difficulty evidence is missing"
    );

    const activitySignals = repositoryActivity?.signals;

    const hasActivityEvidence =
        isValidScore(repositoryActivity?.repositoryActivityScore) &&
        Number.isFinite(activitySignals?.recentCommitCount) &&
        Number.isFinite(activitySignals?.recentIssueCount) &&
        Number.isFinite(activitySignals?.recentPullRequestCount) &&
        typeof activitySignals?.archived === "boolean" &&
        typeof activitySignals?.disabled === "boolean";

    addComponent(
        "repositoryActivity",
        hasActivityEvidence,
        1,
        hasActivityEvidence
            ? "Repository metadata and recent activity responses are available"
            : "Repository activity evidence is incomplete"
    );

    const hasFreshnessEvidence =
        freshness?.dataComplete === true &&
        isValidScore(freshness?.freshnessScore);

    addComponent(
        "issueFreshness",
        hasFreshnessEvidence,
        1,
        hasFreshnessEvidence
            ? "Valid issue creation and update dates are available"
            : "Issue freshness dates are missing or invalid"
    );

    const accessibilitySignals = accessibility?.signals;

    const hasAccessibilityEvidence =
        isValidScore(accessibility?.contributionAccessibilityScore) &&
        accessibilitySignals?.repositoryAvailable === true &&
        Array.isArray(accessibilitySignals?.labels) &&
        typeof accessibilitySignals?.hasContributionGuidelines === "boolean" &&
        typeof accessibilitySignals?.hasReadme === "boolean" &&
        typeof accessibilitySignals?.hasDocumentation === "boolean" &&
        typeof accessibilitySignals?.assigned === "boolean" &&
        isValidScore(accessibilitySignals?.clarityScore) &&
        typeof accessibilitySignals?.archived === "boolean" &&
        typeof accessibilitySignals?.disabled === "boolean";

    addComponent(
        "contributionAccessibility",
        hasAccessibilityEvidence,
        1,
        hasAccessibilityEvidence
            ? "Repository contents and issue accessibility signals were retrieved"
            : "Contribution accessibility evidence is incomplete"
    );

    const healthCoverage = repositoryHealth?.evidenceCoverage;
    const hasHealthEvidence =
        isValidScore(repositoryHealth?.repositoryHealthScore) &&
        typeof healthCoverage === "number" &&
        Number.isFinite(healthCoverage) &&
        healthCoverage >= 0 &&
        healthCoverage <= 100;

    addComponent(
        "repositoryHealth",
        hasHealthEvidence,
        hasHealthEvidence ? healthCoverage / 100 : 0,
        !hasHealthEvidence
            ? "Repository health evidence is unavailable"
            : healthCoverage === 100
                ? "All repository health signals are available"
                : `${healthCoverage}% of repository health evidence is available`
    );

    const availableWeight = Object.values(evidenceFactors)
        .reduce((total, factor, index) => {
            const name = Object.keys(COMPONENT_WEIGHTS)[index];
            return total + COMPONENT_WEIGHTS[name] * factor;
        }, 0);

    const evidenceCoverage = Math.round(availableWeight * 100);

    return {
        evidenceCoverage,
        confidence: classifyConfidence(evidenceCoverage),
        evidenceFactors,
        components
    };
}

export {
    COMPONENT_WEIGHTS,
    assessEvidenceCoverage,
    classifyConfidence
};