
import { getProfile } from "./profileService.js";
import { searchIssues } from "./issueService.js";
import { rankRecommendedIssues } from "./issueRankingService.js";

const MAX_LIMIT = 10;
const MAX_PAGE = 10;

function createError(message, status, code) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    return error;
}

function buildSearchQuery(profile) {
    const languages = Array.isArray(profile.languages)
        ? profile.languages
        : [];

    const language = languages.find(
        value => typeof value === "string" && value.trim()
    );

    // A bounded, profile-driven search.
    // Ranking provides the deeper personalization.
    const terms = [
        "is:issue",
        "is:open",
        "archived:false"
    ];

    if (language) {
        terms.push(`language:${language.trim()}`);
    }

    return terms.join(" ");
}

async function getRecommendations(userId, page = 1, limit = 10) {
    if (typeof userId !== "string" || !userId.trim()) {
        throw createError(
            "A valid userId is required",
            400,
            "INVALID_USER_ID"
        );
    }

    if (
        !Number.isInteger(page) ||
        page < 1 ||
        page > MAX_PAGE
    ) {
        throw createError(
            "Invalid page",
            400,
            "INVALID_PAGE"
        );
    }

    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > MAX_LIMIT
    ) {
        throw createError(
            "Invalid limit",
            400,
            "INVALID_LIMIT"
        );
    }

    const normalizedUserId = userId.trim();

    const profile = await getProfile(normalizedUserId);

    if (!profile) {
        throw createError(
            "Developer profile not found",
            404,
            "PROFILE_NOT_FOUND"
        );
    }

    const query = buildSearchQuery(profile);

    // searchIssues already filters non-English issues.
    const searchResult = await searchIssues(
        query,
        page,
        limit
    );

    // Rank the already-filtered issues.
    const ranked = searchResult.items.length
        ? await rankRecommendedIssues(
            normalizedUserId,
            searchResult.items
        )
        : [];

    return {
        success: true,
        userId: normalizedUserId,
        query,
        items: ranked,
        pagination: {
            page,
            limit,
            returned: ranked.length,
            totalGitHubMatches: searchResult.totalCount,
            hasNextPage:
                page < MAX_PAGE &&
                page * limit < searchResult.totalCount
        },
        rankingScope: "current_candidate_page",
        cacheStatus: searchResult.cacheStatus,
        rateLimit: searchResult.rateLimit
    };
}

export {
    getRecommendations,
    buildSearchQuery
};
