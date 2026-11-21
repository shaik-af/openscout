
import * as issueService from "../services/issueService.js";
import { analyzeContributionFit } from "../services/contributionFitService.js";
import { rankRecommendedIssues } from "../services/issueRankingService.js";


function createValidationError(message, code) {
    const error = new Error(message);

    error.status = 400;
    error.code = code;

    return error;
}

async function searchIssues(req, res, next) {
    try {
        const {
            q,
            page: pageParam,
            per_page: perPageParam
        } = req.query;

        if (
            typeof q !== "string" ||
            q.trim().length === 0
        ) {
            throw createValidationError(
                "Search query parameter 'q' is required",
                "INVALID_SEARCH_QUERY"
            );
        }

        const page = pageParam === undefined
            ? 1
            : Number(pageParam);

        const perPage = perPageParam === undefined
            ? 20
            : Number(perPageParam);

        if (
            typeof pageParam === "object" ||
            (
                pageParam !== undefined &&
                (
                    !/^\d+$/.test(pageParam) ||
                    !Number.isSafeInteger(page) ||
                    page < 1
                )
            )
        ) {
            throw createValidationError(
                "Page must be a positive whole number",
                "INVALID_PAGE"
            );
        }

        if (
            typeof perPageParam === "object" ||
            (
                perPageParam !== undefined &&
                (
                    !/^\d+$/.test(perPageParam) ||
                    !Number.isInteger(perPage) ||
                    perPage < 1 ||
                    perPage > 100
                )
            )
        ) {
            throw createValidationError(
                "per_page must be a whole number between 1 and 100",
                "INVALID_PER_PAGE"
            );
        }

        const result = await issueService.searchIssues(
            q.trim(),
            page,
            perPage
        );

        return res.status(200).json({
            query: q.trim(),
            totalCount: result.totalCount,
            page: result.page,
            perPage: result.perPage,
            cacheStatus: result.cacheStatus,
            items: result.items,
            rateLimit: result.rateLimit
        });

    } catch (error) {
        next(error);
    }
}

async function calculateFitScore(req, res, next) {
    try {
        const { userId, issue } = req.body || {};

        if (
            typeof userId !== "string" ||
            !userId.trim()
        ) {
            throw createValidationError(
                "A valid userId is required",
                "INVALID_USER_ID"
            );
        }

        if (
            !issue ||
            typeof issue !== "object" ||
            Array.isArray(issue)
        ) {
            throw createValidationError(
                "A valid issue object is required",
                "INVALID_ISSUE"
            );
        }

        if (
            !Number.isInteger(Number(issue.number)) ||
            Number(issue.number) < 1
        ) {
            throw createValidationError(
                "A valid issue number is required",
                "INVALID_ISSUE_NUMBER"
            );
        }

        if (
            typeof issue.title !== "string" ||
            !issue.title.trim()
        ) {
            throw createValidationError(
                "Issue title is required",
                "INVALID_ISSUE_TITLE"
            );
        }

        const result = await analyzeContributionFit(
            userId.trim(),
            issue
        );

        return res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {
        next(error);
    }
}

async function rankIssues(req, res, next) {
    try {
        const { userId, issues } = req.body || {};

        if (typeof userId !== "string" || !userId.trim()) {
            throw createValidationError(
                "A valid userId is required",
                "INVALID_USER_ID"
            );
        }

        if (!Array.isArray(issues)) {
            throw createValidationError(
                "Issues must be an array",
                "INVALID_ISSUES"
            );
        }

        if (issues.length === 0 || issues.length > 10) {
            throw createValidationError(
                "Provide between 1 and 10 issues",
                "INVALID_ISSUE_COUNT"
            );
        }

        for (const issue of issues) {
            if (
                !issue ||
                typeof issue !== "object" ||
                Array.isArray(issue) ||
                !Number.isSafeInteger(issue.number) ||
                issue.number < 1 ||
                typeof issue.title !== "string" ||
                !issue.title.trim()
            ) {
                throw createValidationError(
                    "Each issue requires a valid number and title",
                    "INVALID_ISSUE"
                );
            }
        }

        const rankedIssues = await rankRecommendedIssues(
            userId.trim(),
            issues
        );

        return res.status(200).json({
            success: true,
            userId: userId.trim(),
            totalRanked: rankedIssues.length,
            items: rankedIssues
        });
    } catch (error) {
        next(error);
    }
}

export {
    searchIssues,
    calculateFitScore,
    rankIssues
};
