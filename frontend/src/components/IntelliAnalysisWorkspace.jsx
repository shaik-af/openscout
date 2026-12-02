import {
    useState
} from "react";

import {
    getClientId
} from "../clientId.js";

import {
    asArray,
    safeGitHubUrl,
    createProgressKey,
    readProgress,
    saveProgress,
    copyWorkspaceText,
    formatEffort,
    availabilityLabel,
    buildContributionPlan
} from "../services/contributionWorkspace.js";

import "./IntelliAnalysisWorkspace.css";

// =============================================
// ICONS
// =============================================

const ICON_PATHS = {
    copy: (
        <>
            <rect
                x="8"
                y="8"
                width="12"
                height="12"
                rx="2"
            />
            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </>
    ),

    external: (
        <>
            <path d="M13 5h6v6" />
            <path d="M19 5l-9 9" />
            <path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
        </>
    ),

    clock: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </>
    ),

    check: (
        <path d="m5 12 4 4L19 6" />
    ),

    warning: (
        <>
            <path d="M12 3 2 20h20L12 3Z" />
            <path d="M12 9v4m0 3h.01" />
        </>
    ),

    book: (
        <>
            <path d="M12 6v14" />
            <path d="M3 4h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v14h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3Z" />
        </>
    ),

    file: (
        <>
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
            <path d="M14 3v6h6" />
            <path d="m9 13-2 2 2 2m6-4 2 2-2 2" />
        </>
    ),

    folder: (
        <path d="M3 6h7l2 2h9v11H3Z" />
    ),

    chevron: (
        <path d="m9 18 6-6-6-6" />
    )
};

function Icon({ name, size = 18 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {ICON_PATHS[name]}
        </svg>
    );
}

// =============================================
// COPY BUTTON
// =============================================

function CopyButton({
    value,
    label,
    iconOnly = false
}) {
    const [status, setStatus] =
        useState("idle");

    async function handleCopy() {
        try {
            await copyWorkspaceText(value);

            setStatus("copied");
        } catch {
            setStatus("failed");
        }
    }

    return (
        <div className="iaw-copy-control">
            <button
                type="button"
                className={
                    iconOnly
                        ? "iaw-button iaw-icon-button"
                        : "iaw-button"
                }
                aria-label={label}
                title={label}
                onClick={handleCopy}
            >
                <Icon
                    name={
                        status === "copied"
                            ? "check"
                            : "copy"
                    }
                />

                {!iconOnly && (
                    status === "copied"
                        ? "Copied"
                        : label
                )}
            </button>

            <span
                className={
                    status === "failed"
                        ? "iaw-copy-error"
                        : "iaw-sr-only"
                }
                role="status"
            >
                {status === "copied"
                    ? `${label}: copied successfully.`
                    : status === "failed"
                        ? "Copy failed. Select and copy the text manually."
                        : ""}
            </span>
        </div>
    );
}

// =============================================
// GITHUB LINK
// =============================================

function GitHubLink({
    url,
    children
}) {
    const safeUrl = safeGitHubUrl(url);

    if (!safeUrl) {
        return null;
    }

    return (
        <a
            className="iaw-button"
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
        >
            {children}
            <Icon name="external" size={15} />
        </a>
    );
}

// =============================================
// EFFORT ESTIMATE
// =============================================

function EffortEstimate({ effort = {} }) {
    const estimated =
        effort.status === "estimated";

    const weeklyHours = effort.weeklyHours;

    const hasAvailability =
        Number.isFinite(weeklyHours);

    const minWidth = Math.max(
        0,
        Math.min(
            100,
            effort.minWeeklyPercentage ?? 0
        )
    );

    const maxWidth = Math.max(
        minWidth,
        Math.min(
            100,
            effort.maxWeeklyPercentage ?? 0
        )
    );

    return (
        <section
            className="iaw-panel iaw-effort"
            aria-label="Estimated time and effort"
        >
            <div className="iaw-section-heading">
                <span className="iaw-heading-icon">
                    <Icon name="clock" />
                </span>

                <h3>Estimated time & effort</h3>
            </div>

            <div className="iaw-effort-main">
                <strong>
                    {formatEffort(effort)}
                </strong>

                {hasAvailability && (
                    <span>
                        {weeklyHours} hrs/week available
                    </span>
                )}
            </div>

            {estimated ? (
                <>
                    {weeklyHours > 0 && (
                        <>
                            <div
                                className="iaw-progress-track"
                                role="img"
                                aria-label={
                                    `Estimated weekly commitment: ${effort.minWeeklyPercentage} to ${effort.maxWeeklyPercentage} percent`
                                }
                            >
                                <span
                                    className="iaw-effort-min"
                                    style={{
                                        width: `${minWidth}%`
                                    }}
                                />

                                <span
                                    className="iaw-effort-max"
                                    style={{
                                        width: `${maxWidth - minWidth}%`
                                    }}
                                />
                            </div>

                            <p className="iaw-muted iaw-small">
                                {effort.minWeeklyPercentage}
                                –
                                {effort.maxWeeklyPercentage}
                                {effort.openEnded ? "+" : ""}
                                % of weekly availability
                            </p>
                        </>
                    )}

                    <p
                        className={
                            effort.availabilityStatus === "fits"
                                ? "iaw-positive"
                                : "iaw-warning-text"
                        }
                    >
                        {availabilityLabel(
                            effort.availabilityStatus
                        )}
                    </p>

                    <p className="iaw-muted iaw-small">
                        Approximate planning range,
                        not a guaranteed completion time.
                    </p>
                </>
            ) : (
                <p className="iaw-muted">
                    {effort.reason ||
                        "More implementation evidence is required before estimating effort."}
                </p>
            )}
        </section>
    );
}

// =============================================
// PERSONALIZED PREPARATION
// =============================================

function PreparationRow({
    icon,
    tone,
    title,
    children
}) {
    return (
        <div className="iaw-preparation-row">
            <span
                className={`iaw-preparation-icon iaw-${tone}`}
            >
                <Icon name={icon} />
            </span>

            <div>
                <h4>{title}</h4>
                <p>{children}</p>
            </div>
        </div>
    );
}

function Preparation({
    preparation = {},
    insufficient
}) {
    const matched = asArray(
        preparation.matched
    );

    const partial = asArray(
        preparation.partial
    );

    const gaps = asArray(
        preparation.confirmedGaps
    );

    const unlisted = asArray(
        preparation.unlisted
    );

    const challenges = asArray(
        preparation.challenges
    );

    const review = [...new Set([
        ...partial,
        ...gaps
    ])];

    return (
        <section
            className="iaw-panel"
            aria-label="Your preparation"
        >
            <h3>Your preparation</h3>

            <PreparationRow
                icon="check"
                tone="positive"
                title="What you already know"
            >
                {matched.length
                    ? `Your listed ${matched.join(", ")} skills align with the detected requirements.`
                    : insufficient
                        ? "Relevant skills cannot yet be established from the available evidence."
                        : "No direct profile skill matches were established."}
            </PreparationRow>

            <PreparationRow
                icon="book"
                tone="warning-text"
                title="What to review first"
            >
                {review.length
                    ? `Review ${review.join(", ")} before starting implementation.`
                    : "Review the contribution guide and confirm the implementation requirements."}
            </PreparationRow>

            {unlisted.length > 0 && (
                <PreparationRow
                    icon="book"
                    tone="muted"
                    title="Skills to self-assess"
                >
                    {unlisted.join(", ")} are not
                    confirmed in your profile.
                    This does not mean you lack
                    these skills.
                </PreparationRow>
            )}

            <PreparationRow
                icon="warning"
                tone="warning-text"
                title="Where you might struggle"
            >
                {challenges.length
                    ? challenges.join(". ") + "."
                    : "Specific technical challenges have not been established. Confirm the affected code before making changes."}
            </PreparationRow>
        </section>
    );
}

// =============================================
// FILE NAVIGATION
// =============================================

function FileNavigation({
    navigation = {}
}) {
    const targets = asArray(
        navigation.targets
    );

    return (
        <section
            className="iaw-panel"
            aria-label="Where to start"
        >
            <h3>Where to start</h3>

            <p className="iaw-muted">
                Inspect these locations before deciding
                which files need modification.
            </p>

            {targets.length ? (
                <div className="iaw-file-list">
                    {targets.map(file => (
                        <div
                            className="iaw-file"
                            key={file.path}
                        >
                            <div className="iaw-file-label">
                                {file.relevance === "explicit"
                                    ? "Explicit issue reference"
                                    : "Inferred inspection target"}
                            </div>

                            <div className="iaw-file-heading">
                                <Icon name="file" />

                                <code>{file.path}</code>

                                <CopyButton
                                    value={file.path}
                                    label={`Copy file path: ${file.path}`}
                                    iconOnly
                                />
                            </div>

                            <p>{file.reason}</p>

                            <GitHubLink url={file.url}>
                                View on GitHub
                            </GitHubLink>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="iaw-file">
                    <div className="iaw-file-heading">
                        <Icon name="folder" />

                        <strong>Repository root</strong>
                    </div>

                    <p>
                        No reliable file targets have
                        been established. Start with
                        the README, contribution guide
                        and source directory.
                    </p>

                    <GitHubLink
                        url={navigation.repositoryUrl}
                    >
                        Explore repository
                    </GitHubLink>
                </div>
            )}

            <p className="iaw-muted iaw-small">
                Verified paths exist in the retrieved
                repository tree. Their relevance and
                required changes must still be confirmed.
            </p>
        </section>
    );
}

// =============================================
// INVESTIGATION PROMPTS
// =============================================

function Investigation({
    investigation = {}
}) {
    const prompts = asArray(
        investigation.prompts
    );

    if (!prompts.length) {
        return null;
    }

    return (
        <section
            className="iaw-panel iaw-investigation"
            aria-label="Further investigation needed"
        >
            <div className="iaw-section-heading">
                <span className="iaw-warning-text">
                    <Icon name="warning" />
                </span>

                <h3>Further investigation needed</h3>
            </div>

            <p>
                Clarify the following information
                before committing to implementation.
            </p>

            <ul className="iaw-investigation-list">
                {prompts.map(prompt => (
                    <li key={prompt.id}>
                        {prompt.label}
                    </li>
                ))}
            </ul>

            {investigation.question && (
                <>
                    <h4>Ask the maintainer</h4>

                    <div className="iaw-question">
                        {investigation.question}
                    </div>

                    <CopyButton
                        value={investigation.question}
                        label="Copy clarifying question"
                    />
                </>
            )}

            <p className="iaw-muted iaw-small">
                {investigation.disclaimer}
            </p>
        </section>
    );
}

// =============================================
// ROADMAP
// =============================================

function Roadmap({
    steps,
    completed,
    onToggle,
    onReset,
    storageAvailable
}) {
    const count = steps.filter(
        step => completed.includes(step.id)
    ).length;

    const percentage = steps.length
        ? Math.round(count / steps.length * 100)
        : 0;

    return (
        <section
            className="iaw-panel"
            aria-label="Contribution roadmap"
        >
            <div className="iaw-section-heading">
                <h3>Your contribution roadmap</h3>

                <span className="iaw-roadmap-count">
                    {count}/{steps.length} completed
                </span>
            </div>

            <div
                className="iaw-progress-track"
                role="progressbar"
                aria-label="Contribution progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
            >
                <span
                    className="iaw-progress-fill"
                    style={{
                        width: `${percentage}%`
                    }}
                />
            </div>

            <div className="iaw-roadmap">
                {steps.map((step, index) => {
                    const checked =
                        completed.includes(step.id);

                    return (
                        <label
                            key={step.id}
                            className={
                                `iaw-roadmap-step${
                                    checked
                                        ? " iaw-step-completed"
                                        : ""
                                }`
                            }
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                    onToggle(step.id)
                                }
                            />

                            <div>
                                <strong>
                                    {index + 1}. {step.title}
                                </strong>

                                <p>{step.description}</p>
                            </div>
                        </label>
                    );
                })}
            </div>

            {steps.length > 0 &&
                count === steps.length && (
                    <p className="iaw-positive">
                        All roadmap steps checked off.
                        Review your work before submission.
                    </p>
                )}

            <div className="iaw-roadmap-footer">
                <span className="iaw-muted iaw-small">
                    {storageAvailable
                        ? "Progress is saved on this device."
                        : "Local saving is unavailable. Progress is temporary."}
                </span>

                <button
                    type="button"
                    className="iaw-text-button"
                    onClick={onReset}
                >
                    Reset progress
                </button>
            </div>
        </section>
    );
}

// =============================================
// SUPPORTING EVIDENCE
// =============================================

function EvidenceList({
    items,
    fallback
}) {
    const values = asArray(items).filter(
        item =>
            typeof item === "string" &&
            item.trim()
    );

    return values.length ? (
        <ul className="iaw-evidence-list">
            {values.map((item, index) => (
                <li key={`${index}-${item}`}>
                    {item}
                </li>
            ))}
        </ul>
    ) : (
        <p className="iaw-muted">{fallback}</p>
    );
}

function EvidenceDrawer({
    report,
    workspace
}) {
    const skills = report.skillAnalysis ?? {};

    const difficulty =
        report.difficultyAnalysis ?? {};

    const effort = workspace.effort ?? {};

    const skillGroups = [
        ...asArray(skills.matchedSkills).map(
            item => ({
                ...item,
                category: "Matched"
            })
        ),

        ...asArray(skills.partiallyMatchedSkills).map(
            item => ({
                ...item,
                category: "Partially matched"
            })
        ),

        ...asArray(skills.missingSkills).map(
            item => ({
                ...item,
                category:
                    item.knowledgeStatus ===
                    "self-reported-not-known"
                        ? "Self-reported gap"
                        : "Requires self-assessment"
            })
        )
    ];

    return (
        <details className="iaw-evidence-drawer">
            <summary>
                <Icon name="chevron" />

                <span>
                    Detailed analysis and supporting evidence
                </span>
            </summary>

            <div className="iaw-evidence-content">
                <details className="iaw-evidence-group">
                    <summary>Skill Match Rules</summary>

                    <p className="iaw-muted">
                        Skills are compared against
                        the saved developer profile
                        using deterministic rules.
                    </p>

                    {skillGroups.length ? (
                        skillGroups.map((item, index) => (
                            <div
                                className="iaw-evidence-item"
                                key={`${item.skill}-${index}`}
                            >
                                <strong>
                                    {item.skill ?? item.name}
                                </strong>

                                <span className="iaw-muted">
                                    {item.category}
                                </span>

                                {typeof item.reason ===
                                    "string" && (
                                    <p>{item.reason}</p>
                                )}

                                {asArray(item.evidence)
                                    .slice(0, 3)
                                    .map((entry, i) => (
                                        <p
                                            className="iaw-muted iaw-small"
                                            key={i}
                                        >
                                            {entry.matchedText ??
                                                entry.excerpt ??
                                                entry.source}
                                        </p>
                                    ))}
                            </div>
                        ))
                    ) : (
                        <p className="iaw-muted">
                            No reliable skill matches
                            were established.
                        </p>
                    )}
                </details>

                <details className="iaw-evidence-group">
                    <summary>Difficulty Signals</summary>

                    <EvidenceList
                        items={difficulty.reasons}
                        fallback="No specific difficulty signals were established."
                    />

                    {difficulty.evidenceAssessment?.reason && (
                        <p>
                            {difficulty.evidenceAssessment.reason}
                        </p>
                    )}

                    <h4>Effort estimation factors</h4>

                    <EvidenceList
                        items={effort.factors}
                        fallback="No effort range has been established."
                    />
                </details>

                <details className="iaw-evidence-group">
                    <summary>Recommendation Evidence</summary>

                    {typeof report.recommendation?.explanation ===
                        "string" && (
                        <p>
                            {report.recommendation.explanation}
                        </p>
                    )}

                    <EvidenceList
                        items={report.recommendation?.reasons}
                        fallback="No additional recommendation reasons are available."
                    />
                </details>

                <details className="iaw-evidence-group">
                    <summary>Engine Limitations</summary>

                    <EvidenceList
                        items={[
                            ...new Set([
                                ...asArray(report.limitations),

                                ...asArray(
                                    report.relevantFiles?.limitations
                                ),

                                "Effort ranges are heuristic planning estimates.",

                                "Repository path existence does not establish required modifications.",

                                "Unlisted skills are not confirmed knowledge gaps."
                            ])
                        ]}
                        fallback="No additional limitations were supplied."
                    />
                </details>
            </div>
        </details>
    );
}

// =============================================
// WORKSPACE CONTENT
// =============================================

function WorkspaceContent({
    report,
    progressKey
}) {
    const workspace = report.workspace;

    const steps = asArray(
        workspace.roadmap
    );

    const [completed, setCompleted] = useState(
        () => readProgress(progressKey)
    );

    const [storageAvailable, setStorageAvailable] =
        useState(Boolean(progressKey));

    const blockers = asArray(
        report.recommendation?.availability?.blockers
    );

    const insufficient =
        report.assessmentStatus ===
            "insufficient-evidence" ||

        report.recommendation?.status ===
            "insufficient-evidence" ||

        report.skillAnalysis?.assessmentStatus ===
            "insufficient-evidence" ||

        report.difficultyAnalysis?.evidenceAssessment?.status ===
            "insufficient";

    const blocked = blockers.length > 0;

    const needsInvestigation =
        insufficient && !blocked;

    const recommendationLabel =
        needsInvestigation
            ? "Further assessment needed"
            : report.recommendation?.label ??
                "Assessment unavailable";

    const recommendationText =
        needsInvestigation
            ? "More technical information is needed before determining whether this issue suits your current skills."
            : report.recommendation?.explanation ??
                report.recommendation?.reason ??
                report.recommendation?.reasons?.[0] ??
                "Review the available evidence before starting.";

    const difficulty =
        report.difficultyAnalysis?.difficulty ??
        report.difficultyAnalysis?.level ??
        "Not established";

    const confidence =
        report.difficultyAnalysis?.evidenceAssessment?.confidence ??
        "Not established";

    const status = report.recommendation?.status;

    const positive =
        !insufficient &&
        !blocked &&
        (
            status === "recommended" ||
            status === "recommended-with-preparation"
        );

    const activeCompleted = completed.filter(
        id => steps.some(step => step.id === id)
    );

    function toggleStep(id) {
        const next = completed.includes(id)
            ? completed.filter(item => item !== id)
            : [...completed, id];

        setCompleted(next);

        setStorageAvailable(
            saveProgress(progressKey, next)
        );
    }

    function resetProgress() {
        const activeIds = new Set(
            steps.map(step => step.id)
        );

        const next = completed.filter(
            id => !activeIds.has(id)
        );

        setCompleted(next);

        setStorageAvailable(
            saveProgress(progressKey, next)
        );
    }

    const markdown = buildContributionPlan(
        report,
        activeCompleted
    );

    return (
        <article
            className="iaw-workspace"
            aria-label="Intelli Analysis Workspace"
        >
            <header className="iaw-header">
                <div>
                    <span className="iaw-eyebrow">
                        CONTRIBUTION INTELLIGENCE
                    </span>

                    <h2>Intelli Analysis</h2>

                    <p>
                        Your personalized contribution workspace
                    </p>
                </div>

                <CopyButton
                    value={markdown}
                    label="Copy Contribution Plan"
                />
            </header>

            <section
                className="iaw-readiness"
                aria-label="Contribution readiness"
            >
                <span className="iaw-eyebrow">
                    YOUR CONTRIBUTION READINESS
                </span>

                <h3
                    className={
                        positive
                            ? "iaw-positive"
                            : "iaw-warning-text"
                    }
                >
                    {recommendationLabel}
                </h3>

                <p>
                    {typeof recommendationText ===
                        "string"
                        ? recommendationText
                        : "Review the supporting evidence."}
                </p>

                <div className="iaw-metrics">
                    <div className="iaw-metric">
                        <span>Difficulty</span>

                        <strong>
                            {insufficient
                                ? "Uncertain"
                                : difficulty}
                        </strong>
                    </div>

                    <div className="iaw-metric">
                        <span>Your experience</span>

                        <strong>
                            {report.profile?.experienceLevel ??
                                "Not established"}
                        </strong>
                    </div>

                    <div className="iaw-metric">
                        <span>Evidence confidence</span>

                        <strong>{confidence}</strong>
                    </div>
                </div>
            </section>

            <EffortEstimate
                effort={workspace.effort}
            />

            {needsInvestigation && (
                <Investigation
                    investigation={
                        workspace.investigation
                    }
                />
            )}

            {blocked && (
                <section className="iaw-panel iaw-investigation">
                    <h3>Contribution blockers</h3>

                    <ul className="iaw-investigation-list">
                        {blockers.map((blocker, index) => (
                            <li key={index}>
                                {typeof blocker === "string"
                                    ? blocker
                                    : blocker.message ??
                                        blocker.reason ??
                                        "Resolve this contribution restriction before starting."}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <div className="iaw-main-grid">
                <Preparation
                    preparation={
                        workspace.preparation
                    }
                    insufficient={insufficient}
                />

                <FileNavigation
                    navigation={
                        workspace.navigation
                    }
                />
            </div>

            <Roadmap
                steps={steps}
                completed={activeCompleted}
                onToggle={toggleStep}
                onReset={resetProgress}
                storageAvailable={storageAvailable}
            />

            <EvidenceDrawer
                report={report}
                workspace={workspace}
            />

            <footer className="iaw-footer">
                Rule-based guidance using GitHub evidence
                and your saved developer profile.
                Independent of the Contribution Fit Score.
            </footer>
        </article>
    );
}

// =============================================
// PUBLIC COMPONENT
// =============================================

export default function IntelliAnalysisWorkspace({
    report
}) {
    if (
        !report ||
        typeof report !== "object" ||
        Array.isArray(report)
    ) {
        return null;
    }

    if (!report.workspace) {
        return (
            <section className="iaw-workspace">
                <h2>Intelli Analysis</h2>

                <p>
                    The contribution workspace is not
                    available in this analysis response.
                    Restart the updated backend and
                    run Intelli Analysis again.
                </p>
            </section>
        );
    }

    let userId = null;

    try {
        userId = getClientId();
    } catch {
        // Workspace remains usable without local storage.
    }

    const progressKey = createProgressKey({
        userId,

        repository:
            report.repository?.fullName,

        issueNumber:
            report.issue?.number
    });

    return (
        <WorkspaceContent
            key={
                progressKey ??
                `${report.repository?.fullName}:${report.issue?.number}`
            }
            report={report}
            progressKey={progressKey}
        />
    );
}