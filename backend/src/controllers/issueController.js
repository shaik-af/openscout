
import * as issueService from "../services/issueService.js";

// Create a consistent request validation error
function createValidationError(message, code) {
    const error = new Error(message);

    error.status = 400;
    error.code = code;

    return error;
}

// Handle GitHub issue search requests
async function searchIssues(req, res, next) {
    try {
        const {
            q,
            page: pageParam,
            per_page: perPageParam
        } = req.query;

        // Validate search query
        if (
            typeof q !== "string" ||
            q.trim().length === 0
        ) {
            throw createValidationError(
                "Search query parameter 'q' is required",
                "INVALID_SEARCH_QUERY"
            );
        }

        // Apply default pagination values
        const page = pageParam === undefined
            ? 1
            : Number(pageParam);

        const perPage = perPageParam === undefined
            ? 20
            : Number(perPageParam);

        // Validate page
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

        // Validate per_page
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

        // Search through the issue service
        const result = await issueService.searchIssues(
            q.trim(),
            page,
            perPage
        );

        // Return successful search results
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

export {
    searchIssues
};
