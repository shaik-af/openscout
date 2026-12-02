
import {
    githubGet,
    getGitHubIssue
} from "./githubService.js";

import { normalizeIssue } from "./issueService.js";

// =========================================
// CONFIGURATION
// =========================================

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 50;
const MAX_REPOSITORY_FILES = 10000;

const evidenceCache = new Map();
const pendingRequests = new Map();

// =========================================
// ERROR HELPERS
// =========================================

function createEvidenceError(message, code, status) {
    const error = new Error(message);

    error.code = code;
    error.status = status;

    return error;
}

function invalidResponse(message) {
    return createEvidenceError(
        message,
        "GITHUB_INVALID_RESPONSE",
        502
    );
}

// =========================================
// INPUT VALIDATION
// =========================================

function validateAnalysisLocation(owner, repo, issueNumber) {
    const validOwner =
        typeof owner === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(owner) &&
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
        throw createEvidenceError(
            "Valid repository owner, name and issue number are required.",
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
// CACHE MANAGEMENT
// =========================================

function getCacheKey(location) {
    return JSON.stringify({
        owner: location.owner.toLowerCase(),
        repo: location.repo.toLowerCase(),
        issueNumber: location.issueNumber
    });
}

function removeExpiredEntries() {
    const now = Date.now();

    for (const [key, entry] of evidenceCache.entries()) {
        if (now - entry.timestamp >= CACHE_TTL_MS) {
            evidenceCache.delete(key);
        }
    }
}

function getCachedEvidence(key) {
    removeExpiredEntries();

    const entry = evidenceCache.get(key);

    if (!entry) {
        return null;
    }

    // Refresh cache entry ordering.
    evidenceCache.delete(key);
    evidenceCache.set(key, entry);

    return structuredClone(entry.data);
}

function setCachedEvidence(key, data) {
    removeExpiredEntries();

    if (
        !evidenceCache.has(key) &&
        evidenceCache.size >= MAX_CACHE_ENTRIES
    ) {
        const oldestKey = evidenceCache.keys().next().value;

        evidenceCache.delete(oldestKey);
    }

    evidenceCache.set(key, {
        data: structuredClone(data),
        timestamp: Date.now()
    });
}

function clearAnalysisEvidenceCache() {
    evidenceCache.clear();
}

// =========================================
// ISSUE NORMALIZATION
// =========================================

function normalizeAnalysisIssue(rawIssue, location) {
    if (
        !rawIssue ||
        typeof rawIssue !== "object" ||
        Array.isArray(rawIssue) ||
        typeof rawIssue.title !== "string" ||
        !rawIssue.title.trim() ||
        rawIssue.number !== location.issueNumber
    ) {
        throw invalidResponse(
            "GitHub returned invalid issue evidence."
        );
    }

    if (rawIssue.pull_request) {
        throw createEvidenceError(
            "The requested item is a pull request, not an issue.",
            "GITHUB_NOT_AN_ISSUE",
            404
        );
    }

    const normalized = normalizeIssue(rawIssue);

    const labels = Array.isArray(rawIssue.labels)
        ? rawIssue.labels
            .map(label =>
                typeof label === "string"
                    ? label
                    : label?.name
            )
            .filter(label =>
                typeof label === "string" &&
                label.trim().length > 0
            )
        : [];

    const description =
        typeof rawIssue.body === "string"
            ? rawIssue.body
            : "";

    const assignees = Array.isArray(rawIssue.assignees)
        ? rawIssue.assignees
            .map(assignee => assignee?.login)
            .filter(login => typeof login === "string")
        : typeof rawIssue.assignee?.login === "string"
            ? [rawIssue.assignee.login]
            : null;

    return {
        ...normalized,

        owner: location.owner,
        repo: location.repo,
        number: rawIssue.number,

        title: rawIssue.title,
        description,
        body: description,

        labels: [...new Set(labels)],

        state:
            rawIssue.state === "open" ||
            rawIssue.state === "closed"
                ? rawIssue.state
                : null,

        locked:
            typeof rawIssue.locked === "boolean"
                ? rawIssue.locked
                : null,

        assignees,

        isAssigned:
            assignees === null
                ? null
                : assignees.length > 0,

        commentsCount:
            Number.isSafeInteger(rawIssue.comments) &&
            rawIssue.comments >= 0
                ? rawIssue.comments
                : null,

        createdAt: rawIssue.created_at || null,
        updatedAt: rawIssue.updated_at || null,
        closedAt: rawIssue.closed_at || null,

        issueUrl:
            `https://github.com/${location.owner}` +
            `/${location.repo}/issues/${location.issueNumber}`,

        repositoryName:
            `${location.owner}/${location.repo}`,

        repositoryUrl:
            `https://github.com/${location.owner}/${location.repo}`
    };
}

// =========================================
// REPOSITORY NORMALIZATION
// =========================================

function normalizeRepositoryEvidence(rawRepository) {
    if (
        !rawRepository ||
        typeof rawRepository !== "object" ||
        Array.isArray(rawRepository) ||
        typeof rawRepository.full_name !== "string"
    ) {
        throw invalidResponse(
            "GitHub returned invalid repository metadata."
        );
    }

    return {
        id: rawRepository.id ?? null,

        name: rawRepository.name ?? null,
        fullName: rawRepository.full_name,

        description:
            typeof rawRepository.description === "string"
                ? rawRepository.description
                : "",

        url: rawRepository.html_url ?? null,

        language: rawRepository.language ?? null,

        defaultBranch:
            typeof rawRepository.default_branch === "string"
                ? rawRepository.default_branch
                : null,

        topics: Array.isArray(rawRepository.topics)
            ? rawRepository.topics.filter(
                topic => typeof topic === "string"
            )
            : [],

        archived:
            typeof rawRepository.archived === "boolean"
                ? rawRepository.archived
                : null,

        disabled:
            typeof rawRepository.disabled === "boolean"
                ? rawRepository.disabled
                : null,

        fork:
            typeof rawRepository.fork === "boolean"
                ? rawRepository.fork
                : null,

        hasIssues:
            typeof rawRepository.has_issues === "boolean"
                ? rawRepository.has_issues
                : null,

        stars: rawRepository.stargazers_count ?? null,
        forks: rawRepository.forks_count ?? null,

        openIssuesCount:
            rawRepository.open_issues_count ?? null,

        size: rawRepository.size ?? null,

        license: rawRepository.license?.spdx_id ?? null,

        createdAt: rawRepository.created_at ?? null,
        updatedAt: rawRepository.updated_at ?? null,
        pushedAt: rawRepository.pushed_at ?? null
    };
}

// =========================================
// REPOSITORY TREE NORMALIZATION
// =========================================

function normalizeRepositoryTree(rawTree, reference) {
    if (
        !rawTree ||
        typeof rawTree !== "object" ||
        !Array.isArray(rawTree.tree) ||
        typeof rawTree.sha !== "string"
    ) {
        throw invalidResponse(
            "GitHub returned an invalid repository tree."
        );
    }

    const uniqueFiles = new Map();

    let invalidEntries = false;

    for (const entry of rawTree.tree) {
        if (!entry || typeof entry.type !== "string") {
            invalidEntries = true;
            continue;
        }

        // Exclude directories and submodules.
        if (entry.type !== "blob") {
            continue;
        }

        if (
            typeof entry.path !== "string" ||
            !entry.path.trim()
        ) {
            invalidEntries = true;
            continue;
        }

        uniqueFiles.set(entry.path, {
            path: entry.path,
            sha: entry.sha ?? null,
            size: entry.size ?? null,
            mode: entry.mode ?? null,
            type: "blob",
            source: "repository-tree",
            verified: true
        });
    }

    const allFiles = [...uniqueFiles.values()]
        .sort((first, second) =>
            first.path.localeCompare(second.path)
        );

    const files = allFiles.slice(
        0,
        MAX_REPOSITORY_FILES
    );

    const locallyTruncated =
        allFiles.length > MAX_REPOSITORY_FILES;

    const truncated =
        rawTree.truncated === true ||
        locallyTruncated;

    return {
        available: true,

        reference,
        sha: rawTree.sha,

        files,
        fileCount: files.length,

        truncated,

        complete:
            rawTree.truncated === false &&
            !locallyTruncated &&
            !invalidEntries,

        invalidEntries,

        githubTruncated: rawTree.truncated === true,
        locallyTruncated,

        error: null
    };
}

// =========================================
// OPTIONAL EVIDENCE FAILURES
// =========================================

function summarizeEvidenceError(error) {
    return {
        code: error?.code || "EVIDENCE_UNAVAILABLE",

        status:
            Number.isInteger(error?.status)
                ? error.status
                : null
    };
}

function unavailableTree(reference, error = null) {
    return {
        available: false,

        reference,
        sha: null,

        files: [],
        fileCount: 0,

        truncated: null,
        complete: false,

        invalidEntries: false,
        githubTruncated: null,
        locallyTruncated: false,

        error
    };
}

// =========================================
// FETCH REPOSITORY METADATA
// =========================================

async function fetchRepositoryMetadata(location, client) {
    const endpoint =
        `/repos/${location.owner}/${location.repo}`;

    const result = await client.githubGet(endpoint);

    return {
        repository: normalizeRepositoryEvidence(result.data),
        rateLimit: result.rateLimit ?? null
    };
}

// =========================================
// FETCH REPOSITORY TREE
// =========================================

async function fetchRepositoryTree(
    location,
    reference,
    client
) {
    if (!reference) {
        return {
            tree: unavailableTree(null),
            rateLimit: null
        };
    }

    const endpoint =
        `/repos/${location.owner}/${location.repo}` +
        `/git/trees/${encodeURIComponent(reference)}`;

    const result = await client.githubGet(endpoint, {
        recursive: 1
    });

    return {
        tree: normalizeRepositoryTree(
            result.data,
            reference
        ),

        rateLimit: result.rateLimit ?? null
    };
}

// =========================================
// MAIN EVIDENCE RETRIEVAL
// =========================================

async function collectEvidence(location, client) {
    const limitations = [];

    const rateLimit = {
        issue: null,
        repository: null,
        tree: null
    };

    // Issue details are mandatory.
    // Any failure here propagates to the caller.

    const issueResult = await client.getGitHubIssue(
        location.owner,
        location.repo,
        location.issueNumber
    );

    const issue = normalizeAnalysisIssue(
        issueResult.data,
        location
    );

    if (issue.state === "closed") {
        throw createEvidenceError(
            "This issue is closed and is no longer available for contribution.",
            "ISSUE_CLOSED",
            409
        );
    }

    rateLimit.issue = issueResult.rateLimit ?? null;

    if (!issue.description.trim()) {
        limitations.push(
            "The issue has no usable description."
        );
    }

    if (issue.labels.length === 0) {
        limitations.push(
            "No issue labels are available."
        );
    }

    if (issue.assignees === null) {
        limitations.push(
            "Issue assignment information is unavailable."
        );
    }

    // Repository metadata is optional evidence.

    let repository = null;
    let repositoryError = null;

    try {
        const result = await fetchRepositoryMetadata(
            location,
            client
        );

        repository = result.repository;
        rateLimit.repository = result.rateLimit;

    } catch (error) {
        repositoryError = summarizeEvidenceError(error);

        limitations.push(
            "Repository metadata could not be retrieved."
        );
    }

    // Repository file paths are optional evidence.

    let repositoryTree = unavailableTree(
        repository?.defaultBranch ?? null
    );

    if (repository?.defaultBranch) {
        try {
            const result = await fetchRepositoryTree(
                location,
                repository.defaultBranch,
                client
            );

            repositoryTree = result.tree;
            rateLimit.tree = result.rateLimit;

        } catch (error) {
            repositoryTree = unavailableTree(
                repository.defaultBranch,
                summarizeEvidenceError(error)
            );

            limitations.push(
                "Repository file paths could not be verified."
            );
        }

    } else {
        limitations.push(
            "The repository default branch is unavailable."
        );
    }

    if (repositoryTree.truncated) {
        limitations.push(
            "The repository tree is truncated. " +
            "Some file paths may not be included."
        );
    }

    if (
        repositoryTree.available &&
        !repositoryTree.complete &&
        !repositoryTree.truncated
    ) {
        limitations.push(
            "Repository tree completeness could not be confirmed."
        );
    }

    return {
        issue,

        repository,

        repositoryTree,

        evidence: {
            issueAvailable: true,

            descriptionAvailable:
                issue.description.trim().length > 0,

            labelsAvailable: issue.labels.length > 0,

            repositoryAvailable: repository !== null,

            repositoryTreeAvailable:
                repositoryTree.available,

            repositoryTreeComplete:
                repositoryTree.complete,

            repositoryError,

            limitations
        },

        rateLimit,

        fetchedAt: new Date().toISOString()
    };
}

// =========================================
// PUBLIC SERVICE
// =========================================

const defaultClient = {
    githubGet,
    getGitHubIssue
};

async function getAnalysisEvidence(
    owner,
    repo,
    issueNumber,
    options = {}
) {
    const location = validateAnalysisLocation(
        owner,
        repo,
        issueNumber
    );

    const client = options.client ?? defaultClient;

    // Custom clients are used for isolated unit tests.
    const useCache =
        options.useCache !== false &&
        client === defaultClient;

    const key = getCacheKey(location);

    if (useCache) {
        const cached = getCachedEvidence(key);

        if (cached) {
            return {
                ...cached,
                cacheStatus: "HIT"
            };
        }

        if (pendingRequests.has(key)) {
            const result = await pendingRequests.get(key);

            return {
                ...structuredClone(result),
                cacheStatus: "SHARED"
            };
        }
    }

    const request = collectEvidence(location, client);

    if (useCache) {
        pendingRequests.set(key, request);
    }

    try {
        const result = await request;

        // Do not cache incomplete or failed upstream evidence.
        // A retry should be able to recover missing data.

        if (
            useCache &&
            result.evidence.repositoryAvailable &&
            result.evidence.repositoryTreeAvailable &&
            result.repositoryTree.complete
        ) {
            setCachedEvidence(key, result);
        }

        return {
            ...structuredClone(result),

            cacheStatus: useCache
                ? "MISS"
                : "BYPASS"
        };

    } finally {
        if (useCache) {
            pendingRequests.delete(key);
        }
    }
}

export {
    getAnalysisEvidence,
    validateAnalysisLocation,
    normalizeAnalysisIssue,
    normalizeRepositoryEvidence,
    normalizeRepositoryTree,
    clearAnalysisEvidenceCache
};
