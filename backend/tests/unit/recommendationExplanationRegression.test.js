import test from "node:test";
import assert from "node:assert/strict";

import {
    generateRecommendationExplanation
} from "../../src/services/recommendationExplanationService.js";

function explain(fitScore, evidenceCoverage = 100, analysis = {}) {
    return generateRecommendationExplanation({
        fitScore,
        evidenceCoverage,
        analysis
    });
}

test("recommendation suitability respects score boundaries", () => {
    const cases = [
        [100, "Highly suitable"],
        [85, "Highly suitable"],
        [84, "Suitable"],
        [70, "Suitable"],
        [69, "Moderately suitable"],
        [50, "Moderately suitable"],
        [49, "Low suitability"],
        [0, "Low suitability"]
    ];

    for (const [score, expected] of cases) {
        assert.equal(
            explain(score).recommendation.level,
            expected
        );
    }
});

test("missing fit score reports insufficient evidence", () => {
    assert.equal(
        explain(null).recommendation.level,
        "Insufficient evidence"
    );
});

test("archived repositories override high suitability scores", () => {
    const result = explain(100, 100, {
        repositoryHealth: {
            signals: { archived: true }
        }
    });

    assert.equal(result.recommendation.level, "Not recommended");
    assert.ok(result.challenges.includes("The repository is archived."));
});

test("disabled repositories are not recommended", () => {
    const result = explain(95, 100, {
        repositoryHealth: {
            signals: { disabled: true }
        }
    });

    assert.equal(result.recommendation.level, "Not recommended");
});

test("limited evidence produces a caution", () => {
    const result = explain(90, 60);

    assert.match(result.recommendation.message, /cautiously/);
    assert.ok(
        result.challenges.includes(
            "40% of the scoring evidence is unavailable."
        )
    );
});

test("partially unavailable evidence is disclosed", () => {
    const result = explain(90, 80);

    assert.match(
        result.recommendation.message,
        /Some scoring evidence is unavailable/
    );
});

test("matched and missing skills are explained separately", () => {
    const result = explain(75, 100, {
        skillMatch: {
            matchedSkills: ["JavaScript"],
            partialSkills: ["React"],
            missingSkills: ["PostgreSQL"]
        }
    });

    assert.ok(result.reasons.some(x => x.includes("JavaScript")));
    assert.ok(result.challenges.some(x => x.includes("React")));
    assert.ok(result.challenges.some(x => x.includes("PostgreSQL")));
});

test("assigned and stale issues disclose contribution challenges", () => {
    const result = explain(75, 100, {
        freshness: {
            dataComplete: true,
            potentiallyStale: true,
            daysSinceUpdate: 180
        },
        accessibility: {
            signals: {
                assigned: true,
                hasContributionGuidelines: false
            }
        }
    });

    assert.ok(result.challenges.some(x => x.includes("stale")));
    assert.ok(result.challenges.includes("The issue is already assigned."));
    assert.ok(result.challenges.includes("Contribution guidelines were not found."));
});
