
import "dotenv/config";

// =========================================
// GITHUB API CONFIGURATION
// =========================================

const GITHUB_API_BASE_URL = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";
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

function createGitHubError(message, code, status) {
    const error = new Error(message);
    error.code = code;
    error.status = status;
    return error;
}

function createRateLimitError(
    rateLimit,
    delaySeconds,
    status = 429
) {
    const error = createGitHubError(
        `GitHub API rate limit exceeded. Retry after ${delaySeconds} seconds.`,
        "GITHUB_RATE_LIMITED",
        429
    );

    error.githubStatus = status;
    error.isRateLimit = true;
    error.rateLimit = rateLimit;
    error.retryAfterSeconds = delaySeconds;
    error.retryAt = new Date(
        Date.now() + delaySeconds * 1000
    ).toISOString();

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
                "GitHub request timed out.",
                "GITHUB_TIMEOUT",
                504
            );
        }

        throw createGitHubError(
            "Unable to connect to GitHub.",
            "GITHUB_UNAVAILABLE",
            503
        );
    }

    let data;

    try {
        data = await response.json();
    } catch {
        throw createGitHubError(
            "GitHub returned invalid JSON.",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    // GitHub legitimately returns JSON objects AND arrays.
    if (
        data === null ||
        typeof data !== "object"
    ) {
        throw createGitHubError(
            "GitHub returned a malformed response.",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    const rateLimit = getRateLimitInfo(response.headers);

    // =========================================
    // HANDLE GITHUB API ERRORS
    // =========================================

    if (!response.ok) {
        console.error("GitHub API request failed:", {
            status: response.status,
            endpoint: url.pathname,
            message: data.message,
            errors: data.errors,
            rateLimit
        });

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

        if (response.status === 401) {
            throw createGitHubError(
                "GitHub authentication failed. Check your GITHUB_TOKEN.",
                "GITHUB_AUTH_FAILED",
                502
            );
        }

        if (response.status === 403) {
            throw createGitHubError(
                "GitHub denied the request. Check token permissions and API access.",
                "GITHUB_FORBIDDEN",
                502
            );
        }

        if (response.status === 404) {
            throw createGitHubError(
                "GitHub issue or repository not found.",
                "GITHUB_NOT_FOUND",
                404
            );
        }

        if (response.status === 422) {
            throw createGitHubError(
                "GitHub rejected the request parameters.",
                "GITHUB_INVALID_QUERY",
                502
            );
        }

        if (response.status >= 500) {
            throw createGitHubError(
                "GitHub is temporarily unavailable. Try again later.",
                "GITHUB_SERVER_ERROR",
                503
            );
        }

        throw createGitHubError(
            `GitHub API request failed (HTTP ${response.status}).`,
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
        throw createGitHubError(
            "A valid search term is required.",
            "INVALID_SEARCH_QUERY",
            400
        );
    }

    const query = searchTerm.trim();

    return githubGet("/search/issues", {
        q: query,
        page,
        per_page: perPage
    });
}

// =========================================
// ISSUE DETAILS VALIDATION
// =========================================

function validateIssueLocation(owner, repo, issueNumber) {
    const validOwner =
        typeof owner === "string" &&
        /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner) &&
        !owner.endsWith("-");

    const validRepo =
        typeof repo === "string" &&
        /^[A-Za-z0-9._-]{1,100}$/.test(repo) &&
        repo !== "." &&
        repo !== "..";

    const number = Number(issueNumber);

    const validNumber =
        /^\d+$/.test(String(issueNumber)) &&
        Number.isSafeInteger(number) &&
        number > 0;

    if (!validOwner || !validRepo || !validNumber) {
        throw createGitHubError(
            "A valid repository owner, name, and issue number are required.",
            "INVALID_ISSUE_LOCATION",
            400
        );
    }

    return {
        owner,
        repo,
        issueNumber: number
    };
}

// =========================================
// FETCH SPECIFIC ISSUE
// =========================================

async function getGitHubIssue(owner, repo, issueNumber) {
    const location = validateIssueLocation(
        owner,
        repo,
        issueNumber
    );

    const endpoint =
        `/repos/${location.owner}/${location.repo}/issues/${location.issueNumber}`;

    const result = await githubGet(endpoint);

    if (
        Array.isArray(result.data) ||
        !result.data ||
        typeof result.data.number !== "number" ||
        typeof result.data.title !== "string"
    ) {
        throw createGitHubError(
            "GitHub returned invalid issue details.",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    // GitHub's issue endpoint also returns pull requests.
    if (result.data.pull_request) {
        throw createGitHubError(
            "The requested number belongs to a pull request, not an issue.",
            "GITHUB_NOT_AN_ISSUE",
            404
        );
    }

    return result;
}

// =========================================
// FETCH ISSUE COMMENTS
// =========================================

async function getGitHubIssueComments(
    owner,
    repo,
    issueNumber,
    page = 1,
    perPage = 30
) {
    const location = validateIssueLocation(
        owner,
        repo,
        issueNumber
    );

    if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(perPage) ||
        perPage < 1 ||
        perPage > 100
    ) {
        throw createGitHubError(
            "Invalid comments pagination.",
            "INVALID_COMMENTS_PAGINATION",
            400
        );
    }

    const endpoint =
        `/repos/${location.owner}/${location.repo}/issues/${location.issueNumber}/comments`;

    const result = await githubGet(endpoint, {
        page,
        per_page: perPage
    });

    if (!Array.isArray(result.data)) {
        throw createGitHubError(
            "GitHub returned invalid issue comments.",
            "GITHUB_INVALID_RESPONSE",
            502
        );
    }

    return result;
}

export {
    githubGet,
    searchGitHubIssues,
    getGitHubIssue,
    getGitHubIssueComments,
    GITHUB_API_BASE_URL
};
