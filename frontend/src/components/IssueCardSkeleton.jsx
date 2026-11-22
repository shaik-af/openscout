
export default function IssueCardSkeleton() {
  return (
    <article
      className="issue-card issue-card-skeleton"
      aria-hidden="true"
    >
      <div className="issue-card-top">
        <div className="skeleton skeleton-repository" />
        <div className="skeleton skeleton-fit" />
      </div>

      <div className="skeleton-content">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-title-short" />

        <div className="skeleton-description">
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line-short" />
        </div>

        <div className="skeleton-labels">
          <div className="skeleton skeleton-label" />
          <div className="skeleton skeleton-label" />
          <div className="skeleton skeleton-label-small" />
        </div>
      </div>

      <div className="skeleton-card-bottom">
        <div className="skeleton-card-meta">
          <div className="skeleton skeleton-meta" />
          <div className="skeleton skeleton-meta" />
        </div>

        <div className="skeleton-card-footer">
          <div className="skeleton skeleton-confidence" />
          <div className="skeleton skeleton-details" />
        </div>
      </div>
    </article>
  );
}
