
import "dotenv/config";

// =========================================
// GITHUB API CONFIGURATION
// =========================================

const GITHUB_API_BASE_URL = "https://api.github.com";
const GITHUB_API_VERSION = "2026-03-10";
const REQUEST_TIMEOUT_MS = 10000;

const rateLimitCooldowns = new Map();

// =========================================
// REQUEST HEADERS
// =========================================

function getGitHubHeaders() {
    const headers = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "OpenScout"
    };

    const token = process.env.GITHUB_TOKEN?.trim();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}

// =========================================
// RATE-LIMIT INFORMATION
// =========================================

function getRateLimitInfo(headers) {
    return {
        limit: headers.get("x-ratelimit-limit"),
        remaining: headers.get("x-ratelimit-remaining"),
        reset: headers.get("x-ratelimit-reset"),
        retryAfter: headers.get("retry-after"),
        resource: headers.get("x-ratelimit-resource")
    };
}

function getRateLimitResource(endpoint, rateLimit = {}) {
    if (rateLimit.resource) {
        return rateLimit.resource;
    }

    return endpoint.startsWith("/search/")
        ? "search"
        : "core";
}

function getRateLimitDelaySeconds(rateLimit) {
    if (rateLimit.retryAfter !== null) {
        const retryAfter = Number(rateLimit.retryAfter);

        if (Number.isFinite(retryAfter) && retryAfter >= 0) {
            return Math.max(1, Math.ceil(retryAfter));
        }
    }

    if (rateLimit.remaining === "0") {
        const resetTime = Number(rateLimit.reset);

        if (Number.isFinite(resetTime) && resetTime > 0) {
            return Math.max(
                1,
                Math.ceil(resetTime - Date.now() / 1000)
            );
        }
    }

    return 60;
}

// =========================================
// ERROR CREATION
// =========================================

function createRateLimitError(rateLimit, delaySeconds, status = 429) {
    const error = new Error(
        `GitHub API rate limit exceeded. Retry after ${delaySeconds} seconds.`
    );

    error.status = status;
    error.code = "GITHUB_RATE_LIMITED";
    error.isRateLimit = true;
    error.rateLimit = rateLimit;
    error.retryAfterSeconds = delaySeconds;
    error.retryAt = new Date(
        Date.now() + delaySeconds * 1000
    ).toISOString();

    return error;
}

function createGitHubError(message, code, status) {
    const error = new Error(message);

    error.code = code;
    error.status = status;

    return error;
}

function isRateLimitResponse(status, data, rateLimit) {
    if (status !== 403 && status !== 429) {
        return false;
    }

    return (
        rateLimit.remaining === "0" ||
        rateLimit.retryAfter !== null ||
        /rate.?limit|secondary rate|abuse detection/i.test(
            data?.message ?? ""
        )
    );
}

// =========================================
// RATE-LIMIT COOLDOWN
// =========================================

function checkRateLimitCooldown(resource) {
    const cooldown = rateLimitCooldowns.get(resource);

    if (!cooldown) {
        return;
    }

    const remainingMilliseconds =
        cooldown.blockedUntil - Date.now();

    if (remainingMilliseconds <= 0) {
        rateLimitCooldowns.delete(resource);
        return;
    }

    const remainingSeconds = Math.max(
        1,
        Math.ceil(remainingMilliseconds / 1000)
    );

    throw createRateLimitError(
        cooldown.rateLimit,
        remainingSeconds,
        cooldown.status
    );
}

// =========================================
// GITHUB GET REQUEST
// =========================================

async function githubGet(endpoint, queryParams = {}) {
    const resource = getRateLimitResource(endpoint);

    checkRateLimitCooldown(resource);

    const url = new URL(endpoint, GITHUB_API_BASE_URL);

    for (const [key, value] of Object.entries(queryParams)) {
        if (value !== undefined && value !== null) {
            url.searchParams.set(key, String(value));
        }
    }

    let response;

    // Send request to GitHub
    try {
        response = await fetch(url, {
            method: "GET",
            headers: getGitHubHeaders(),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });

    } catch (error) {
        if (
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        ) {
            throw createGitHubError(
                "GitHub request timed out",
                "GITHUB_TIMEOUT",
                504
            );
        }

        throw createGitHubError(
            "Unable to connect to GitHub",
            "GITHUB_UNAVAILABLE",
            503
        );
    }

    // Parse GitHub response
    let data;

    try {
        data = await response.json();

    } catch (error) {
        throw createGitHubError(
            "GitHub returned invalid JSON",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    // Validate response structure
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw createGitHubError(
            "GitHub returned a malformed response",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    const rateLimit = getRateLimitInfo(response.headers);

    // Handle unsuccessful GitHub responses
    if (!response.ok) {

        if (
            isRateLimitResponse(
                response.status,
                data,
                rateLimit
            )
        ) {
            const delaySeconds =
                getRateLimitDelaySeconds(rateLimit);

            const rateLimitResource =
                getRateLimitResource(endpoint, rateLimit);

            rateLimitCooldowns.set(rateLimitResource, {
                blockedUntil: Date.now() + delaySeconds * 1000,
                rateLimit,
                status: response.status
            });

            throw createRateLimitError(
                rateLimit,
                delaySeconds,
                response.status
            );
        }

        // Do not expose raw GitHub error messages to API users
        throw createGitHubError(
            "GitHub API request was unsuccessful",
            "GITHUB_API_ERROR",
            502
        );
    }

    return {
        data,
        rateLimit
    };
}

// =========================================
// ISSUE SEARCH
// =========================================

async function searchGitHubIssues(
    searchTerm,
    page = 1,
    perPage = 20
) {
    if (
        typeof searchTerm !== "string" ||
        searchTerm.trim().length === 0
    ) {
        const error = new Error("A valid search term is required");

        error.status = 400;
        error.code = "INVALID_SEARCH_QUERY";

        throw error;
    }

    const query = `${searchTerm.trim()} is:issue is:open`;

    const result = await githubGet("/search/issues", {
        q: query,
        page,
        per_page: perPage
    });

    return result;
}

export {
    githubGet,
    searchGitHubIssues,
    GITHUB_API_BASE_URL
};
