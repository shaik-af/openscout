
import { githubGet } from "./githubService.js";

// =========================================
// REPOSITORY HEALTH CONFIGURATION
// =========================================

const HEALTH_WINDOW_DAYS = 90;
const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;

// =========================================
// REPOSITORY IDENTIFICATION
// =========================================

// Extract the GitHub owner and repository name from an issue.
function getRepositoryCoordinates(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid issue is required");
    }

    const repositoryUrl =
        issue.repositoryUrl || issue.repository_url;

    if (typeof repositoryUrl === "string") {
        let url;

        try {
            url = new URL(repositoryUrl);
        } catch {
            throw new Error("Invalid repository URL");
        }

        if (url.hostname !== "github.com") {
            throw new Error("Repository URL must belong to GitHub");
        }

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
    }

    // Use the normalized repository name if a URL is unavailable.
    const fullName =
        issue.repositoryName ||
        issue.repositoryFullName;

    if (typeof fullName === "string") {
        const parts = fullName.split("/");

        if (parts.length === 2 && parts.every(Boolean)) {
            return {
                owner: parts[0],
                repo: parts[1]
            };
        }
    }

    throw new Error(
        "Repository coordinates could not be identified"
    );
}

// =========================================
// DATE UTILITIES
// =========================================

// Generate the date from which recent repository activity is counted.
function getHealthCutoffDate() {
    const date = new Date();

    date.setUTCDate(
        date.getUTCDate() - HEALTH_WINDOW_DAYS
    );

    return date.toISOString();
}

// Check whether a date falls within the selected activity window.
function isWithinHealthWindow(dateValue, cutoffTime) {
    if (!dateValue) {
        return false;
    }

    const timestamp = Date.parse(dateValue);

    return (
        Number.isFinite(timestamp) &&
        timestamp >= cutoffTime &&
        timestamp <= Date.now()
    );
}

// =========================================
// REPOSITORY METADATA
// =========================================

// Retrieve basic repository information from GitHub.
async function getRepositoryHealthMetadata(owner, repo) {
    const result = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
    );

    const repository = result.data;

    if (
        !repository ||
        typeof repository !== "object" ||
        typeof repository.full_name !== "string"
    ) {
        throw new Error(
            "GitHub returned invalid repository metadata"
        );
    }

    return {
        fullName: repository.full_name,
        archived: typeof repository.archived === "boolean"
            ? repository.archived
            : null,
        disabled: typeof repository.disabled === "boolean"
            ? repository.disabled
            : null,
        pushedAt: repository.pushed_at || null,
        openIssuesCount: repository.open_issues_count ?? null,
        defaultBranch: repository.default_branch || null
    };
}

// =========================================
// REPOSITORY ACTIVITY
// =========================================

// Retrieve recent commits, issues, pull requests and releases.
async function getRepositoryHealthActivity(owner, repo) {
    const since = getHealthCutoffDate();
    const cutoffTime = Date.parse(since);

    const encodedRepository =
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

    // Fetch independent GitHub resources concurrently.
    const [
        commitsResult,
        issuesResult,
        pullRequestsResult,
        releasesResult
    ] = await Promise.all([
        githubGet(
            `${encodedRepository}/commits`,
            {
                since,
                per_page: 100
            }
        ),

        githubGet(
            `${encodedRepository}/issues`,
            {
                state: "all",
                since,
                per_page: 100
            }
        ),

        githubGet(
            `${encodedRepository}/pulls`,
            {
                state: "all",
                sort: "updated",
                direction: "desc",
                per_page: 100
            }
        ),

        githubGet(
            `${encodedRepository}/releases`,
            {
                per_page: 100
            }
        )
    ]);

    // Verify that GitHub returned the expected data structures.
    if (
        !Array.isArray(commitsResult.data) ||
        !Array.isArray(issuesResult.data) ||
        !Array.isArray(pullRequestsResult.data) ||
        !Array.isArray(releasesResult.data)
    ) {
        throw new Error(
            "GitHub returned invalid repository activity data"
        );
    }

    // GitHub's issues endpoint also returns pull requests.
    // Exclude those to avoid counting them twice.
    const recentIssues = issuesResult.data.filter(
        issue => !issue.pull_request
    );

    // Count pull requests with recent creation, update or merge activity.
    const recentPullRequests = pullRequestsResult.data.filter(
        pullRequest =>
            isWithinHealthWindow(
                pullRequest.created_at,
                cutoffTime
            ) ||
            isWithinHealthWindow(
                pullRequest.updated_at,
                cutoffTime
            ) ||
            isWithinHealthWindow(
                pullRequest.merged_at,
                cutoffTime
            )
    );

    // Count releases published within the activity window.
    const recentReleases = releasesResult.data.filter(
        release =>
            isWithinHealthWindow(
                release.published_at,
                cutoffTime
            )
    );

    return {
        recentCommitCount: commitsResult.data.length,

        recentIssueCount: recentIssues.length,

        openIssueCount: recentIssues.filter(
            issue => issue.state === "open"
        ).length,

        closedIssueCount: recentIssues.filter(
            issue => issue.state === "closed"
        ).length,

        recentPullRequestCount: recentPullRequests.length,

        recentReleaseCount: recentReleases.length,

        recentReleases: recentReleases.slice(0, 5).map(
            release => ({
                name: release.name,
                publishedAt: release.published_at,
                url: release.html_url
            })
        ),

        activityWindowDays: HEALTH_WINDOW_DAYS
    };
}

// =========================================
// REPOSITORY DOCUMENTATION
// =========================================

// Check the repository root for README, contribution guidelines
// and a documentation directory.
async function getRepositoryDocumentation(owner, repo) {
    const result = await githubGet(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`
    );

    if (!Array.isArray(result.data)) {
        throw new Error(
            "Invalid repository contents response"
        );
    }

    const files = result.data
        .filter(item => typeof item.name === "string")
        .map(item => item.name.toLowerCase());

    const hasReadme = files.some(name =>
        /^readme(\.|$)/.test(name)
    );

    const hasContributionGuidelines = files.some(name =>
        /^contributing(\.|$)/.test(name)
    );

    const hasDocumentation = files.includes("docs");

    return {
        hasReadme,
        hasContributionGuidelines,
        hasDocumentation
    };
}

// =========================================
// INDIVIDUAL HEALTH SCORING
// =========================================

// Score recent commit activity.
function calculateCommitHealth(count) {
    if (count >= 10) return 100;
    if (count >= 5) return 75;
    if (count >= 1) return 50;

    return 0;
}

// Score recent issue activity.
function calculateIssueActivityHealth(count) {
    if (count >= 10) return 100;
    if (count >= 5) return 75;
    if (count >= 1) return 50;

    return 0;
}

// Score recent pull request activity.
function calculatePullRequestHealth(count) {
    if (count >= 10) return 100;
    if (count >= 5) return 75;
    if (count >= 1) return 50;

    return 0;
}

// Estimate issue resolution activity using recently updated issues.
// No issue activity means there is insufficient evidence for this metric.
function calculateIssueResolutionHealth(openCount, closedCount) {
    const total = openCount + closedCount;

    if (total === 0) {
        return null;
    }

    return Math.round(
        (closedCount / total) * 100
    );
}

// Score recent release activity.
function calculateReleaseHealth(count) {
    if (count >= 3) return 100;
    if (count >= 1) return 70;

    return 0;
}

// Score repository documentation availability.
function calculateDocumentationHealth(documentation) {
    let score = 0;

    if (documentation.hasReadme) {
        score += 40;
    }

    if (documentation.hasContributionGuidelines) {
        score += 40;
    }

    if (documentation.hasDocumentation) {
        score += 20;
    }

    return score;
}

// Evaluate repository maintenance using its last push date.
function calculateMaintenanceHealth(repository) {
    // Archived and disabled repositories are not actively maintained.
    if (
        repository.archived === true ||
        repository.disabled === true
    ) {
        return 0;
    }

    // Missing maintenance information must not automatically mean zero.
    if (
        repository.archived === null ||
        repository.disabled === null ||
        !repository.pushedAt
    ) {
        return null;
    }

    const pushedTimestamp = Date.parse(repository.pushedAt);

    if (!Number.isFinite(pushedTimestamp)) {
        return null;
    }

    const ageInDays =
        (Date.now() - pushedTimestamp) /
        MILLISECONDS_PER_DAY;

    if (ageInDays < 0) {
        return null;
    }

    if (ageInDays <= 30) return 100;
    if (ageInDays <= 90) return 75;
    if (ageInDays <= 180) return 50;
    if (ageInDays <= 365) return 25;

    return 0;
}

// =========================================
// REPOSITORY HEALTH SCORE (H)
// =========================================

// Combine all available repository signals using weighted scoring.
function calculateRepositoryHealthScore(
    repository,
    activity,
    documentation
) {
    const components = [
        {
            name: "maintenance",
            weight: 20,
            score: calculateMaintenanceHealth(repository)
        },
        {
            name: "commits",
            weight: 20,
            score: calculateCommitHealth(
                activity.recentCommitCount
            )
        },
        {
            name: "issueActivity",
            weight: 15,
            score: calculateIssueActivityHealth(
                activity.recentIssueCount
            )
        },
        {
            name: "issueResolution",
            weight: 10,
            score: calculateIssueResolutionHealth(
                activity.openIssueCount,
                activity.closedIssueCount
            )
        },
        {
            name: "pullRequests",
            weight: 10,
            score: calculatePullRequestHealth(
                activity.recentPullRequestCount
            )
        },
        {
            name: "releases",
            weight: 10,
            score: calculateReleaseHealth(
                activity.recentReleaseCount
            )
        },
        {
            name: "documentation",
            weight: 15,
            score: calculateDocumentationHealth(
                documentation
            )
        }
    ];

    // Exclude unavailable metrics instead of treating them as zero.
    const availableComponents = components.filter(
        component => component.score !== null
    );

    // Calculate the total weight of the available evidence.
    const availableWeight = availableComponents.reduce(
        (total, component) =>
            total + component.weight,
        0
    );

    // Calculate the weighted total.
    const weightedScore = availableComponents.reduce(
        (total, component) =>
            total + component.score * component.weight,
        0
    );

    // Reweight available components proportionally.
    const repositoryHealthScore = availableWeight === 0
        ? null
        : Math.round(weightedScore / availableWeight);

    // Evidence coverage represents the percentage of original
    // scoring weight supported by available information.
    const evidenceCoverage = availableWeight;

    // Preserve individual component scores for analysis.
    const breakdown = Object.fromEntries(
        components.map(component => [
            component.name,
            component.score
        ])
    );

    // Archived or disabled repositories receive a zero overall score.
    if (
        repository.archived === true ||
        repository.disabled === true
    ) {
        return {
            repositoryHealthScore: 0,
            evidenceCoverage,
            breakdown,
            healthStatus: repository.archived === true
                ? "Archived"
                : "Disabled"
        };
    }

    return {
        repositoryHealthScore,
        evidenceCoverage,
        breakdown,

        // Convert the numerical score into a readable status.
        healthStatus: repositoryHealthScore === null
            ? "Unknown"
            : repositoryHealthScore >= 75
                ? "Healthy"
                : repositoryHealthScore >= 50
                    ? "Moderate"
                    : "Needs Review"
    };
}

// =========================================
// COMPLETE REPOSITORY HEALTH ANALYSIS
// =========================================

// Retrieve all repository signals and calculate the final health score.
async function analyzeRepositoryHealth(owner, repo) {
    const [
        repository,
        activity,
        documentation
    ] = await Promise.all([
        getRepositoryHealthMetadata(owner, repo),
        getRepositoryHealthActivity(owner, repo),
        getRepositoryDocumentation(owner, repo)
    ]);

    const healthResult = calculateRepositoryHealthScore(
        repository,
        activity,
        documentation
    );

    return {
        repository: repository.fullName,

        repositoryHealthScore:
            healthResult.repositoryHealthScore,

        healthStatus:
            healthResult.healthStatus,

        evidenceCoverage:
            healthResult.evidenceCoverage,

        breakdown:
            healthResult.breakdown,

        // Retain the original signals for explanations and debugging.
        signals: {
            ...repository,
            ...activity,
            ...documentation
        }
    };
}

// Accept a normalized GitHub issue and analyze its repository.
async function analyzeIssueRepositoryHealth(issue) {
    const { owner, repo } = getRepositoryCoordinates(issue);

    return analyzeRepositoryHealth(owner, repo);
}

// =========================================
// EXPORTS
// =========================================

export {
    getRepositoryCoordinates,
    getRepositoryHealthMetadata,
    getRepositoryHealthActivity,
    getRepositoryDocumentation,
    calculateRepositoryHealthScore,
    analyzeRepositoryHealth,
    analyzeIssueRepositoryHealth
};
