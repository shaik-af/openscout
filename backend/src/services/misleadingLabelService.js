
import { estimateDifficulty } from "./difficultyService.js";

const BEGINNER_LABELS = [
    "good first issue",
    "beginner",
    "easy",
    "first timers only"
];

function normalizeLabel(label) {
    const name = typeof label === "string"
        ? label
        : typeof label?.name === "string"
            ? label.name
            : "";

    return name.trim().toLowerCase().replace(/[-_]+/g, " ");
}

function hasBeginnerLabel(labels) {
    if (!Array.isArray(labels)) {
        return false;
    }

    return labels.some(label =>
        BEGINNER_LABELS.includes(normalizeLabel(label))
    );
}

function evaluateBeginnerLabel(issue, extractedSkills = []) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid GitHub issue is required");
    }

    const beginnerLabelPresent = hasBeginnerLabel(issue.labels);

    const difficultyResult = estimateDifficulty(
        issue,
        extractedSkills
    );

    const difficultyScore = difficultyResult.difficultyScore;

    const isMisleading =
        beginnerLabelPresent && difficultyScore >= 45;

    const requiresReview =
        difficultyScore >= 25 && difficultyScore < 45;

    const beginnerRecommendationAllowed =
        difficultyResult.difficulty === "Beginner";

    let warning = null;

    if (isMisleading) {
        warning = "Potentially misleading beginner label";
    } else if (beginnerLabelPresent && requiresReview) {
        warning = "Beginner label requires manual review";
    } else if (!beginnerRecommendationAllowed) {
        warning = "Issue is too difficult for automatic beginner recommendation";
    }

    return {
        beginnerLabelPresent,
        estimatedDifficulty: difficultyResult.difficulty,
        difficultyScore,
        isMisleading,
        requiresReview,
        beginnerRecommendationAllowed,
        warning,
        reasons: difficultyResult.reasons
    };
}

export {
    hasBeginnerLabel,
    evaluateBeginnerLabel
};
