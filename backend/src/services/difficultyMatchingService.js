
import { getProfile } from "./profileService.js";

const DIFFICULTY_ORDER = {
    "Beginner": 0,
    "Beginner → Intermediate": 1,
    "Intermediate": 2,
    "Advanced": 3
};

function calculateDifficultyMatch(preferredDifficulty, estimatedDifficulty) {
    const preferredLevel = DIFFICULTY_ORDER[preferredDifficulty];
    const estimatedLevel = DIFFICULTY_ORDER[estimatedDifficulty];

    if (preferredLevel === undefined) {
        throw new Error("Invalid preferred difficulty");
    }

    if (estimatedLevel === undefined) {
        throw new Error("Invalid estimated difficulty");
    }

    const difference = Math.abs(
        preferredLevel - estimatedLevel
    );

    const scoreByDifference = {
        0: 100,
        1: 70,
        2: 35,
        3: 10
    };

    let matchStatus;

    if (difference === 0) {
        matchStatus = "Exact match";
    } else if (difference === 1) {
        matchStatus = "Close match";
    } else {
        matchStatus = "Poor match";
    }

    const difficultyDirection =
        estimatedLevel > preferredLevel
            ? "Harder than preferred"
            : estimatedLevel < preferredLevel
                ? "Easier than preferred"
                : "Matches preferred difficulty";

    return {
        preferredDifficulty,
        estimatedDifficulty,
        difficultyMatchScore: scoreByDifference[difference],
        matchStatus,
        difficultyDirection
    };
}

async function analyzeDifficultyMatch(userId, estimatedDifficulty) {
    if (!userId) {
        throw new Error("userId is required");
    }

    const profile = await getProfile(userId);

    if (!profile) {
        throw new Error("Developer profile not found");
    }

    const result = calculateDifficultyMatch(
        profile.preferred_difficulty,
        estimatedDifficulty
    );

    return {
        userId,
        ...result
    };
}

export {
    calculateDifficultyMatch,
    analyzeDifficultyMatch
};
