
import { githubGet } from "./githubService.js";

const ACTIVITY_WINDOW_DAYS = 30;

function getDateDaysAgo(days) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString();
}

function isWithinWindow(dateValue, cutoffTime) {
    if (!dateValue) {
        return false;
    }

    const timestamp = Date.parse(dateValue);

    return (
        Number.isFinite(timestamp) &&
        timestamp >= cutoffTime
    );
}

function getCommitDate(commit) {
    return (
        commit?.commit?.author?.date ||
        commit?.commit?.committer?.date ||
        null
    );
}

function calculateCommitScore(count) {
    if (count >= 5) return 30;
    if (count >= 3) return 24;
    if (count >= 1) return 15;
    return 0;
}

function calculateRecentActivityScore(count) {
    if (count >= 10) return 20;
    if (count >= 5) return 15;
    if (count >= 2) return 10;
    if (count >= 1) return 5;
    return 0;
}

function calculatePushScore(pushedAt) {
    if (!pushedAt) {
        return 0;
    }

    const timestamp = Date.parse(pushedAt);

    if (!Number.isFinite(timestamp)) {
        return 0;
    }

    const ageInDays =
        (Date.now() - timestamp) / (1000 * 60 * 60 * 24);

    if (ageInDays <= 7) return 20;
    if (ageInDays <= 30) return 15;
    if (ageInDays <= 90) return 10;
    if (ageInDays <= 180) return 5;

    return 0;
}

function validateRepository(owner, repo) {
    const validName = /^[A-Za-z0-9_.-]+$/;

    if (
        typeof owner !== "string" ||
        typeof repo !== "string" ||
        !validName.test(owner) ||
        !validName.test(repo) ||
        owner === "." ||
        owner === ".." ||
        repo === "." ||
        repo === ".."
    ) {
        throw new Error("A valid GitHub owner and repository are required");
    }
}

function getRepositoryCoordinates(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid GitHub issue is required");
    }

    const repositoryUrl =
        issue.repositoryUrl ||
        issue.repository_url;

    if (typeof repositoryUrl === "string") {
        try {
            const url = new URL(repositoryUrl);
            const segments = url.pathname
                .split("/")
                .filter(Boolean);

            const reposIndex = segments.indexOf("repos");

            const coordinates = reposIndex >= 0
                ? segments.slice(reposIndex + 1, reposIndex + 3)
                : segments.slice(-2);

            if (coordinates.length === 2) {
                return {
                    owner: coordinates[0],
                    repo: coordinates[1].replace(/\.git$/, "")
                };
            }
        } catch {
            throw new Error("Invalid repository URL");
        }
    }

    const fullName =
        issue.repositoryFullName ||
        issue.repository_full_name ||
        issue.repositoryName;

    if (typeof fullName === "string") {
        const parts = fullName.split("/");

        if (parts.length === 2) {
            return {
                owner: parts[0],
                repo: parts[1]
            };
        }
    }

    throw new Error(
        "Repository owner and name could not be identified from the issue"
    );
}

async function analyzeRepositoryActivity(owner, repo) {
    validateRepository(owner, repo);

    const cutoff = getDateDaysAgo(ACTIVITY_WINDOW_DAYS);
    const cutoffTime = Date.parse(cutoff);

    const repositoryResult = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
    );

    const repository = repositoryResult.data;

    const commitsResult = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`,
        {
            since: cutoff,
            per_page: 100
        }
    );

    const issuesResult = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
        {
            state: "all",
            since: cutoff,
            per_page: 100
        }
    );

    const pullRequestsResult = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
        {
            state: "all",
            sort: "updated",
            direction: "desc",
            per_page: 100
        }
    );

    const commits = commitsResult.data;
    const issues = issuesResult.data;
    const pullRequests = pullRequestsResult.data;

    if (
        !Array.isArray(commits) ||
        !Array.isArray(issues) ||
        !Array.isArray(pullRequests)
    ) {
        throw new Error("GitHub returned invalid repository activity data");
    }

    const recentCommitCount = commits.filter(commit =>
        isWithinWindow(getCommitDate(commit), cutoffTime)
    ).length;

    const recentIssues = issues.filter(issue =>
        !issue.pull_request &&
        (
            isWithinWindow(issue.created_at, cutoffTime) ||
            isWithinWindow(issue.updated_at, cutoffTime)
        )
    );

    const recentPullRequests = pullRequests.filter(pullRequest =>
        (
            isWithinWindow(pullRequest.created_at, cutoffTime) ||
            isWithinWindow(pullRequest.updated_at, cutoffTime) ||
            isWithinWindow(pullRequest.merged_at, cutoffTime)
        )
    );

    const recentIssueCount = recentIssues.length;
    const recentPullRequestCount = recentPullRequests.length;

    const commitScore = calculateCommitScore(recentCommitCount);
    const pushScore = calculatePushScore(repository.pushed_at);

    const issueActivityScore =
        calculateRecentActivityScore(recentIssueCount);

    const pullRequestActivityScore =
        calculateRecentActivityScore(recentPullRequestCount);

    const maintenanceScore =
        repository.archived === false &&
        repository.disabled === false
            ? 10
            : 0;

    const repositoryActivityScore =
        commitScore +
        pushScore +
        issueActivityScore +
        pullRequestActivityScore +
        maintenanceScore;

    const reasons = [];

    reasons.push(
        `${recentCommitCount} commits found in the last ${ACTIVITY_WINDOW_DAYS} days`
    );

    reasons.push(
        `${recentIssueCount} issues created or updated in the last ${ACTIVITY_WINDOW_DAYS} days`
    );

    reasons.push(
        `${recentPullRequestCount} pull requests created, updated, or merged in the last ${ACTIVITY_WINDOW_DAYS} days`
    );

    if (repository.archived) {
        reasons.push("Repository is archived");
    } else if (repository.disabled) {
        reasons.push("Repository is disabled");
    } else {
        reasons.push("Repository is active and not archived");
    }

    return {
        repository: repository.full_name || `${owner}/${repo}`,
        repositoryActivityScore,
        activityWindowDays: ACTIVITY_WINDOW_DAYS,
        breakdown: {
            recentCommits: commitScore,
            repositoryPushActivity: pushScore,
            issueActivity: issueActivityScore,
            pullRequestActivity: pullRequestActivityScore,
            maintenance: maintenanceScore
        },
        signals: {
            recentCommitCount,
            recentIssueCount,
            recentPullRequestCount,
            lastPushAt: repository.pushed_at,
            archived: repository.archived,
            disabled: repository.disabled
        },
        reasons
    };
}

async function analyzeIssueRepositoryActivity(issue) {
    const { owner, repo } = getRepositoryCoordinates(issue);

    return analyzeRepositoryActivity(owner, repo);
}

export {
    analyzeRepositoryActivity,
    analyzeIssueRepositoryActivity
};
