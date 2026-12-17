import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import useContributions from "../hooks/useContributions.js";
import "./MyContributionsPage.css";

const STATUS_LABELS = {
    interested: "Interested",
    in_progress: "In Progress",
    submitted: "Submitted",
    merged: "Merged"
};

const DASHBOARD_METRICS = [
    {
        key: "total",
        label: "Total Tracked",
        description: "All saved issues"
    },
    {
        key: "interested",
        label: "Interested",
        description: "Ready to explore"
    },
    {
        key: "in_progress",
        label: "In Progress",
        description: "Currently working on"
    },
    {
        key: "submitted",
        label: "Submitted",
        description: "Awaiting review"
    },
    {
        key: "merged",
        label: "Merged",
        description: "Marked as merged"
    }
];

const DISTRIBUTION_METRICS =
    DASHBOARD_METRICS.filter(
        metric => metric.key !== "total"
    );

const SORT_OPTIONS = {
    updated: "Recently updated",
    newest: "Recently tracked",
    oldest: "Oldest tracked"
};

// =============================================
// HELPERS
// =============================================

function formatDate(value) {
    if (!value) return "Unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Unavailable";
    }

    return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function getTimestamp(value) {
    if (!value) return 0;

    const timestamp = new Date(value).getTime();

    return Number.isFinite(timestamp)
        ? timestamp
        : 0;
}

function sortContributions(contributions, sortBy) {
    return [...contributions].sort((a, b) => {
        const createdA = getTimestamp(a.created_at);
        const createdB = getTimestamp(b.created_at);

        let difference;

        if (sortBy === "oldest") {
            difference = createdA - createdB;
        } else if (sortBy === "newest") {
            difference = createdB - createdA;
        } else {
            const updatedA =
                getTimestamp(a.updated_at) || createdA;

            const updatedB =
                getTimestamp(b.updated_at) || createdB;

            difference = updatedB - updatedA;
        }

        return (
            difference ||
            String(a.id).localeCompare(String(b.id))
        );
    });
}

function getIssueDetailsPath(contribution) {
    const parts = String(
        contribution.repository_full_name ?? ""
    ).split("/");

    const number = Number(contribution.issue_number);

    if (
        parts.length !== 2 ||
        !parts.every(part =>
            /^[a-zA-Z0-9_.-]+$/.test(part) &&
            part !== "." &&
            part !== ".."
        ) ||
        !Number.isSafeInteger(number) ||
        number <= 0
    ) {
        return null;
    }

    const [owner, repo] = parts;

    return `/issues/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${number}`;
}

function getGitHubIssueUrl(contribution) {
    try {
        const url = new URL(contribution.issue_url);
        const detailsPath =
            getIssueDetailsPath(contribution);

        if (!detailsPath) return null;

        const [, , owner, repo, number] =
            detailsPath.split("/");

        const expectedPath =
            `/${owner}/${repo}/issues/${number}`;

        if (
            url.origin !== "https://github.com" ||
            url.username ||
            url.password ||
            url.pathname
                .replace(/\/$/, "")
                .toLowerCase() !==
                expectedPath.toLowerCase()
        ) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}

// =============================================
// LOCAL ICONS
// =============================================

function TrackerIcon({ type }) {
    const paths = {
        tracker: (
            <>
                <rect
                    x="5"
                    y="4"
                    width="14"
                    height="17"
                    rx="2"
                />
                <path d="M9 4V2h6v2M9 10l2 2 4-4M9 16h6" />
            </>
        ),
        search: (
            <>
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 5 5" />
            </>
        ),
        alert: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v6M12 17h.01" />
            </>
        ),
        refresh: (
            <>
                <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
            </>
        ),
        info: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v6M12 7h.01" />
            </>
        )
    };

    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {paths[type]}
        </svg>
    );
}

// =============================================
// LOADING SKELETONS
// =============================================

function ContributionSkeletons() {
    return (
        <div
            className="contributions-loading"
            role="status"
            aria-label="Loading contributions"
        >
            <div className="contributions-loading-label">
                <span className="contributions-spinner" />
                <span>Loading contributions...</span>
            </div>

            <div
                className="contributions-grid"
                aria-hidden="true"
            >
                {[0, 1].map(index => (
                    <div
                        key={index}
                        className="contribution-card contribution-skeleton-card"
                    >
                        <div className="skeleton-row">
                            <div className="skeleton skeleton-repository" />
                            <div className="skeleton skeleton-badge" />
                        </div>

                        <div className="skeleton skeleton-short" />
                        <div className="skeleton skeleton-title" />
                        <div className="skeleton skeleton-medium" />

                        <div className="skeleton-divider" />

                        <div className="skeleton-row">
                            <div className="skeleton skeleton-medium" />
                            <div className="skeleton skeleton-medium" />
                        </div>

                        <div className="skeleton skeleton-control" />

                        <div className="skeleton-divider" />

                        <div className="skeleton-row">
                            <div className="skeleton skeleton-short" />
                            <div className="skeleton skeleton-button" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// =============================================
// CONTRIBUTION DASHBOARD
// =============================================

function ContributionDashboard({
    counts,
    isLoaded,
    isLoading,
    error
}) {
    const total = counts.total;

    const initialLoading =
        !isLoaded && !error;

    return (
        <section
            className="contributions-dashboard"
            aria-label="Contribution dashboard"
            aria-busy={isLoading || initialLoading}
        >
            <div className="dashboard-section-heading">
                <h2>Contribution Overview</h2>

                <p>
                    Monitor your progress across every
                    contribution stage.
                </p>
            </div>

            <div
                className="contribution-metrics-grid"
                aria-live="polite"
                aria-atomic="true"
            >
                {DASHBOARD_METRICS.map(metric => (
                    <div
                        key={metric.key}
                        className={`contribution-metric contribution-metric-${metric.key}`}
                        data-testid={`metric-${metric.key}`}
                    >
                        <span className="contribution-metric-label">
                            {metric.label}
                        </span>

                        <strong
                            className={`contribution-metric-value ${
                                initialLoading
                                    ? "metric-loading"
                                    : ""
                            }`}
                        >
                            {isLoaded
                                ? counts[metric.key]
                                : "—"}
                        </strong>

                        <span className="contribution-metric-description">
                            {metric.description}
                        </span>
                    </div>
                ))}
            </div>

            <div className="contribution-distribution">
                <div className="distribution-heading">
                    <h3>Contribution Distribution</h3>

                    <span>
                        {isLoaded
                            ? `${total} ${
                                total === 1
                                    ? "tracked issue"
                                    : "tracked issues"
                            }`
                            : initialLoading
                                ? "Loading statistics"
                                : "Counts unavailable"}
                    </span>
                </div>

                {isLoaded && total > 0 ? (
                    <>
                        <div
                            className="distribution-bar"
                            role="img"
                            aria-label={
                                DISTRIBUTION_METRICS.map(
                                    metric =>
                                        `${metric.label}: ${counts[metric.key]}`
                                ).join(", ")
                            }
                        >
                            {DISTRIBUTION_METRICS.map(
                                metric => {
                                    const count =
                                        counts[metric.key];

                                    if (count === 0) {
                                        return null;
                                    }

                                    return (
                                        <div
                                            key={metric.key}
                                            className={`distribution-segment distribution-color-${metric.key}`}
                                            style={{
                                                width: `${count / total * 100}%`
                                            }}
                                            title={`${metric.label}: ${count}`}
                                            aria-hidden="true"
                                        />
                                    );
                                }
                            )}
                        </div>

                        <div className="distribution-legend">
                            {DISTRIBUTION_METRICS.map(
                                metric => (
                                    <div
                                        key={metric.key}
                                        className="distribution-legend-item"
                                    >
                                        <span
                                            className={`distribution-dot distribution-color-${metric.key}`}
                                            aria-hidden="true"
                                        />

                                        <span>
                                            {metric.label}
                                        </span>

                                        <strong>
                                            {Math.round(
                                                counts[metric.key] /
                                                total * 100
                                            )}%
                                        </strong>
                                    </div>
                                )
                            )}
                        </div>
                    </>
                ) : initialLoading ? (
                    <div
                        className="distribution-loading"
                        aria-hidden="true"
                    >
                        <div className="skeleton skeleton-distribution" />

                        <div className="distribution-legend">
                            {DISTRIBUTION_METRICS.map(
                                metric => (
                                    <div
                                        key={metric.key}
                                        className="skeleton skeleton-legend"
                                    />
                                )
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="distribution-empty">
                        {!isLoaded
                            ? "Contribution statistics are unavailable."
                            : "Track your first issue to see your contribution distribution."}
                    </div>
                )}

                {isLoaded && error && (
                    <p className="dashboard-stale-message">
                        Showing the last successfully loaded
                        contribution statistics.
                    </p>
                )}
            </div>
        </section>
    );
}

// =============================================
// EMPTY STATES
// =============================================

function EmptyContributions() {
    return (
        <div className="contributions-state contributions-empty-state">
            <div className="contributions-state-icon">
                <TrackerIcon type="tracker" />
            </div>

            <span className="contributions-state-eyebrow">
                YOUR OPEN-SOURCE JOURNEY
            </span>

            <h3>No contributions yet</h3>

            <p>
                Your next open-source contribution starts
                with a great issue. Discover opportunities
                that match your skills and keep track of
                your progress in one place.
            </p>

            <div className="contributions-empty-steps">
                <div>
                    <span>01</span>
                    <strong>Discover</strong>
                    <small>Find relevant issues</small>
                </div>

                <div>
                    <span>02</span>
                    <strong>Track</strong>
                    <small>Save your opportunities</small>
                </div>

                <div>
                    <span>03</span>
                    <strong>Contribute</strong>
                    <small>Manage your progress</small>
                </div>
            </div>

            <Link
                to="/discover"
                className="contributions-primary-link"
            >
                Explore GitHub Issues →
            </Link>
        </div>
    );
}

function EmptyFilteredContributions({ onClear }) {
    return (
        <div className="contributions-state">
            <div className="contributions-state-icon">
                <TrackerIcon type="search" />
            </div>

            <h3>No contributions match this status</h3>

            <p>
                Your tracked issues are still saved.
                Select another status or clear the
                current filter.
            </p>

            <button
                type="button"
                className="contributions-refresh-button"
                onClick={onClear}
            >
                Clear filter
            </button>
        </div>
    );
}

// =============================================
// PAGE ERROR STATE
// =============================================

function ContributionError({
    error,
    isLoaded,
    busy,
    onRetry
}) {
    return (
        <div
            className="contributions-error"
            role="alert"
        >
            <div className="contributions-error-icon">
                <TrackerIcon type="alert" />
            </div>

            <div className="contributions-error-content">
                <h3>
                    {isLoaded
                        ? "Contribution request failed"
                        : "Unable to load contributions"}
                </h3>

                <p>
                    {error?.message ||
                        "Something went wrong. Please try again."}
                </p>

                <p className="contributions-error-hint">
                    {isLoaded
                        ? "Your last loaded contributions are still available."
                        : "Check your connection and try loading your contributions again."}
                </p>

                <div className="contributions-error-actions">
                    <button
                        type="button"
                        onClick={onRetry}
                        disabled={busy}
                    >
                        {busy ? "Retrying..." : "Try Again"}
                    </button>

                    {error.code === "PROFILE_NOT_FOUND" && (
                        <Link to="/profile">
                            Create your profile →
                        </Link>
                    )}
                </div>
            </div>
        </div>
    );
}

// =============================================
// CONTRIBUTION CARD
// =============================================

function ContributionCard({
    contribution,
    pending,
    onUpdate,
    onRemove
}) {
    const [confirming, setConfirming] =
        useState(false);

    const [request, setRequest] =
        useState(null);

    const [actionError, setActionError] =
        useState(null);

    const removeButtonRef = useRef(null);
    const cancelButtonRef = useRef(null);
    const requestLock = useRef(false);

    const busy = pending || request !== null;

    const detailsPath =
        getIssueDetailsPath(contribution);

    const githubUrl =
        getGitHubIssueUrl(contribution);

    const statusLabel =
        STATUS_LABELS[contribution.status] ?? "Unknown";

    async function manage(action, status) {
        if (busy || requestLock.current) return;

        requestLock.current = true;

        setRequest(action);
        setActionError(null);

        try {
            if (action === "update") {
                await onUpdate(
                    contribution.id,
                    status
                );
            } else {
                await onRemove(contribution.id);
            }

            setConfirming(false);
        } catch (error) {
            setActionError({
                action,
                status,
                message:
                    error?.message ||
                    "Request failed. Please try again."
            });
        } finally {
            requestLock.current = false;
            setRequest(null);
        }
    }

    function handleStatusChange(event) {
        const status = event.target.value;

        if (
            busy ||
            confirming ||
            status === contribution.status
        ) {
            return;
        }

        void manage("update", status);
    }

    function handleRemoveRequest() {
        if (busy) return;

        setActionError(null);
        setConfirming(true);
    }

    function handleCancelRemoval() {
        if (busy) return;

        setConfirming(false);
        setActionError(null);
    }

    function handleConfirmRemoval() {
        if (busy || !confirming) return;

        void manage("remove");
    }

    function handleConfirmationKeyDown(event) {
        if (event.key === "Escape" && !busy) {
            event.preventDefault();
            handleCancelRemoval();
        }
    }

    function handleRetry() {
        if (!actionError || busy) return;

        if (actionError.action === "remove") {
            handleConfirmRemoval();
            return;
        }

        void manage(
            "update",
            actionError.status
        );
    }

    function focusCancelButton(node) {
        cancelButtonRef.current = node;

        if (node) {
            node.focus();
        }
    }

    function restoreRemoveButton(node) {
        const previousNode = removeButtonRef.current;

        removeButtonRef.current = node;

        if (
            node &&
            !previousNode &&
            cancelButtonRef.current
        ) {
            node.focus();
        }
    }

    return (
        <article
            className="contribution-card"
            aria-busy={busy}
        >
            <div className="contribution-card-top">
                <span className="contribution-repository">
                    {contribution.repository_full_name}
                </span>

                <span
                    className={`contribution-status contribution-status-${contribution.status}`}
                >
                    <span
                        className="contribution-status-dot"
                        aria-hidden="true"
                    />

                    {statusLabel}
                </span>
            </div>

            <p className="contribution-issue-number">
                Issue #{contribution.issue_number}
            </p>

            <h3 className="contribution-card-title">
                {detailsPath ? (
                    <Link to={detailsPath}>
                        {contribution.issue_title}
                    </Link>
                ) : (
                    contribution.issue_title
                )}
            </h3>

            <div className="contribution-dates">
                <div>
                    <span>Tracked on</span>

                    <strong>
                        {formatDate(
                            contribution.created_at
                        )}
                    </strong>
                </div>

                <div>
                    <span>Last modified</span>

                    <strong>
                        {formatDate(
                            contribution.updated_at
                        )}
                    </strong>
                </div>
            </div>

            <div className="contribution-management">
                <label className="contribution-control-label">
                    Change status

                    <select
                        aria-label={`Change status for ${contribution.issue_title}`}
                        value={contribution.status}
                        disabled={busy || confirming}
                        onChange={handleStatusChange}
                    >
                        {Object.entries(
                            STATUS_LABELS
                        ).map(([value, label]) => (
                            <option
                                key={value}
                                value={value}
                            >
                                {label}
                            </option>
                        ))}
                    </select>
                </label>

                {!confirming && (
                    <button
                        ref={restoreRemoveButton}
                        type="button"
                        className="contribution-remove-button"
                        disabled={busy}
                        onClick={handleRemoveRequest}
                    >
                        Remove
                    </button>
                )}

                {confirming && (
                    <div
                        className="contribution-confirmation"
                        role="group"
                        aria-label="Confirm removal"
                        onKeyDown={
                            handleConfirmationKeyDown
                        }
                    >
                        <h4>Remove contribution?</h4>

                        <p>
                            Remove this issue from your
                            tracked contributions?
                            This does not change the
                            GitHub issue.
                        </p>

                        <div className="contribution-confirmation-actions">
                            <button
                                ref={focusCancelButton}
                                type="button"
                                className="contributions-refresh-button"
                                disabled={busy}
                                onClick={
                                    handleCancelRemoval
                                }
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="contribution-remove-button"
                                disabled={busy}
                                onClick={
                                    handleConfirmRemoval
                                }
                            >
                                {request === "remove"
                                    ? "Removing..."
                                    : "Confirm removal"}
                            </button>
                        </div>
                    </div>
                )}

                {busy && (
                    <p
                        role="status"
                        className="contribution-request-state"
                    >
                        <span
                            className="contributions-spinner"
                            aria-hidden="true"
                        />

                        {request === "remove"
                            ? "Removing contribution..."
                            : request === "update"
                                ? "Saving changes..."
                                : "Updating contribution..."}
                    </p>
                )}

                {actionError && (
                    <div
                        className="contribution-action-error"
                        role="alert"
                    >
                        <strong>
                            {actionError.action === "remove"
                                ? "Removal unsuccessful"
                                : "Status update unsuccessful"}
                        </strong>

                        <p>{actionError.message}</p>

                        <button
                            type="button"
                            className="contributions-refresh-button"
                            disabled={busy}
                            onClick={handleRetry}
                        >
                            {actionError.action === "remove"
                                ? "Retry removal"
                                : "Retry status update"}
                        </button>
                    </div>
                )}
            </div>

            <div className="contribution-card-actions">
                {detailsPath && (
                    <Link
                        to={detailsPath}
                        className="contribution-details-link"
                    >
                        View Details →
                    </Link>
                )}

                {githubUrl && (
                    <a
                        href={githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="contribution-github-link"
                    >
                        Open GitHub ↗
                    </a>
                )}
            </div>
        </article>
    );
}

// =============================================
// MY CONTRIBUTIONS PAGE
// =============================================

export default function MyContributionsPage() {
    const {
        contributions,
        counts,
        isLoading,
        isLoaded,
        error,
        refreshContributions,
        updateContributionStatus,
        removeContribution,
        isContributionPending,
        isMutating
    } = useContributions();

    const [statusFilter, setStatusFilter] =
        useState("all");

    const [sortBy, setSortBy] =
        useState("updated");

    const filterRef = useRef(null);

    const filteredContributions =
        statusFilter === "all"
            ? contributions
            : contributions.filter(
                contribution =>
                    contribution.status === statusFilter
            );

    const visibleContributions =
        sortContributions(
            filteredContributions,
            sortBy
        );

    function handleRefresh() {
        refreshContributions().catch(() => {
            // The provider exposes request errors.
        });
    }

    function handleClearFilter() {
        setStatusFilter("all");
        filterRef.current?.focus();
    }

    return (
        <section className="my-contributions-page">
            <header className="contributions-heading">
                <div>
                    <p className="contributions-eyebrow">
                        OPENSCOUT / CONTRIBUTIONS
                    </p>

                    <h1>My Contributions</h1>

                    <p className="contributions-subtitle">
                        Manage your open-source contribution
                        journey and revisit your saved GitHub
                        issues.
                    </p>
                </div>

                <Link
                    to="/discover"
                    className="contributions-discover-link"
                >
                    Discover Issues →
                </Link>
            </header>

            <ContributionDashboard
                counts={counts}
                isLoaded={isLoaded}
                isLoading={isLoading}
                error={error}
            />

            <div className="contributions-section-heading">
                <div>
                    <h2>Tracked Issues</h2>

                    {isLoaded && (
                        <p aria-live="polite">
                            {counts.total}{" "}
                            {counts.total === 1
                                ? "contribution"
                                : "contributions"} tracked
                        </p>
                    )}
                </div>

                <button
                    type="button"
                    className="contributions-refresh-button"
                    onClick={handleRefresh}
                    disabled={isLoading || isMutating}
                >
                    <TrackerIcon type="refresh" />

                    {isLoading
                        ? "Refreshing..."
                        : "Refresh"}
                </button>
            </div>

            {error && (
                <ContributionError
                    error={error}
                    isLoaded={isLoaded}
                    busy={isLoading || isMutating}
                    onRetry={handleRefresh}
                />
            )}

            {!isLoaded && !error && (
                <ContributionSkeletons />
            )}

            {isLoaded &&
                !isLoading &&
                !error &&
                contributions.length === 0 && (
                    <EmptyContributions />
                )}

            {isLoaded && contributions.length > 0 && (
                <>
                    <div className="contribution-filter-bar">
                        <label className="contribution-control-label">
                            Filter by status

                            <select
                                ref={filterRef}
                                value={statusFilter}
                                onChange={event =>
                                    setStatusFilter(
                                        event.target.value
                                    )
                                }
                            >
                                <option value="all">
                                    All Statuses
                                </option>

                                {Object.entries(
                                    STATUS_LABELS
                                ).map(([value, label]) => (
                                    <option
                                        key={value}
                                        value={value}
                                    >
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="contribution-control-label">
                            Sort by

                            <select
                                value={sortBy}
                                onChange={event =>
                                    setSortBy(
                                        event.target.value
                                    )
                                }
                            >
                                {Object.entries(
                                    SORT_OPTIONS
                                ).map(([value, label]) => (
                                    <option
                                        key={value}
                                        value={value}
                                    >
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <p
                            className="contribution-results-count"
                            aria-live="polite"
                        >
                            Showing {visibleContributions.length}
                            {" "}of {contributions.length}
                            {" "}tracked issues
                        </p>
                    </div>

                    <div className="contributions-status-note">
                        <TrackerIcon type="info" />

                        <span>
                            Contribution statuses are
                            manually managed by you.
                        </span>
                    </div>
                </>
            )}

            {isLoaded &&
                isLoading &&
                contributions.length > 0 && (
                    <p
                        className="contributions-refresh-state"
                        role="status"
                    >
                        <span
                            className="contributions-spinner"
                            aria-hidden="true"
                        />

                        Refreshing your contributions...
                    </p>
                )}

            {contributions.length > 0 &&
                visibleContributions.length === 0 && (
                    <EmptyFilteredContributions
                        onClear={handleClearFilter}
                    />
                )}

            {visibleContributions.length > 0 && (
                <div
                    className="contributions-grid"
                    aria-busy={isLoading}
                >
                    {visibleContributions.map(
                        contribution => (
                            <ContributionCard
                                key={contribution.id}
                                contribution={contribution}
                                pending={
                                    isLoading ||
                                    isContributionPending(
                                        contribution.id
                                    )
                                }
                                onUpdate={
                                    updateContributionStatus
                                }
                                onRemove={
                                    removeContribution
                                }
                            />
                        )
                    )}
                </div>
            )}
        </section>
    );
}