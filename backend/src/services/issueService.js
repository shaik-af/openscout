import { franc } from "franc";
import { searchGitHubIssues } from "./githubService.js";
import { cacheIssues } from "./issueCacheService.js";

const ISSUE_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

const issueCache = new Map();
const pendingSearches = new Map();

let pendingCacheWrites = 0;

function persistIssues(issues) {
    if (!issues.length || pendingCacheWrites >= 8) {
        return;
    }

    pendingCacheWrites++;

    void Promise.resolve()
        .then(() => cacheIssues(issues))
        .catch(error => {
            console.warn(
                "Persistent issue cache write failed:",
                error?.code ?? error?.name
            );
        })
        .finally(() => {
            pendingCacheWrites--;
        });
}

// =========================================
// CACHE FUNCTIONS
// =========================================

function getCachedResults(cacheKey) {
    const cachedEntry = issueCache.get(cacheKey);

    if (!cachedEntry) {
        return null;
    }

    const isExpired =
        Date.now() - cachedEntry.timestamp >= ISSUE_CACHE_TTL_MS;

    if (isExpired) {
        issueCache.delete(cacheKey);
        return null;
    }

    issueCache.delete(cacheKey);
    issueCache.set(cacheKey, cachedEntry);

    return cachedEntry.data;
}

function removeExpiredCacheEntries() {
    const currentTime = Date.now();

    for (const [key, entry] of issueCache.entries()) {
        if (
            currentTime - entry.timestamp >= ISSUE_CACHE_TTL_MS
        ) {
            issueCache.delete(key);
        }
    }
}

function setCachedResults(cacheKey, data) {
    removeExpiredCacheEntries();

    if (
        !issueCache.has(cacheKey) &&
        issueCache.size >= MAX_CACHE_ENTRIES
    ) {
        const oldestKey = issueCache.keys().next().value;
        issueCache.delete(oldestKey);
    }

    issueCache.set(cacheKey, {
        data,
        timestamp: Date.now()
    });
}

// =========================================
// REPOSITORY NORMALIZATION
// =========================================

function normalizeRepository(repositoryApiUrl) {
    if (typeof repositoryApiUrl !== "string") {
        return {
            repositoryName: null,
            repositoryUrl: null
        };
    }

    try {
        const url = new URL(repositoryApiUrl);

        const parts = url.pathname
            .split("/")
            .filter(Boolean);

        const reposIndex = parts.indexOf("repos");

        if (
            url.hostname !== "api.github.com" ||
            reposIndex === -1 ||
            !parts[reposIndex + 1] ||
            !parts[reposIndex + 2]
        ) {
            return {
                repositoryName: null,
                repositoryUrl: null
            };
        }

        const owner = parts[reposIndex + 1];
        const repository = parts[reposIndex + 2];

        return {
            repositoryName: `${owner}/${repository}`,
            repositoryUrl: `https://github.com/${owner}/${repository}`
        };

    } catch {
        return {
            repositoryName: null,
            repositoryUrl: null
        };
    }
}

// =========================================
// ISSUE NORMALIZATION
// =========================================

function normalizeIssue(issue) {
    const repository = normalizeRepository(issue.repository_url);

    return {
        id: issue.id,
        number: issue.number,
        title: issue.title,
        description: issue.body ?? "",
        issueUrl: issue.html_url,
        repositoryName: repository.repositoryName,
        repositoryUrl: repository.repositoryUrl,
        labels: Array.isArray(issue.labels)
            ? issue.labels.map(label => label.name)
            : [],
        state: issue.state,
        createdAt: issue.created_at,
        updatedAt: issue.updated_at,
        commentCount: issue.comments
    };
}

// =========================================
// ISSUE VALIDATION
// =========================================

function isValidOpenIssue(issue) {
    if (
        !issue ||
        typeof issue !== "object" ||
        Array.isArray(issue)
    ) {
        return false;
    }

    if (Object.hasOwn(issue, "pull_request")) {
        return false;
    }

    if (issue.state !== "open") {
        return false;
    }

    if (
        !Number.isSafeInteger(issue.id) ||
        issue.id <= 0 ||
        !Number.isInteger(issue.number) ||
        issue.number <= 0
    ) {
        return false;
    }

    if (
        typeof issue.title !== "string" ||
        issue.title.trim().length === 0
    ) {
        return false;
    }

    try {
        const issueUrl = new URL(issue.html_url);

        if (
            issueUrl.hostname !== "github.com" ||
            !/^\/[^/]+\/[^/]+\/issues\/\d+$/.test(
                issueUrl.pathname
            )
        ) {
            return false;
        }

    } catch {
        return false;
    }

    try {
        const repositoryUrl = new URL(issue.repository_url);

        if (
            repositoryUrl.hostname !== "api.github.com" ||
            !/^\/repos\/[^/]+\/[^/]+$/.test(
                repositoryUrl.pathname
            )
        ) {
            return false;
        }

    } catch {
        return false;
    }

    if (
        typeof issue.created_at !== "string" ||
        Number.isNaN(Date.parse(issue.created_at)) ||
        typeof issue.updated_at !== "string" ||
        Number.isNaN(Date.parse(issue.updated_at))
    ) {
        return false;
    }

    if (
        !Number.isInteger(issue.comments) ||
        issue.comments < 0
    ) {
        return false;
    }

    if (
        !Array.isArray(issue.labels) ||
        !issue.labels.every(
            label =>
                label &&
                typeof label.name === "string"
        )
    ) {
        return false;
    }

    return true;
}

// =========================================
// DUPLICATE REMOVAL
// =========================================

function removeDuplicateIssues(issues) {
    const seenIssueIds = new Set();

    return issues.filter(issue => {
        if (seenIssueIds.has(issue.id)) {
            return false;
        }

        seenIssueIds.add(issue.id);
        return true;
    });
}

// =========================================
// ENGLISH LANGUAGE DETECTION
// =========================================

function cleanLanguageText(value) {
    if (typeof value !== "string") {
        return "";
    }

    return value
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/`[^`]*`/g, " ")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/<[^>]*>/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[#*_~>|]/g, " ")
        .replace(/[0-9{}()[\];=\\/]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function hasPredominantlyCjkText(text) {
    const eastAsian = (
        text.match(
            /[\u3400-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g
        ) || []
    ).length;

    const latin = (
        text.match(/[A-Za-z]/g) || []
    ).length;

    return eastAsian >= 4 && eastAsian > latin * 0.3;
}

function detectLanguage(text) {
    const cleaned = cleanLanguageText(text);

    if (cleaned.length < 20) {
        return "und";
    }

    return franc(cleaned, {
        minLength: 20,
        only: [
            "eng",
            "fra",
            "spa",
            "deu",
            "por",
            "ita",
            "nld",
            "rus",
            "pol",
            "tur",
            "ron",
            "hun",
            "ces",
            "swe",
            "dan",
            "nor",
            "fin",
            "vie",
            "ind",
            "jpn",
            "kor",
            "cmn"
        ]
    });
}

function isEnglishIssue(issue) {
    if (
        !issue ||
        typeof issue !== "object" ||
        Array.isArray(issue)
    ) {
        return false;
    }

    const title = cleanLanguageText(issue.title);

    const description = cleanLanguageText(
        issue.description ?? issue.body
    );

    const combined = `${title} ${description}`.trim();

    if (!combined) {
        return false;
    }

    if (
        hasPredominantlyCjkText(title) ||
        hasPredominantlyCjkText(description)
    ) {
        return false;
    }

    const titleLanguage = detectLanguage(title);
    const descriptionLanguage = detectLanguage(description);

    if (
        title.length >= 45 &&
        titleLanguage !== "eng" &&
        titleLanguage !== "und"
    ) {
        return false;
    }

    if (
        description.length >= 100 &&
        descriptionLanguage !== "eng" &&
        descriptionLanguage !== "und"
    ) {
        return false;
    }

    const combinedLanguage = detectLanguage(combined);

    if (combinedLanguage === "eng") {
        return true;
    }

    if (
        titleLanguage === "eng" &&
        description.length < 100
    ) {
        return true;
    }

    return false;
}

// =========================================
// MAIN ISSUE SEARCH SERVICE
// =========================================

async function searchIssues(searchTerm, page = 1, perPage = 20) {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();

    const cacheKey = JSON.stringify({
        searchTerm: normalizedSearchTerm,
        page,
        perPage
    });

    const cachedResults = getCachedResults(cacheKey);

    if (cachedResults) {
        return {
            ...cachedResults,
            items: cachedResults.items.filter(
                issue => issue.state === "open"
            ),
            cacheStatus: "HIT"
        };
    }

    const pendingSearch = pendingSearches.get(cacheKey);

    if (pendingSearch) {
        const responseData = await pendingSearch;

        return {
            ...responseData,
            cacheStatus: "HIT"
        };
    }

    const searchPromise = fetchAndCacheIssues(
        searchTerm,
        page,
        perPage,
        cacheKey
    );

    pendingSearches.set(cacheKey, searchPromise);

    try {
        const responseData = await searchPromise;

        return {
            ...responseData,
            cacheStatus: "MISS"
        };

    } finally {
        pendingSearches.delete(cacheKey);
    }
}

async function fetchAndCacheIssues(
    searchTerm,
    page,
    perPage,
    cacheKey
) {
    const result = await searchGitHubIssues(
        searchTerm,
        page,
        perPage
    );

    if (
        !result ||
        !result.data ||
        typeof result.data !== "object" ||
        Array.isArray(result.data) ||
        !Number.isSafeInteger(result.data.total_count) ||
        result.data.total_count < 0 ||
        !Array.isArray(result.data.items)
    ) {
        const error = new Error(
            "GitHub returned a malformed issue search response"
        );

        error.status = 502;
        error.code = "GITHUB_INVALID_RESPONSE";

        throw error;
    }

    const validIssues = result.data.items.filter(
        isValidOpenIssue
    );

    const uniqueIssues = removeDuplicateIssues(validIssues);

    const englishIssues = uniqueIssues.filter(
        isEnglishIssue
    );

    const normalizedIssues = englishIssues.map(
        normalizeIssue
    );

    const responseData = {
        totalCount: result.data.total_count,
        page,
        perPage,
        items: normalizedIssues,
        rateLimit: result.rateLimit
    };

    setCachedResults(cacheKey, responseData);

    // Persist validated issues without blocking search responses.
    persistIssues(englishIssues);

    return responseData;
}

export {
    searchIssues,
    normalizeIssue,
    removeDuplicateIssues,
    isEnglishIssue
};