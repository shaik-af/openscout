
function addUnique(list, message) {
    if (message && !list.includes(message)) {
        list.push(message);
    }
}

function generateRecommendationExplanation({
    fitScore,
    evidenceCoverage,
    analysis
}) {
    const reasons = [];
    const challenges = [];

    const skillMatch = analysis.skillMatch;
    const difficultyMatch = analysis.difficultyMatch;
    const activity = analysis.repositoryActivity;
    const freshness = analysis.freshness;
    const accessibility = analysis.accessibility;
    const health = analysis.repositoryHealth;

    const matchedSkills = skillMatch?.matchedSkills ?? [];
    const partialSkills = skillMatch?.partialSkills ?? [];
    const missingSkills = skillMatch?.missingSkills ?? [];

    const accessibilitySignals = accessibility?.signals ?? {};
    const healthSignals = health?.signals ?? {};

    if (matchedSkills.length > 0) {
        addUnique(
            reasons,
            `Your profile matches ${matchedSkills.join(", ")}.`
        );
    }

    if (partialSkills.length > 0) {
        addUnique(
            challenges,
            `Some required skills are only partially matched: ${partialSkills.join(", ")}.`
        );
    }

    if (missingSkills.length > 0) {
        addUnique(
            challenges,
            `Your profile does not currently list these required skills: ${missingSkills.join(", ")}.`
        );
    }

    if (difficultyMatch?.matchStatus === "Good match") {
        addUnique(
            reasons,
            `The estimated ${difficultyMatch.estimatedDifficulty} difficulty matches your preferred difficulty.`
        );
    } else if (difficultyMatch?.matchStatus === "Close match") {
        addUnique(
            reasons,
            `The issue difficulty is close to your preferred ${difficultyMatch.preferredDifficulty} level.`
        );
    } else if (difficultyMatch?.matchStatus) {
        addUnique(
            challenges,
            `The estimated ${difficultyMatch.estimatedDifficulty} difficulty differs from your preferred ${difficultyMatch.preferredDifficulty} level.`
        );
    }

    if (typeof activity?.repositoryActivityScore === "number") {
        if (activity.repositoryActivityScore >= 80) {
            addUnique(
                reasons,
                `The repository shows strong recent activity (activity score: ${activity.repositoryActivityScore}).`
            );
        } else if (activity.repositoryActivityScore >= 60) {
            addUnique(
                reasons,
                `The repository shows moderate recent activity (activity score: ${activity.repositoryActivityScore}).`
            );
        } else {
            addUnique(
                challenges,
                `Recent repository activity is limited (activity score: ${activity.repositoryActivityScore}).`
            );
        }
    }

    if (freshness?.dataComplete === true) {
        if (freshness.potentiallyStale === false) {
            addUnique(
                reasons,
                `The issue is ${freshness.freshnessStatus.toLowerCase()}.`
            );
        } else if (freshness.potentiallyStale === true) {
            addUnique(
                challenges,
                `The issue may be stale (${freshness.daysSinceUpdate} days since its last update).`
            );
        }
    }

    if (accessibilitySignals.hasContributionGuidelines === true) {
        addUnique(
            reasons,
            "Contribution guidelines are available."
        );
    } else if (accessibilitySignals.hasContributionGuidelines === false) {
        addUnique(
            challenges,
            "Contribution guidelines were not found."
        );
    }

    if (accessibilitySignals.hasReadme === true) {
        addUnique(reasons, "The repository has a README.");
    }

    if (accessibilitySignals.hasDocumentation === true) {
        addUnique(reasons, "Repository documentation is available.");
    }

    if (accessibilitySignals.assigned === false) {
        addUnique(reasons, "The issue appears to be unassigned.");
    } else if (accessibilitySignals.assigned === true) {
        addUnique(challenges, "The issue is already assigned.");
    }

    if (
        typeof accessibility?.contributionAccessibilityScore === "number"
    ) {
        if (accessibility.contributionAccessibilityScore < 50) {
            addUnique(
                challenges,
                `Contribution accessibility is low (score: ${accessibility.contributionAccessibilityScore}).`
            );
        }
    }

    if (healthSignals.archived === true) {
        addUnique(challenges, "The repository is archived.");
    }

    if (healthSignals.disabled === true) {
        addUnique(challenges, "The repository is disabled.");
    }

    if (
        typeof health?.repositoryHealthScore === "number" &&
        health.repositoryHealthScore < 60 &&
        healthSignals.archived !== true &&
        healthSignals.disabled !== true
    ) {
        addUnique(
            challenges,
            `Repository health needs attention (score: ${health.repositoryHealthScore}).`
        );
    }

    if (
        typeof evidenceCoverage === "number" &&
        evidenceCoverage < 100
    ) {
        addUnique(
            challenges,
            `${100 - evidenceCoverage}% of the scoring evidence is unavailable.`
        );
    }

    let level;
    let message;

    if (typeof fitScore !== "number") {
        level = "Insufficient evidence";
        message = "There is not enough scoring evidence to assess this issue.";
    } else if (
        healthSignals.archived === true ||
        healthSignals.disabled === true
    ) {
        level = "Not recommended";
        message = "The repository is unavailable for normal contribution.";
    } else if (fitScore >= 85) {
        level = "Highly suitable";
        message = "This issue has a strong overall match with your profile.";
    } else if (fitScore >= 70) {
        level = "Suitable";
        message = "This issue is a reasonable match for your profile.";
    } else if (fitScore >= 50) {
        level = "Moderately suitable";
        message = "This issue has some matching signals but also notable limitations.";
    } else {
        level = "Low suitability";
        message = "This issue has limited alignment with your profile.";
    }

    if (
        typeof evidenceCoverage === "number" &&
        evidenceCoverage < 70 &&
        typeof fitScore === "number"
    ) {
        message += " Treat this assessment cautiously because scoring evidence is limited.";
    } else if (
        typeof evidenceCoverage === "number" &&
        evidenceCoverage < 100 &&
        typeof fitScore === "number"
    ) {
        message += " Some scoring evidence is unavailable.";
    }

    return {
        reasons,
        challenges,
        recommendation: {
            level,
            message
        }
    };
}

export {
    generateRecommendationExplanation
};
