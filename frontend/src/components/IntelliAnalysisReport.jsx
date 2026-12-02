import { useState } from "react";
import "./IntelliAnalysisReport.css";

function formatLabel(value) {
    return String(value)
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[-_]/g, " ")
        .replace(/^./, (character) => character.toUpperCase());
}

function hasContent(value) {
    if (value === null || value === undefined) {
        return false;
    }

    if (typeof value === "string") {
        return value.trim().length > 0;
    }

    if (Array.isArray(value)) {
        return value.some(hasContent);
    }

    if (typeof value === "object") {
        return Object.values(value).some(hasContent);
    }

    return true;
}

function EmptyState({ children }) {
    return (
        <p className="iar-empty">
            {children || "Information unavailable."}
        </p>
    );
}


const INTERNAL_FIELDS = new Set([
    "id",
    "order",
    "analysisMethod",
    "reportVersion",
    "userId",
    "assessmentStatus",
    "preparationStatus",
    "knowledgeStatus",
    "descriptionWordCount",
    "descriptionAvailable",
    "profile",
    "developerComparison",
    "summary",
    "availability",
    "limitations",
    "technicalChallenges"
]);

function isDisplayField(key, value) {
    if (INTERNAL_FIELDS.has(key)) {
        return false;
    }

    if (typeof value === "number" && value === 0) {
        return false;
    }

    if (
        typeof value === "string" &&
        ["not-established", "insufficient-evidence"].includes(value)
    ) {
        return false;
    }

    return hasContent(value);
}

function CompactOverview({
    report,
    skills,
    difficulty,
    insufficientEvidence
}) {
    const profile = skills?.profile ?? {};
    const listedSkills = Array.isArray(profile.listedSkills)
        ? profile.listedSkills
        : [];

    const recommendation = report.recommendation ?? {};

    const difficultyLevel =
        difficulty?.level ??
        difficulty?.estimatedDifficulty ??
        difficulty?.difficulty;

    const experience =
        profile.experienceLevel ??
        difficulty?.developerComparison?.experienceLevel;

    const explanation =
        recommendation.explanation ??
        recommendation.reason ??
        recommendation.reasons?.[0];

    return (
        <div className="iar-overview">
            <div className="iar-overview-recommendation">
                <span className="iar-small-label">
                    Suitability
                </span>

                <h3>
                    {insufficientEvidence &&
                    !recommendation.availability?.blockers?.length
                        ? "Further assessment needed"
                        : recommendation.label ??
                          "Recommendation unavailable"}
                </h3>

                {insufficientEvidence &&
                !recommendation.availability?.blockers?.length ? (
                    <p>
                        More technical evidence is needed before
                        determining whether this issue suits your
                        current skills.
                    </p>
                ) : typeof explanation === "string" ? (
                    <p>{explanation}</p>
                ) : null}
            </div>

            <div className="iar-overview-metrics">
                <div className="iar-overview-metric">
                    <span>Estimated difficulty</span>
                    <strong>
                        {typeof difficultyLevel === "string"
                            ? formatLabel(difficultyLevel)
                            : "Undetermined"}
                    </strong>
                </div>

                <div className="iar-overview-metric">
                    <span>Your experience</span>
                    <strong>
                        {experience
                            ? formatLabel(experience)
                            : "Not available"}
                    </strong>
                </div>

                <div className="iar-overview-metric">
                    <span>Evidence confidence</span>
                    <strong>
                        {formatLabel(
                            difficulty?.evidenceAssessment?.confidence ??
                            "Not established"
                        )}
                    </strong>
                </div>
            </div>

            {listedSkills.length > 0 && (
                <div className="iar-profile-skills">
                    <h4>Your current skills</h4>

                    <div className="iar-skill-chips">
                        {listedSkills.map((skill, index) => (
                            <span key={index}>
                                {typeof skill === "string"
                                    ? skill
                                    : skill?.name ?? skill?.skill}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

const REPORT_TABS = [
    "Overview",
    "Skills",
    "Files",
    "Challenges",
    "Action Plan"
];

function ReportValue({ value, ordered = false }) {
    if (!hasContent(value)) {
        return <EmptyState />;
    }

    if (typeof value === "boolean") {
        return <span>{value ? "Yes" : "No"}</span>;
    }

    if (typeof value === "string" ||
        typeof value === "number") {
        return (
            <span className="iar-value">
                {typeof value === "string" && /^[a-z]+(?:-[a-z]+)+$/.test(value) ? formatLabel(value) : value}
            </span>
        );
    }

    if (Array.isArray(value)) {
        const List = ordered ? "ol" : "ul";

        return (
            <List className="iar-value-list">
                {value.filter(hasContent).map((item, index) => (
                    <li key={index}>
                        <ReportValue value={item} />
                    </li>
                ))}
            </List>
        );
    }

    if (typeof value === "object") {
        return (
            <dl className="iar-fields">
                {Object.entries(value)
                    .filter(([key, item]) => isDisplayField(key, item))
                    .map(([key, item]) => (
                        <div
                            className="iar-field"
                            key={key}
                        >
                            <dt>{formatLabel(key)}</dt>

                            <dd>
                                <ReportValue
                                    value={item}
                                    ordered={
                                        key === "steps" ||
                                        key === "actions"
                                    }
                                />
                            </dd>
                        </div>
                    ))}
            </dl>
        );
    }

    return <EmptyState />;
}

function ReportSection({
    title,
    description,
    children,
    wide = false
}) {
    return (
        <section
            className={
                `iar-section${wide ? " iar-wide" : ""}`
            }
        >
            <h3>{title}</h3>

            {description && (
                <p className="iar-section-description">
                    {description}
                </p>
            )}

            {children}
        </section>
    );
}

function getRecommendationTone(status) {
    switch (status) {
        case "recommended":
            return "positive";

        case "recommended-with-preparation":
            return "warning";

        case "challenging-for-current-profile":
        case "not-recommended-currently":
            return "negative";

        default:
            return "neutral";
    }
}

function Recommendation({ recommendation }) {
    if (!hasContent(recommendation)) {
        return <EmptyState />;
    }

    const {
        status,
        label,
        ...details
    } = recommendation;

    return (
        <div
            className={
                `iar-recommendation iar-${getRecommendationTone(status)}`
            }
        >
            <h4>
                {label ||
                    (status
                        ? formatLabel(status)
                        : "Recommendation unavailable")}
            </h4>

            {hasContent(details) && (
                <ReportValue value={details} />
            )}
        </div>
    );
}

function SkillAssessment({ assessment }) {
    if (
        assessment?.assessmentStatus === "insufficient-evidence" ||
        assessment?.summary?.totalRequiredSkills === 0
    ) {
        return (
            <>
                <EmptyState>
                    No reliable technical skill requirements
                    could be identified for this issue.
                </EmptyState>

                <p className="iar-notice">
                    A skill that is not listed in your profile
                    is not necessarily a skill you do not know.
                </p>
            </>
        );
    }

    if (!hasContent(assessment)) {
        return (
            <EmptyState>
                Required skills could not be established
                from the available evidence.
            </EmptyState>
        );
    }

    const {
        summary,
        ...details
    } = assessment;

    const metrics =
        summary &&
        typeof summary === "object" &&
        !Array.isArray(summary)
            ? Object.entries(summary).filter(
                ([, value]) =>
                    typeof value === "number" &&
                    Number.isFinite(value) && value > 0
            )
            : [];

    return (
        <>
            {metrics.length > 0 && (
                <div className="iar-metrics">
                    {metrics.map(([key, value]) => (
                        <div
                            className="iar-metric"
                            key={key}
                        >
                            <strong>
                                {typeof value === "string" && /^[a-z]+(?:-[a-z]+)+$/.test(value) ? formatLabel(value) : value}
                                {/percentage|percent/i.test(key)
                                    ? "%"
                                    : ""}
                            </strong>

                            <span>
                                {formatLabel(key)}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            <p className="iar-notice">
                A skill that is not listed in your profile
                is not necessarily a skill you do not know.
            </p>

            <ReportValue value={details} />
        </>
    );
}

function DifficultyAssessment({ difficulty }) {
    if (!hasContent(difficulty)) {
        return (
            <EmptyState>
                Insufficient evidence to estimate difficulty.
            </EmptyState>
        );
    }

    return (
        <>
            <p className="iar-notice">
                Difficulty is an estimate, not a measured
                implementation time or guarantee of ability.
            </p>

            <ReportValue value={difficulty} />
        </>
    );
}

function RelevantFiles({ files }) {
    if (!hasContent(files)) {
        return (
            <EmptyState>
                No repository file information is available.
            </EmptyState>
        );
    }

    const asArray = (value) =>
        Array.isArray(value) ? value : [];

    const verified = asArray(
        files.verifiedFiles ??
        files.verifiedReferences ??
        files.verified
    );

    const inferred = asArray(
        files.inferredFiles ??
        files.inferredSuggestions ??
        files.inferredCandidates ??
        files.inferred ??
        files.suggestedFiles
    );

    const explicit = asArray(
        files.explicitlyReferencedFiles ??
        files.explicitReferences ??
        files.explicitFiles
    );

    const getPath = (item) =>
        typeof item === "string"
            ? item
            : item?.path ?? item?.filePath ?? item?.file;

    const verifiedPaths = new Set(
        verified.map(getPath).filter(Boolean)
    );

    const unverified = explicit.filter(
        item => !verifiedPaths.has(getPath(item))
    );

    function renderFiles(items, emptyMessage) {
        const validItems = items.filter(getPath);

        if (validItems.length === 0) {
            return <EmptyState>{emptyMessage}</EmptyState>;
        }

        return (
            <ul className="iar-simple-files">
                {validItems.map((item, index) => (
                    <li key={`${getPath(item)}-${index}`}>
                        <code>{getPath(item)}</code>

                        {typeof item?.reason === "string" && (
                            <p>{item.reason}</p>
                        )}
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <>
            <div className="iar-file-grid">
                <div className="iar-file-group">
                    <h4 className="iar-verified-heading">
                        Verified file references
                    </h4>

                    {renderFiles(
                        verified,
                        "No verified file references found."
                    )}
                </div>

                <div className="iar-file-group">
                    <h4 className="iar-inferred-heading">
                        Inferred file suggestions
                    </h4>

                    <p className="iar-muted">
                        Possible files to inspect, not confirmed
                        modification targets.
                    </p>

                    {renderFiles(
                        inferred,
                        "No reliable file suggestions found."
                    )}
                </div>
            </div>

            {unverified.length > 0 && (
                <div className="iar-file-group">
                    <h4>Unverified issue references</h4>

                    {renderFiles(
                        unverified,
                        "No unverified references found."
                    )}
                </div>
            )}
        </>
    );
}

function TechnicalChallenges({ challenges }) {
    if (!hasContent(challenges)) {
        return (
            <EmptyState>
                No technical challenges could be established
                from the available evidence.
            </EmptyState>
        );
    }

    if (Array.isArray(challenges)) {
        return <ReportValue value={challenges} />;
    }

    return (
        <div className="iar-challenge-grid">
            {Object.entries(challenges).filter(([, group]) => group?.status !== "not-established" && group?.count !== 0).map(
                ([category, group]) => (
                    <div
                        className="iar-challenge"
                        key={category}
                    >
                        <h4>{formatLabel(category)}</h4>

                        {hasContent(group?.items) ? (
                            <ReportValue value={group.items} />
                        ) : (
                            <ReportValue value={group} />
                        )}
                    </div>
                )
            )}
        </div>
    );
}

function ContributionApproach({ approach }) {
    if (!hasContent(approach)) {
        return (
            <EmptyState>
                A contribution approach is unavailable.
            </EmptyState>
        );
    }

    if (Array.isArray(approach)) {
        return (
            <ReportValue value={approach} ordered />
        );
    }

    const {
        steps,
        ...details
    } = approach;

    return (
        <>
            {hasContent(steps) && (
                <ol className="iar-steps">
                    {steps.map((step, index) => (
                        <li key={index}>
                            <div className="iar-step-number">
                                {index + 1}
                            </div>

                            <div className="iar-step-content">
                                <ReportValue value={step} />
                            </div>
                        </li>
                    ))}
                </ol>
            )}

            {hasContent(details) && (
                <ReportValue value={details} />
            )}

            {!hasContent(steps) &&
                !hasContent(details) && (
                    <EmptyState />
                )}
        </>
    );
}

export default function IntelliAnalysisReport({
    report
}) {
    const [activeTab, setActiveTab] = useState("Overview");
    if (
        !report ||
        typeof report !== "object" ||
        Array.isArray(report)
    ) {
        return null;
    }

    const skills =
        report.skillAnalysis ??
        report.skillAssessment ??
        report.personalizedSkillAssessment ??
        report.personalizedSkills ??
        report.skills;

    const difficulty =
        report.difficultyAnalysis ??
        report.difficultyAssessment ??
        report.difficulty;

    const files =
        report.relevantFiles ??
        report.fileAnalysis ??
        report.relevantFilesAnalysis ??
        report.files;

    const learning =
        report.learningGaps ??
        report.learningGapAnalysis ??
        report.learningAnalysis ??
        report.learningRoadmap ??
        report.preparation;

    const challenges =
        report.technicalChallenges ??
        difficulty?.technicalChallenges ??
        report.challenges;

    const insufficientEvidence =
        report.assessmentStatus === "insufficient-evidence" ||
        report.recommendation?.status === "insufficient-evidence" ||
        skills?.assessmentStatus === "insufficient-evidence" ||
        difficulty?.evidenceAssessment?.status === "insufficient";

    return (
        <article
            className="iar-report"
            aria-label="Intelli Analysis Report"
        >
            <header className="iar-header">
                <div>
                    <span className="iar-eyebrow">
                        CONTRIBUTION INTELLIGENCE
                    </span>

                    <h2>Intelli Analysis Report</h2>

                    <p>
                        Personalized technical guidance
                        for your selected GitHub issue.
                    </p>
                </div>

                <span className="iar-method">
                    Rule-based analysis
                </span>
            </header>

            {insufficientEvidence && (
                <div className="iar-evidence-warning">
                    <strong>Insufficient evidence</strong>

                    <p>
                        Available information is not sufficient
                        for a reliable personalized assessment.
                        Review the issue and clarify its
                        requirements before contributing.
                    </p>
                </div>
            )}

                        <nav
                className="iar-tabs"
                aria-label="Analysis sections"
            >
                {REPORT_TABS.map((tab) => (
                    <button
                        type="button"
                        key={tab}
                        className={
                            `iar-tab${activeTab === tab
                                ? " iar-tab-active"
                                : ""}`
                        }
                        aria-pressed={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab}
                    </button>
                ))}
            </nav>

            <div className="iar-tab-content">

                <div hidden={activeTab !== "Overview"}>
                    <CompactOverview
                        report={report}
                        skills={skills}
                        difficulty={difficulty}
                        insufficientEvidence={insufficientEvidence}
                    />

                    <details
                        className="iar-details"
                        hidden={insufficientEvidence}
                    >
                        <summary>
                            View recommendation evidence
                        </summary>

                        <ReportSection
                            title="Final personalized recommendation"
                        >
                            <Recommendation
                                recommendation={report.recommendation}
                            />
                        </ReportSection>
                    </details>

                    <details className="iar-details">
                        <summary>
                            View difficulty evidence
                        </summary>

                        <ReportSection title="Estimated difficulty">
                            <DifficultyAssessment
                                difficulty={difficulty}
                            />
                        </ReportSection>
                    </details>
                </div>

                <div hidden={activeTab !== "Skills"}>
                    <ReportSection
                        title="Personalized skill assessment"
                        description="Technical requirements compared with your saved developer profile."
                    >
                        <SkillAssessment assessment={skills} />
                    </ReportSection>
                </div>

                <div hidden={activeTab !== "Files"}>
                    <ReportSection
                        title="Relevant repository files"
                        description="Verified references and inferred suggestions are distinguished."
                    >
                        <RelevantFiles files={files} />
                    </ReportSection>
                </div>

                <div hidden={activeTab !== "Challenges"}>
                    <ReportSection
                        title="Likely technical challenges"
                        description="Potential implementation and testing challenges."
                    >
                        {insufficientEvidence && (
                            <EmptyState>
                                Specific technical challenges may
                                require further repository inspection.
                            </EmptyState>
                        )}

                        <TechnicalChallenges
                            challenges={challenges}
                        />
                    </ReportSection>
                </div>

                <div hidden={activeTab !== "Action Plan"}>
                    <div className="iar-action-grid">
                        <ReportSection
                            title="Suggested contribution approach"
                            description="Practical steps for contributing."
                        >
                            <ContributionApproach
                                approach={report.suggestedApproach}
                            />
                        </ReportSection>

                        <ReportSection
                            title="Learning gaps and preparation"
                            description="Knowledge to review before contributing."
                        >
                            <ReportValue value={learning} />
                        </ReportSection>
                    </div>
                </div>
            </div>

            <footer className="iar-footer">
                <p>
                    Rule-based guidance, not a generative AI assessment.
                    This report is independent of the Contribution Fit Score.
                </p>
                <p>
                    Based on GitHub evidence and your saved developer
                    profile. Suggestions are not guaranteed requirements.
                </p>
            </footer>
        </article>
    );
}