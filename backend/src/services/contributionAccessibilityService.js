import { githubGet } from "./githubService.js";

const ACCESSIBILITY_WEIGHTS = {
    labels: 15,
    contributionGuidelines: 20,
    readme: 10,
    documentation: 10,
    assignment: 15,
    clarity: 20,
    contributionPath: 10
};

const HELPFUL_LABELS = [
    "good first issue",
    "help wanted",
    "beginner",
    "documentation",
    "bug",
    "enhancement"
];

function normalizeLabels(labels = []) {
    if (!Array.isArray(labels)) {
        return [];
    }

    return labels.map((label) => {
        if (typeof label === "string") {
            return label.trim().toLowerCase();
        }

        return label?.name?.trim().toLowerCase() || "";
    }).filter(Boolean);
}

function calculateLabelScore(labels) {
    if (labels.length === 0) {
        return 5;
    }

    const helpfulLabels = labels.filter((label) =>
        HELPFUL_LABELS.includes(label)
    );

    return helpfulLabels.length > 0 ? 15 : 8;
}

function calculateClarityScore(issue) {
    const title = issue.title?.trim() || "";
    const description = issue.description?.trim() || issue.body?.trim() || "";

    if (!title && !description) {
        return 0;
    }

    let score = 0;

    if (title.length >= 10) {
        score += 5;
    }

    if (description.length >= 100) {
        score += 5;
    }

    if (description.length >= 300) {
        score += 3;
    }

    if (
        /\b(implement|fix|update|add|remove|create|improve|support)\b/i.test(
            description
        )
    ) {
        score += 3;
    }

    if (
        /\b(steps|requirements|expected behavior|acceptance criteria|should|must)\b/i.test(
            description
        )
    ) {
        score += 4;
    }

    return Math.min(20, score);
}

function calculateContributionAccessibility(issue, repositorySignals = {}) {
    const labels = normalizeLabels(issue.labels);

    const assigned =
        Boolean(issue.assignee) ||
        (Array.isArray(issue.assignees) && issue.assignees.length > 0);

    const labelScore = calculateLabelScore(labels);

    const contributionGuidelinesScore =
        repositorySignals.hasContributionGuidelines ? 20 :
        repositorySignals.hasDocumentation ? 8 : 0;

    const readmeScore =
        repositorySignals.hasReadme ? 10 : 0;

    const documentationScore =
        repositorySignals.hasDocumentation ? 10 : 0;

    const assignmentScore = assigned ? 0 : 15;

    const clarityScore = calculateClarityScore(issue);

    const contributionPathScore =
        repositorySignals.repositoryAvailable &&
        !repositorySignals.archived &&
        !repositorySignals.disabled &&
        issue.state !== "closed"
            ? 10
            : 0;

    const breakdown = {
        labels: labelScore,
        contributionGuidelines: contributionGuidelinesScore,
        readme: readmeScore,
        documentation: documentationScore,
        assignment: assignmentScore,
        clarity: clarityScore,
        contributionPath: contributionPathScore
    };

    const contributionAccessibilityScore = Math.min(
        100,
        Object.values(breakdown).reduce(
            (total, score) => total + score,
            0
        )
    );

    const reasons = [];

    if (labels.length === 0) {
        reasons.push("Issue has no labels");
    } else if (labelScore === 15) {
        reasons.push("Helpful issue labels are available");
    } else {
        reasons.push("Issue labels provide limited contribution guidance");
    }

    if (repositorySignals.hasContributionGuidelines) {
        reasons.push("Repository contribution guidelines are available");
    } else {
        reasons.push("Contribution guidelines were not found");
    }

    if (repositorySignals.hasReadme) {
        reasons.push("Repository README is available");
    } else {
        reasons.push("Repository README was not found");
    }

    if (repositorySignals.hasDocumentation) {
        reasons.push("Repository documentation is available");
    } else {
        reasons.push("Repository documentation was not detected");
    }

    if (assigned) {
        reasons.push("Issue is already assigned");
    } else {
        reasons.push("Issue appears to be unassigned");
    }

    if (clarityScore >= 15) {
        reasons.push("Issue requirements are clearly described");
    } else {
        reasons.push("Issue requirements may need clarification");
    }

    if (contributionPathScore === 10) {
        reasons.push("Repository provides an available contribution path");
    } else {
        reasons.push("Repository contribution path may be unavailable");
    }

    return {
        contributionAccessibilityScore,
        breakdown,
        signals: {
            labels,
            hasContributionGuidelines:
                Boolean(repositorySignals.hasContributionGuidelines),
            hasReadme: Boolean(repositorySignals.hasReadme),
            hasDocumentation: Boolean(repositorySignals.hasDocumentation),
            assigned,
            clarityScore,
            repositoryAvailable:
                Boolean(repositorySignals.repositoryAvailable),
            archived: Boolean(repositorySignals.archived),
            disabled: Boolean(repositorySignals.disabled)
        },
        reasons
    };
}

function extractRepositoryDetails(repositoryUrl) {
    if (typeof repositoryUrl !== "string") {
        throw new Error("A valid repository URL is required");
    }

    const url = new URL(repositoryUrl);

    if (url.hostname !== "github.com") {
        throw new Error("Repository must be hosted on GitHub");
    }

    const parts = url.pathname.split("/").filter(Boolean);

    if (parts.length < 2) {
        throw new Error("Invalid GitHub repository URL");
    }

    return {
        owner: parts[0],
        repo: parts[1].replace(/\.git$/, "")
    };
}

async function analyzeIssueContributionAccessibility(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid issue is required");
    }

    if (!Number.isInteger(Number(issue.number))) {
        throw new Error("A valid issue number is required");
    }

    const { owner, repo } = extractRepositoryDetails(
        issue.repositoryUrl
    );

    const [
        repositoryResult,
        contentsResult,
        issueResult
    ] = await Promise.all([
        githubGet(`/repos/${owner}/${repo}`),
        githubGet(`/repos/${owner}/${repo}/contents`),
        githubGet(`/repos/${owner}/${repo}/issues/${issue.number}`)
    ]);

    const repository = repositoryResult.data;
    const contents = contentsResult.data;
    const githubIssue = issueResult.data;

    if (!Array.isArray(contents)) {
        throw new Error("Repository contents response is invalid");
    }

    const rootNames = contents.map((item) =>
        item.name.toLowerCase()
    );

    const hasReadme = rootNames.some((name) =>
        /^readme(\.|$)/i.test(name)
    );

    let hasContributionGuidelines = rootNames.some((name) =>
        /^contributing(\.|$)/i.test(name)
    );

    const hasDocumentation = rootNames.includes("docs");

    if (rootNames.includes(".github")) {
        try {
            const githubDirectory = await githubGet(
                `/repos/${owner}/${repo}/contents/.github`
            );

            const githubNames = Array.isArray(githubDirectory.data)
                ? githubDirectory.data.map((item) =>
                    item.name.toLowerCase()
                )
                : [];

            if (
                githubNames.some((name) =>
                    /^contributing(\.|$)/i.test(name)
                )
            ) {
                hasContributionGuidelines = true;
            }
        } catch (error) {
            if (
                error.isRateLimit ||
                error.code === "GITHUB_TIMEOUT" ||
                error.code === "GITHUB_UNAVAILABLE"
            ) {
                throw error;
            }
        }
    }

    const issueForScoring = {
        ...issue,
        title: githubIssue.title,
        description: githubIssue.body || "",
        labels: githubIssue.labels,
        assignee: githubIssue.assignee,
        assignees: githubIssue.assignees,
        state: githubIssue.state
    };

    return calculateContributionAccessibility(
        issueForScoring,
        {
            hasReadme,
            hasContributionGuidelines,
            hasDocumentation,
            repositoryAvailable: true,
            archived: repository.archived,
            disabled: repository.disabled
        }
    );
}

export {
    calculateContributionAccessibility,
    analyzeIssueContributionAccessibility,
    extractRepositoryDetails
};