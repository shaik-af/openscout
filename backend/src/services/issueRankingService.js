
import { analyzeContributionFit } from "./contributionFitService.js";

function compareRankedIssues(a, b) {
    const scoreA = Number.isFinite(a.fitScore)
        ? a.fitScore
        : -1;

    const scoreB = Number.isFinite(b.fitScore)
        ? b.fitScore
        : -1;

    if (scoreA !== scoreB) {
        return scoreB - scoreA;
    }

    const coverageA = Number.isFinite(a.evidenceCoverage)
        ? a.evidenceCoverage
        : 0;

    const coverageB = Number.isFinite(b.evidenceCoverage)
        ? b.evidenceCoverage
        : 0;

    if (coverageA !== coverageB) {
        return coverageB - coverageA;
    }

    const keyA = String(
        a.issue.issueUrl ??
        a.issue.id ??
        `${a.issue.repositoryUrl ?? ""}#${a.issue.number ?? ""}`
    );

    const keyB = String(
        b.issue.issueUrl ??
        b.issue.id ??
        `${b.issue.repositoryUrl ?? ""}#${b.issue.number ?? ""}`
    );

    return keyA.localeCompare(keyB);
}

async function rankRecommendedIssues(userId, issues) {
    if (typeof userId !== "string" || !userId.trim()) {
        throw new Error("A valid userId is required");
    }

    if (!Array.isArray(issues)) {
        throw new Error("Issues must be an array");
    }

    const rankedIssues = await Promise.all(
        issues.map(async (issue) => {
            const result = await analyzeContributionFit(
                userId.trim(),
                issue
            );

            return {
                issue: { ...issue },
                fitScore: result.fitScore,
                difficulty: result.analysis?.difficulty?.difficulty ?? null,
                evidenceCoverage: result.evidenceCoverage,
                confidence: result.confidence,
                explanation: result.explanation,
                breakdown: result.breakdown
            };
        })
    );

    rankedIssues.sort(compareRankedIssues);

    return rankedIssues.map((item, index) => ({
        rank: index + 1,
        ...item
    }));
}

export {
    rankRecommendedIssues,
    compareRankedIssues
};
