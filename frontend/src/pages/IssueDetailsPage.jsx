
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { apiRequest } from "../services/api.js";
import { getClientId } from "../clientId.js";
import IntelliAnalysisButton from "../components/IntelliAnalysisButton.jsx";
import TrackIssueButton from "../components/TrackIssueButton.jsx";
import "./IssueDetailsPage.css";

function formatDate(value) {
  if (!value) return "Unknown";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function MarkdownContent({ children }) {
  return (
    <div className="issue-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: linkText, ...props }) => (
            <a
              {...props}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {linkText}
            </a>
          ),
        }}
      >
        {children || ""}
      </ReactMarkdown>
    </div>
  );
}

function verifiedIssueUrl(issue, owner, repo, number) {
  const expectedPath = `/${owner}/${repo}/issues/${number}`;

  try {
    const url = new URL(issue?.issueUrl);

    if (
      url.protocol === "https:" &&
      url.hostname === "github.com" &&
      url.pathname === expectedPath
    ) {
      return url.href;
    }
  } catch {
    // Invalid URLs must not be opened.
  }

  return null;
}

function formatMetric(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value)}%`
    : "Unavailable";
}

function readableLabel(key) {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, character => character.toUpperCase());
}

function FitBreakdown({ breakdown }) {
  if (
    !breakdown ||
    typeof breakdown !== "object" ||
    Array.isArray(breakdown)
  ) {
    return (
      <p className="issue-muted">
        Scoring breakdown unavailable.
      </p>
    );
  }

  const entries = Object.entries(breakdown).filter(
    ([, value]) =>
      (typeof value === "number" && Number.isFinite(value)) ||
      (
        value &&
        typeof value === "object" &&
        typeof value.score === "number" &&
        Number.isFinite(value.score)
      )
  );

  if (!entries.length) {
    return (
      <p className="issue-muted">
        Scoring breakdown unavailable.
      </p>
    );
  }

  return (
    <div className="issue-fit-breakdown">
      {entries.map(([key, value]) => {
        const score =
          typeof value === "number" ? value : value.score;

        return (
          <div className="issue-fit-breakdown-row" key={key}>
            <span>{readableLabel(key)}</span>
            <strong>{formatMetric(score)}</strong>

            <div
              className="issue-fit-progress"
              aria-hidden="true"
            >
              <span
                className="issue-fit-progress-fill"
                style={{
                  width: `${Math.max(0, Math.min(100, score))}%`
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FitExplanation({ explanation }) {
  if (
    typeof explanation === "string" &&
    explanation.trim()
  ) {
    return <p>{explanation}</p>;
  }

  const message = explanation?.recommendation?.message;

  if (
    typeof message === "string" &&
    message.trim()
  ) {
    return <p>{message}</p>;
  }

  return (
    <p className="issue-muted">
      Explanation unavailable for this issue.
    </p>
  );
}

export default function IssueDetailsPage() {
  const { owner, repo, number } = useParams();

  return (
    <IssueDetailsContent
      key={JSON.stringify([owner, repo, number])}
    />
  );
}

function IssueDetailsContent() {
  const { owner, repo, number } = useParams();
  const navigate = useNavigate();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadIssue() {
      setLoading(true);
      setError("");
      setDetails(null);

      try {
        const params = new URLSearchParams({
          userId: getClientId(),
        });

        const path =
          `/issues/${encodeURIComponent(owner)}` +
          `/${encodeURIComponent(repo)}` +
          `/${encodeURIComponent(number)}` +
          `?${params.toString()}`;

        const result = await apiRequest(path);

        if (!result?.success || !result.issue) {
          throw new Error("Invalid issue details response.");
        }

        if (active) {
          setDetails(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load issue details."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadIssue();

    return () => {
      active = false;
    };
  }, [owner, repo, number, retryKey]);

  const openIssueUrl = details
    ? verifiedIssueUrl(details.issue, owner, repo, number)
    : null;

  function handleBack() {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate("/discover");
    }
  }

  return (
    <main className="issue-details-page">
      <button
        type="button"
        className="issue-back-button"
        onClick={handleBack}
      >
        ← Back
      </button>

      {loading && (
        <div
          className="issue-details-status"
          role="status"
        >
          <h2>Loading issue details...</h2>
          <p>
            Fetching the issue, discussion, and
            personalized contribution fit.
          </p>
        </div>
      )}

      {!loading && error && (
        <div
          className="issue-details-status issue-details-error"
          role="alert"
        >
          <h2>Unable to load issue</h2>
          <p>{error}</p>

          <button
            type="button"
            onClick={() =>
              setRetryKey(value => value + 1)
            }
          >
            Try Again
          </button>

          <Link to="/discover">
            Return to Discover
          </Link>
        </div>
      )}

      {!loading && !error && details && (
        <>
          <header className="issue-details-header">
            <p className="issue-details-eyebrow">
              OPENSCOUT / ISSUE DETAILS
            </p>

            <div className="issue-details-meta">
              <span>{details.issue.repositoryName}</span>
              <span>Issue #{details.issue.number}</span>
            </div>

            <h1>{details.issue.title}</h1>

            <div className="issue-details-meta">
              <span
                className={
                  details.issue.state === "open"
                    ? "issue-state issue-state-open"
                    : "issue-state issue-state-closed"
                }
              >
                {details.issue.state === "open"
                  ? "Open"
                  : "Closed"}
              </span>

              <span>
                Last updated:{" "}
                {formatDate(details.issue.updatedAt)}
              </span>

              <span>
                Opened:{" "}
                {formatDate(details.issue.createdAt)}
              </span>
            </div>


             <div className="issue-details-actions">
               {openIssueUrl ? (
                 <a
                  className="issue-open-button"
                  href={openIssueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  >
                  Open Issue ↗
                  </a>
              ) : (
                <p className="issue-muted">
               Verified GitHub issue link unavailable.
               </p>
                )}

              {openIssueUrl && (
                <TrackIssueButton
               key={details.issue.id}
              issue={details.issue}
          />
              )}
              </div>
          </header>

          <div className="issue-details-layout">
            <div className="issue-details-main">
              <section className="issue-details-panel">
                <h2>Description</h2>

                {details.issue.description ? (
                  <MarkdownContent>
                    {details.issue.description}
                  </MarkdownContent>
                ) : (
                  <p className="issue-muted">
                    No description was provided.
                  </p>
                )}
              </section>

              <section className="issue-details-panel">
                <h2>
                  Discussion{" "}
                  ({details.issue.commentsCount ?? 0})
                </h2>

                {details.comments?.length ? (
                  <div className="issue-comments">
                    {details.comments.map(comment => (
                      <article
                        className="issue-comment"
                        key={comment.id}
                      >
                        <div className="issue-comment-header">
                          <strong>
                            {comment.author?.login ||
                              "GitHub user"}
                          </strong>

                          <time
                            dateTime={
                              comment.createdAt || undefined
                            }
                          >
                            {formatDate(comment.createdAt)}
                          </time>
                        </div>

                        <MarkdownContent>
                          {comment.body}
                        </MarkdownContent>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="issue-muted">
                    No comments available.
                  </p>
                )}

                {details.commentsPagination?.hasNextPage && (
                  <p className="issue-muted">
                    Showing the first{" "}
                    {details.comments?.length ?? 0} comments.{" "}
                    {openIssueUrl && (
                      <a
                        href={openIssueUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View all comments on GitHub
                      </a>
                    )}
                  </p>
                )}
              </section>

              <section
                className="issue-details-panel issue-fit-detail-panel"
                aria-labelledby="issue-fit-heading"
              >
                <h2 id="issue-fit-heading">
                  Contribution Fit
                </h2>

                {details.recommendation ? (
                  <>
                    <div className="issue-fit-score">
                      {typeof details.recommendation.fitScore ===
                        "number" &&
                      Number.isFinite(
                        details.recommendation.fitScore
                      )
                        ? Math.round(
                            details.recommendation.fitScore
                          )
                        : "N/A"}

                      {typeof details.recommendation.fitScore ===
                        "number" &&
                        Number.isFinite(
                          details.recommendation.fitScore
                        ) && <span>/ 100</span>}
                    </div>

                    <h3>Why this issue matches you</h3>

                    <FitExplanation
                      explanation={
                        details.recommendation.explanation
                      }
                    />

                    <h3>Scoring breakdown</h3>

                    <FitBreakdown
                      breakdown={
                        details.recommendation.breakdown
                      }
                    />

                    <div className="issue-fit-meta">
                      <span>
                        Evidence coverage:{" "}
                        {formatMetric(
                          details.recommendation.evidenceCoverage
                        )}
                      </span>

                      <span>
                        Confidence:{" "}
                        {details.recommendation.confidence ||
                          "Unknown"}
                      </span>

                      <span>
                        Difficulty:{" "}
                        {details.recommendation.difficulty ||
                          details.recommendation.analysis
                            ?.difficulty?.difficulty ||
                          "Unknown"}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="issue-muted">
                    Personalized fit analysis is unavailable.
                  </p>
                )}


              </section>
            </div>

            <aside className="issue-details-sidebar">
              <section className="issue-details-panel">
                <h2>Repository</h2>

                <a
                  href={details.issue.repositoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {details.issue.repositoryName}
                </a>

                <h3>Labels</h3>

                {details.issue.labels?.length ? (
                  <div className="issue-labels">
                    {details.issue.labels.map(
                      (label, index) => (
                        <span
                          className="issue-label"
                          key={`${label.name}-${index}`}
                        >
                          {label.name}
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <p className="issue-muted">
                    No labels
                  </p>
                )}
              </section>
              {details.issue.state === "open" ? (
                <IntelliAnalysisButton
                  key={JSON.stringify([owner, repo, number])}
                  owner={owner}
                  repo={repo}
                  number={number}
                />
              ) : (
                <section className="issue-details-panel">
                  <h2>Contribution unavailable</h2>
                  <p className="issue-muted">
                    This issue is closed. Discover another open
                    issue to continue contributing.
                  </p>
                </section>
              )}
            </aside>
          </div>
        </>
      )}

        <div id="intelli-analysis-report-root" />
</main>
  );
}
