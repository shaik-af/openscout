
import * as issueService from "../services/issueService.js";
import {
    getGitHubIssue,
    getGitHubIssueComments
} from "../services/githubService.js";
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

// =========================================
// GET ISSUE DETAILS
// =========================================

async function getIssueDetails(req, res, next) {
    try {
        const { owner, repo, issueNumber } = req.params;
        const { userId } = req.query;

        if (
            userId !== undefined &&
            (
                typeof userId !== "string" ||
                !userId.trim()
            )
        ) {
            throw createValidationError(
                "A valid userId is required",
                "INVALID_USER_ID"
            );
        }

        // Fetch issue first so invalid or missing issues
        // do not trigger unnecessary comment requests.
        const issueResult = await getGitHubIssue(
            owner,
            repo,
            issueNumber
        );

        const rawIssue = issueResult.data;

        const commentsResult = await getGitHubIssueComments(
            owner,
            repo,
            issueNumber,
            1,
            30
        );

        const issue = {
            id: rawIssue.id,
            number: rawIssue.number,
            title: rawIssue.title,
            description: rawIssue.body ?? "",
            body: rawIssue.body ?? "",
            state: rawIssue.state,
            issueUrl: rawIssue.html_url,

            repositoryName: `${owner}/${repo}`,
            repositoryUrl:
                rawIssue.repository_url
                    ? `https://github.com/${owner}/${repo}`
                    : `https://github.com/${owner}/${repo}`,

            labels: Array.isArray(rawIssue.labels)
                ? rawIssue.labels.map(label => ({
                    name: typeof label === "string"
                        ? label
                        : label.name,
                    color: typeof label === "string"
                        ? null
                        : label.color ?? null,
                    description: typeof label === "string"
                        ? null
                        : label.description ?? null
                }))
                : [],

            author: rawIssue.user
                ? {
                    login: rawIssue.user.login,
                    avatarUrl: rawIssue.user.avatar_url,
                    profileUrl: rawIssue.user.html_url
                }
                : null,

            createdAt: rawIssue.created_at,
            updatedAt: rawIssue.updated_at,
            closedAt: rawIssue.closed_at,

            commentsCount: rawIssue.comments ?? 0
        };

        const comments = commentsResult.data.map(comment => ({
            id: comment.id,
            body: comment.body ?? "",
            url: comment.html_url,
            author: comment.user
                ? {
                    login: comment.user.login,
                    avatarUrl: comment.user.avatar_url,
                    profileUrl: comment.user.html_url
                }
                : null,
            createdAt: comment.created_at,
            updatedAt: comment.updated_at
        }));

        let recommendation = null;

        if (userId && issue.state === "open") {
            recommendation = await analyzeContributionFit(
                userId.trim(),
                issue
            );
        }

        return res.status(200).json({
            success: true,
            issue,
            comments,
            commentsPagination: {
                page: 1,
                perPage: 30,
                returned: comments.length,
                total: issue.commentsCount,
                hasNextPage: issue.commentsCount > 30
            },
            recommendation,
            rateLimit: {
                issue: issueResult.rateLimit,
                comments: commentsResult.rateLimit
            }
        });

    } catch (error) {
        next(error);
    }
}

export {
    searchIssues,
    calculateFitScore,
    rankIssues,
    getIssueDetails
};
