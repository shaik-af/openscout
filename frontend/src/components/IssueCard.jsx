import { Link } from "react-router-dom";
import TrackIssueButton from "./TrackIssueButton.jsx";

function formatDate(value) {
    if (!value) return "Unknown";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "Unknown"
        : date.toLocaleDateString();
}

function cleanDescription(value) {
    if (typeof value !== "string" || !value.trim()) {
        return "No description available.";
    }

    return value
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/[#*`>_~]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

export default function IssueCard({ recommendation }) {
    const {
        issue = {},
        fitScore,
        difficulty,
        evidenceCoverage,
        confidence,
    } = recommendation ?? {};

    const repositoryName = issue.repositoryName || "";
    const [owner, repoName] = repositoryName.split("/");

    const canOpenDetails = Boolean(
        owner &&
        repoName &&
        Number.isInteger(Number(issue.number)) &&
        Number(issue.number) > 0
    );

    const detailPath = canOpenDetails
        ? `/issues/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/${issue.number}`
        : null;

    const labels = Array.isArray(issue.labels)
        ? issue.labels
        : [];

    const description = cleanDescription(
        issue.description
    );

    const score =
        typeof fitScore === "number" &&
        Number.isFinite(fitScore)
            ? Math.round(fitScore)
            : null;

    const confidenceText =
        typeof confidence === "string"
            ? confidence.charAt(0).toUpperCase() +
              confidence.slice(1)
            : "Unknown";

    return (
        <article className="issue-card">
            <div className="issue-card-top">
                <span
                    className="issue-repository"
                    title={repositoryName}
                >
                    {repositoryName || "Unknown repository"}
                </span>

                <span
                    className="issue-fit"
                    aria-label={
                        score !== null
                            ? `Contribution fit score: ${score} percent`
                            : "Contribution fit score unavailable"
                    }
                >
                    {score !== null
                        ? `${score}% Fit`
                        : "Fit unavailable"}
                </span>
            </div>

            <h3 className="issue-card-title">
                {detailPath ? (
                    <Link to={detailPath}>
                        {issue.title || "Untitled issue"}
                    </Link>
                ) : (
                    issue.title || "Untitled issue"
                )}
            </h3>

            <p className="issue-card-description">
                {description}
            </p>

            {labels.length > 0 && (
                <div
                    className="issue-card-labels"
                    aria-label="Issue labels"
                >
                    {labels.slice(0, 3).map((label, index) => {
                        const labelName =
                            typeof label === "string"
                                ? label
                                : label?.name || "Label";

                        return (
                            <span
                                className="issue-label"
                                key={`${labelName}-${index}`}
                            >
                                {labelName}
                            </span>
                        );
                    })}

                    {labels.length > 3 && (
                        <span className="issue-label">
                            +{labels.length - 3}
                        </span>
                    )}
                </div>
            )}

            <div className="issue-card-meta">
                <span>
                    Difficulty: {difficulty || "Unknown"}
                </span>

                <span>
                    Updated: {formatDate(issue.updatedAt)}
                </span>
            </div>

            <div className="issue-card-footer">
                <span className="issue-confidence">
                    {confidenceText} confidence

                    {typeof evidenceCoverage === "number" &&
                    Number.isFinite(evidenceCoverage)
                        ? ` · ${Math.round(evidenceCoverage)}% evidence`
                        : ""}
                </span>

                {detailPath ? (
                    <Link
                        className="issue-details-link"
                        to={detailPath}
                    >
                        View Details →
                    </Link>
                ) : (
                    <span className="issue-details-unavailable">
                        Details unavailable
                    </span>
                )}
            </div>

            {canOpenDetails && (
                <TrackIssueButton
                    key={`${repositoryName}/${issue.number}`}
                    issue={issue}
                />
            )}
        </article>
    );
}