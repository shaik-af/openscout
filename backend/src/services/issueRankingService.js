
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

    const normalizedUserId = userId.trim();

    const eligibleIssues = issues.filter(
        issue => issue && issue.state !== "closed"
    );

    const results = await Promise.allSettled(
        eligibleIssues.map(issue =>
            analyzeContributionFit(normalizedUserId, issue)
        )
    );

    const rankedIssues = results.map((result, index) => {
        const issue = eligibleIssues[index];

        if (result.status === "rejected") {
            console.warn(
                "Contribution fit analysis failed:",
                {
                    issueId: issue?.id,
                    message: result.reason?.message ?? "Unknown error"
                }
            );

            // Keep the issue visible without inventing a fit score.
            return {
                issue: { ...issue },
                fitScore: null,
                difficulty: null,
                evidenceCoverage: 0,
                confidence: "Low",
                explanation: null,
                breakdown: null
            };
        }

        const analysis = result.value;

        return {
            issue: { ...issue },
            fitScore: analysis.fitScore,
            difficulty:
                analysis.analysis?.difficulty?.difficulty ?? null,
            evidenceCoverage: analysis.evidenceCoverage,
            confidence: analysis.confidence,
            explanation: analysis.explanation,
            breakdown: analysis.breakdown
        };
    });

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
