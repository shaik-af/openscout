
import { apiRequest } from "./api.js";
import { getClientId } from "../clientId.js";

const CONTRIBUTION_PATH = "/contributions";

export const CONTRIBUTION_STATUSES = Object.freeze([
    "interested",
    "in_progress",
    "submitted",
    "merged"
]);

export const EMPTY_CONTRIBUTION_COUNTS = Object.freeze({
    total: 0,
    interested: 0,
    in_progress: 0,
    submitted: 0,
    merged: 0
});

const JSON_HEADERS = {
    "Content-Type": "application/json",
    Accept: "application/json"
};

// =============================================
// CLIENT IDENTIFICATION
// =============================================

function resolveUserId() {
    const userId = getClientId();

    if (
        typeof userId !== "string" ||
        !userId.trim()
    ) {
        throw new Error(
            "Developer profile ID is unavailable."
        );
    }

    return userId.trim();
}

function createQuery(userId) {
    return new URLSearchParams({
        userId
    }).toString();
}

// =============================================
// VALIDATION
// =============================================

function isObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function validateStatus(status) {
    if (!CONTRIBUTION_STATUSES.includes(status)) {
        throw new Error(
            "Invalid contribution status."
        );
    }

    return status;
}

function validateRecordId(id) {
    if (
        typeof id !== "string" ||
        !id.trim()
    ) {
        throw new Error(
            "Contribution record ID is required."
        );
    }

    return id.trim();
}

function requiredText(value, field) {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        throw new Error(`${field} is required.`);
    }

    return value.trim();
}

export function normalizeContributionInput(input) {
    if (!isObject(input)) {
        throw new Error(
            "Contribution information is required."
        );
    }

    const rawIssueId = input.github_issue_id;

    if (
        typeof rawIssueId !== "string" &&
        !Number.isSafeInteger(rawIssueId)
    ) {
        throw new Error(
            "A valid GitHub issue ID is required."
        );
    }

    const githubIssueId = String(rawIssueId).trim();

    if (!/^[1-9]\d*$/.test(githubIssueId)) {
        throw new Error(
            "A valid GitHub issue ID is required."
        );
    }

    const issueNumber = Number(input.issue_number);

    if (
        !Number.isSafeInteger(issueNumber) ||
        issueNumber <= 0
    ) {
        throw new Error(
            "A valid issue number is required."
        );
    }

    const repository = requiredText(
        input.repository_full_name,
        "Repository name"
    );

    const issueTitle = requiredText(
        input.issue_title,
        "Issue title"
    );

    const issueUrl = requiredText(
        input.issue_url,
        "Issue URL"
    );

    return {
        github_issue_id: githubIssueId,
        repository_full_name: repository,
        issue_number: issueNumber,
        issue_title: issueTitle,
        issue_url: issueUrl,
        status: validateStatus(
            input.status ?? "interested"
        )
    };
}

// =============================================
// RESPONSE VALIDATION
// =============================================

function validateContribution(contribution) {
    if (
        !isObject(contribution) ||
        typeof contribution.id !== "string" ||
        !contribution.id.trim() ||
        !CONTRIBUTION_STATUSES.includes(
            contribution.status
        ) ||
        !/^[1-9]\d*$/.test(
            String(contribution.github_issue_id)
        )
    ) {
        throw new Error(
            "Invalid contribution response."
        );
    }

    return {
        ...contribution,
        github_issue_id: String(
            contribution.github_issue_id
        )
    };
}

function validateCounts(counts) {
    if (!isObject(counts)) {
        throw new Error(
            "Invalid contribution counts."
        );
    }

    const normalized = {};

    for (const key of Object.keys(
        EMPTY_CONTRIBUTION_COUNTS
    )) {
        const value = counts[key];

        if (
            !Number.isSafeInteger(value) ||
            value < 0
        ) {
            throw new Error(
                "Invalid contribution counts."
            );
        }

        normalized[key] = value;
    }

    const statusTotal =
        CONTRIBUTION_STATUSES.reduce(
            (total, status) =>
                total + normalized[status],
            0
        );

    if (statusTotal !== normalized.total) {
        throw new Error(
            "Inconsistent contribution counts."
        );
    }

    return normalized;
}

// =============================================
// FETCH CONTRIBUTIONS
// =============================================

export async function fetchContributions(
    { signal } = {}
) {
    const userId = resolveUserId();

    const data = await apiRequest(
        `${CONTRIBUTION_PATH}?${createQuery(userId)}`,
        {
            method: "GET",
            headers: {
                Accept: "application/json"
            },
            signal,
            cache: "no-store"
        }
    );

    if (
        data?.success !== true ||
        !Array.isArray(data.contributions)
    ) {
        throw new Error(
            "Invalid contributions response."
        );
    }

    return {
        contributions: data.contributions.map(
            validateContribution
        ),
        counts: validateCounts(data.counts)
    };
}

// =============================================
// CREATE CONTRIBUTION
// =============================================

export async function trackContribution(
    input,
    { signal } = {}
) {
    const userId = resolveUserId();

    const payload =
        normalizeContributionInput(input);

    const data = await apiRequest(
        CONTRIBUTION_PATH,
        {
            method: "POST",
            headers: JSON_HEADERS,
            body: JSON.stringify({
                ...payload,
                userId
            }),
            signal,
            cache: "no-store"
        }
    );

    if (data?.success !== true) {
        throw new Error(
            "Unable to track contribution."
        );
    }

    return validateContribution(
        data.contribution
    );
}

// =============================================
// UPDATE CONTRIBUTION
// =============================================

export async function updateContributionStatus(
    id,
    status,
    { signal } = {}
) {
    const userId = resolveUserId();
    const recordId = validateRecordId(id);

    validateStatus(status);

    const path =
        `${CONTRIBUTION_PATH}/` +
        `${encodeURIComponent(recordId)}` +
        `?${createQuery(userId)}`;

    const data = await apiRequest(path, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ status }),
        signal,
        cache: "no-store"
    });

    if (data?.success !== true) {
        throw new Error(
            "Unable to update contribution."
        );
    }

    const contribution = validateContribution(
        data.contribution
    );

    if (contribution.id !== recordId) {
        throw new Error(
            "Unexpected contribution record."
        );
    }

    return contribution;
}

// =============================================
// REMOVE CONTRIBUTION
// =============================================

export async function removeContribution(
    id,
    { signal } = {}
) {
    const userId = resolveUserId();
    const recordId = validateRecordId(id);

    const path =
        `${CONTRIBUTION_PATH}/` +
        `${encodeURIComponent(recordId)}` +
        `?${createQuery(userId)}`;

    const data = await apiRequest(path, {
        method: "DELETE",
        headers: {
            Accept: "application/json"
        },
        signal,
        cache: "no-store"
    });

    if (
        data?.success !== true ||
        data.deleted !== true ||
        data.id !== recordId
    ) {
        throw new Error(
            "Unable to remove contribution."
        );
    }

    return {
        id: data.id,
        deleted: true
    };
}
