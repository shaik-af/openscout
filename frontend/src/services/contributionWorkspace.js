export function asArray(value) {
    return Array.isArray(value) ? value : [];
}

export function safeText(value) {
    return typeof value === "string"
        ? value.trim()
        : "";
}

// =============================================
// SAFE GITHUB LINKS
// =============================================

export function safeGitHubUrl(value) {
    if (typeof value !== "string") {
        return null;
    }

    try {
        const url = new URL(value);

        if (
            url.protocol !== "https:" ||
            url.hostname !== "github.com" ||
            url.username ||
            url.password ||
            url.port
        ) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}

// =============================================
// LOCAL PROGRESS STORAGE
// =============================================

export function createProgressKey({
    userId,
    repository,
    issueNumber
}) {
    if (
        !userId ||
        !repository ||
        !Number.isInteger(Number(issueNumber)) ||
        Number(issueNumber) <= 0
    ) {
        return null;
    }

    return [
        "openscout",
        "workspace-progress",
        "v1",
        encodeURIComponent(userId),
        encodeURIComponent(
            repository.toLowerCase()
        ),
        Number(issueNumber)
    ].join(":");
}

export function readProgress(key) {
    if (!key) {
        return [];
    }

    try {
        const raw = localStorage.getItem(key);

        if (!raw) {
            return [];
        }

        const parsed = JSON.parse(raw);

        return asArray(parsed).filter(
            item => typeof item === "string"
        );
    } catch {
        return [];
    }
}

export function saveProgress(key, completed) {
    if (!key) {
        return false;
    }

    try {
        localStorage.setItem(
            key,
            JSON.stringify(
                [...new Set(asArray(completed))]
            )
        );

        return true;
    } catch {
        return false;
    }
}

// =============================================
// CLIPBOARD
// =============================================

export async function copyWorkspaceText(value) {
    const text = safeText(value);

    if (!text) {
        throw new Error("Nothing to copy.");
    }

    if (!navigator.clipboard?.writeText) {
        throw new Error(
            "Clipboard access is unavailable in this browser."
        );
    }

    await navigator.clipboard.writeText(text);
}

// =============================================
// EFFORT DISPLAY
// =============================================

export function formatEffort(effort = {}) {
    if (
        effort.status !== "estimated" ||
        !Number.isFinite(effort.minHours) ||
        !Number.isFinite(effort.maxHours)
    ) {
        return "Not yet established";
    }

    return `${effort.minHours}–${effort.maxHours}${
        effort.openEnded ? "+" : ""
    } hours`;
}

export function availabilityLabel(status) {
    const labels = {
        fits:
            "Fits your weekly availability",

        "may-exceed":
            "May require additional time",

        "multi-week":
            "Likely a multi-week contribution",

        "no-availability":
            "No weekly time currently available",

        unknown:
            "Weekly availability not established"
    };

    return labels[status] ?? labels.unknown;
}

// =============================================
// MARKDOWN CONTRIBUTION PLAN
// =============================================

export function buildContributionPlan(
    report,
    completed = []
) {
    const workspace = report?.workspace ?? {};

    const preparation = workspace.preparation ?? {};

    const effort = workspace.effort ?? {};

    const navigation = workspace.navigation ?? {};

    const investigation =
        workspace.investigation ?? {};

    const blockers = asArray(
        report?.recommendation?.availability?.blockers
    );

    const insufficient =
        report?.assessmentStatus ===
            "insufficient-evidence" ||

        report?.recommendation?.status ===
            "insufficient-evidence" ||

        report?.skillAnalysis?.assessmentStatus ===
            "insufficient-evidence" ||

        report?.difficultyAnalysis?.evidenceAssessment?.status ===
            "insufficient";

    const readiness =
        insufficient && blockers.length === 0
            ? "Further assessment needed"
            : report?.recommendation?.label ??
                "Assessment unavailable";

    const issueUrl = safeGitHubUrl(
        report?.issue?.url
    );

    const repositoryUrl = safeGitHubUrl(
        navigation.repositoryUrl
    );

    const lines = [
        "# Contribution Plan",
        "",
        `Issue: ${safeText(report?.issue?.title) || "Selected GitHub issue"}`,
        `Repository: ${safeText(report?.repository?.fullName) || "Not established"}`,
        ""
    ];

    if (issueUrl) {
        lines.push(`Issue link: ${issueUrl}`, "");
    }

    lines.push(
        "## Contribution readiness",
        "",
        readiness,
        "",
        "## Estimated effort",
        "",
        formatEffort(effort)
    );

    if (Number.isFinite(effort.weeklyHours)) {
        lines.push(
            `Weekly availability: ${effort.weeklyHours} hours`
        );
    }

    if (effort.status === "estimated") {
        lines.push(
            availabilityLabel(
                effort.availabilityStatus
            )
        );
    }

    lines.push(
        "",
        "## Preparation",
        ""
    );

    const preparationGroups = [
        ["Relevant skills", preparation.matched],
        ["Review before starting", preparation.partial],
        ["Self-reported gaps", preparation.confirmedGaps],
        ["Skills to self-assess", preparation.unlisted],
        ["Potential challenges", preparation.challenges]
    ];

    for (const [label, items] of preparationGroups) {
        if (asArray(items).length) {
            lines.push(
                `- ${label}: ${items.join(", ")}`
            );
        }
    }

    lines.push(
        "",
        "## Where to start",
        ""
    );

    const targets = asArray(navigation.targets);

    if (targets.length) {
        for (const target of targets) {
            const url = safeGitHubUrl(target.url);

            lines.push(
                `- ${target.path} — ${
                    target.relevance === "explicit"
                        ? "Explicit reference"
                        : "Inferred inspection target"
                }`
            );

            if (url) {
                lines.push(`  ${url}`);
            }
        }
    } else {
        lines.push(
            repositoryUrl
                ? `- Explore repository: ${repositoryUrl}`
                : "- Locate the affected code in the repository."
        );
    }

    lines.push(
        "",
        "## Contribution roadmap",
        ""
    );

    for (const step of asArray(workspace.roadmap)) {
        lines.push(
            `- [${completed.includes(step.id) ? "x" : " "}] ${step.title}`
        );

        if (step.description) {
            lines.push(`  ${step.description}`);
        }
    }

    if (asArray(investigation.prompts).length) {
        lines.push(
            "",
            "## Investigation questions",
            ""
        );

        for (const item of investigation.prompts) {
            lines.push(`- ${item.question}`);
        }
    }

    lines.push(
        "",
        "---",
        "",
        "Generated by OpenScout Intelli Analysis.",
        "",
        "Rule-based guidance. Effort estimates are approximate and file relevance must be confirmed before editing."
    );

    return lines.join("\n");
}