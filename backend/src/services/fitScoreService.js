const FIT_SCORE_WEIGHTS = {
    skillMatch: 0.35,
    difficultyMatch: 0.20,
    repositoryActivity: 0.15,
    issueFreshness: 0.10,
    contributionAccessibility: 0.10,
    repositoryHealth: 0.10
};

function validateComponentScore(name, score) {
    if (
        typeof score !== "number" ||
        !Number.isFinite(score) ||
        score < 0 ||
        score > 100
    ) {
        throw new Error(`${name} must be a finite number between 0 and 100`);
    }
}

function calculateContributionFitScore(components, evidenceFactors = {}) {
    if (!components || typeof components !== "object" || Array.isArray(components)) {
        throw new Error("Component scores must be provided as an object");
    }

    if (!evidenceFactors || typeof evidenceFactors !== "object" || Array.isArray(evidenceFactors)) {
        throw new Error("Evidence factors must be provided as an object");
    }

    const availableComponents = {};
    let availableWeight = 0;
    let weightedTotal = 0;

    for (const [name, weight] of Object.entries(FIT_SCORE_WEIGHTS)) {
        const score = components[name];
        const factor = evidenceFactors[name] ?? 1;

        if (
            typeof factor !== "number" ||
            !Number.isFinite(factor) ||
            factor < 0 ||
            factor > 1
        ) {
            throw new Error(`${name} evidence factor must be between 0 and 1`);
        }

        if (score === null || score === undefined || factor === 0) {
            continue;
        }

        validateComponentScore(name, score);

        const effectiveWeight = weight * factor;

        availableComponents[name] = {
            score,
            originalWeight: weight,
            evidenceFactor: factor,
            effectiveWeight,
            adjustedWeight: 0
        };

        availableWeight += effectiveWeight;
        weightedTotal += score * effectiveWeight;
    }

    if (availableWeight === 0) {
        return {
            fitScore: null,
            evidenceCoverage: 0,
            breakdown: {},
            availableWeight: 0
        };
    }

    const fitScore = Math.round(weightedTotal / availableWeight);
    const evidenceCoverage = Math.round(availableWeight * 100);

    for (const component of Object.values(availableComponents)) {
        component.adjustedWeight = Number(
            (component.effectiveWeight / availableWeight).toFixed(4)
        );
    }

    return {
        fitScore,
        evidenceCoverage,
        availableWeight: Number(availableWeight.toFixed(4)),
        breakdown: availableComponents
    };
}

export {
    FIT_SCORE_WEIGHTS,
    calculateContributionFitScore
};