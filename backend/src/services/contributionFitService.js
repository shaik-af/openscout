
import { assessEvidenceCoverage } from "./evidenceCoverageService.js";
import { extractIssueSkills } from "./skillExtractionService.js";
import { estimateDifficulty } from "./difficultyService.js";

import { analyzeSkillMatch } from "./skillMatchingService.js";
import { analyzeDifficultyMatch } from "./difficultyMatchingService.js";
import { analyzeIssueRepositoryActivity } from "./repositoryAnalysisService.js";
import { analyzeIssueFreshness } from "./issueFreshnessService.js";
import { analyzeIssueContributionAccessibility } from "./contributionAccessibilityService.js";
import { analyzeIssueRepositoryHealth } from "./repositoryHealthService.js";

import { calculateContributionFitScore } from "./fitScoreService.js";
import { generateRecommendationExplanation } from "./recommendationExplanationService.js";

function normalizeIssue(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid GitHub issue is required");
    }

    const title = issue.title || "";
    const description = issue.description ?? issue.body ?? "";

    if (typeof title !== "string" || typeof description !== "string") {
        throw new Error("Issue title and description must be strings");
    }

    const createdAt =
        issue.createdAt ||
        issue.created_at ||
        null;

    const updatedAt =
        issue.updatedAt ||
        issue.updated_at ||
        null;

    const repositoryUrl =
        issue.repositoryUrl ||
        issue.repository_url ||
        issue.repository?.html_url ||
        null;

    const labels = Array.isArray(issue.labels)
        ? issue.labels.map(label =>
            typeof label === "string"
                ? label
                : label?.name
        ).filter(Boolean)
        : [];

    return {
        ...issue,
        title,
        description,
        body: description,
        labels,
        createdAt,
        updatedAt,
        repositoryUrl
    };
}

async function analyzeContributionFit(userId, issue) {
    if (!userId || typeof userId !== "string") {
        throw new Error("A valid userId is required");
    }

    const normalizedIssue = normalizeIssue(issue);

    const extractedSkills = extractIssueSkills(normalizedIssue);

    const difficultyAnalysis = estimateDifficulty(
        normalizedIssue,
        extractedSkills
    );

    const [
        skillAnalysis,
        difficultyMatchAnalysis,
        activityAnalysis,
        freshnessAnalysis,
        accessibilityAnalysis,
        healthAnalysis
    ] = await Promise.all([
        analyzeSkillMatch(userId, extractedSkills),

        analyzeDifficultyMatch(
            userId,
            difficultyAnalysis.difficulty
        ),

        analyzeIssueRepositoryActivity(normalizedIssue),

        analyzeIssueFreshness(normalizedIssue),

        analyzeIssueContributionAccessibility(normalizedIssue),

        analyzeIssueRepositoryHealth(normalizedIssue)
    ]);

    const components = {
        skillMatch: skillAnalysis.skillMatchScore,
        difficultyMatch: difficultyMatchAnalysis.difficultyMatchScore,
        repositoryActivity: activityAnalysis.repositoryActivityScore,
        issueFreshness: freshnessAnalysis.freshnessScore,
        contributionAccessibility:
            accessibilityAnalysis.contributionAccessibilityScore,
        repositoryHealth: healthAnalysis.repositoryHealthScore
    };

    const evidenceResult = assessEvidenceCoverage({
        extractedSkills,
        skillMatch: skillAnalysis,
        difficultyMatch: difficultyMatchAnalysis,
        repositoryActivity: activityAnalysis,
        freshness: freshnessAnalysis,
        accessibility: accessibilityAnalysis,
        repositoryHealth: healthAnalysis
    });

    const fitResult = calculateContributionFitScore(
        components,
        evidenceResult.evidenceFactors
    );

    const analysis = {
        extractedSkills,
        skillMatch: skillAnalysis,
        difficulty: difficultyAnalysis,
        difficultyMatch: difficultyMatchAnalysis,
        repositoryActivity: activityAnalysis,
        freshness: freshnessAnalysis,
        accessibility: accessibilityAnalysis,
        repositoryHealth: healthAnalysis
    };

    const explanation = generateRecommendationExplanation({
        fitScore: fitResult.fitScore,
        evidenceCoverage: evidenceResult.evidenceCoverage,
        confidence: evidenceResult.confidence,
        analysis
    });

    return {
        userId,
        issue: {
            number: normalizedIssue.number,
            title: normalizedIssue.title,
            repositoryUrl: normalizedIssue.repositoryUrl
        },
        fitScore: fitResult.fitScore,
        evidenceCoverage: evidenceResult.evidenceCoverage,
        confidence: evidenceResult.confidence,
        availableWeight: fitResult.availableWeight,
        breakdown: fitResult.breakdown,
        evidence: evidenceResult.components,
        analysis,
        explanation
    };
}

export {
    normalizeIssue,
    analyzeContributionFit
};
