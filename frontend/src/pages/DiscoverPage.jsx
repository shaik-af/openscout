
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fetchRecommendations } from "../services/recommendationApi.js";
import IssueCard from "../components/IssueCard.jsx";
import IssueCardSkeleton from "../components/IssueCardSkeleton.jsx";
import SearchPanel from "../components/SearchPanel.jsx";
import "./DiscoverPage.css";

const PAGE_SIZE = 10;

function getIssueKey(item, index) {
  return (
    item.issue?.id ??
    item.issue?.issueUrl ??
    `${item.issue?.repositoryName}-${item.issue?.number}-${index}`
  );
}

export default function DiscoverPage() {
  const [recommendations, setRecommendations] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);
  const [searchActive, setSearchActive] = useState(false);

  const loadMoreInProgress = useRef(false);

  const loadRecommendations = useCallback(async (page) => {
    const result = await fetchRecommendations(page, PAGE_SIZE);

    if (!result?.success || !Array.isArray(result.items)) {
      throw new Error("Invalid recommendation response");
    }

    return result;
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);
      setError("");
      setLoadMoreError("");

      try {
        const result = await loadRecommendations(1);

        if (!active) return;

        setRecommendations(result.items);
        setPagination(result.pagination ?? null);
      } catch (err) {
        if (!active) return;

        setError(
          err.message || "Could not load recommendations."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [refreshKey, loadRecommendations]);

  async function handleLoadMore() {
    if (
      !pagination?.hasNextPage ||
      loadingMore ||
      loadMoreInProgress.current
    ) {
      return;
    }

    loadMoreInProgress.current = true;
    setLoadingMore(true);
    setLoadMoreError("");

    try {
      const result = await loadRecommendations(
        pagination.page + 1
      );

      setRecommendations(previous => {
        const seen = new Set(
          previous.map(item => getIssueKey(item, 0))
        );

        const unique = result.items.filter((item, index) => {
          const key = getIssueKey(item, index);

          if (seen.has(key)) return false;

          seen.add(key);
          return true;
        });

        return [...previous, ...unique];
      });

      setPagination(result.pagination ?? null);
    } catch (err) {
      setLoadMoreError(
        err.message || "Could not load more issues."
      );
    } finally {
      loadMoreInProgress.current = false;
      setLoadingMore(false);
    }
  }

  function handleRetry() {
    setError("");
    setLoadMoreError("");
    setRefreshKey(value => value + 1);
  }

  return (
    <div className="discover-dashboard">
      <div className="discover-heading">
        <div>
          <p className="discover-eyebrow">
            OPENSCOUT / DISCOVER
          </p>

          <h1>Discover Your Next Contribution</h1>

          <p className="discover-subtitle">
            Explore real GitHub issues matched to your
            developer profile, skills, and preferred difficulty.
          </p>
        </div>

        <Link
          to="/profile"
          className="discover-profile-link"
        >
          My Profile
        </Link>
      </div>

      <SearchPanel onSearchChange={setSearchActive} />

      {!searchActive && (
        <section
          className="discover-section"
          aria-labelledby="recommended-title"
        >
          <div className="discover-section-heading">
            <div>
              <h2 id="recommended-title">
                Recommended for You
              </h2>

              <p>
                Personalized suggestions ranked by
                OpenScout&apos;s Contribution Fit Score.
              </p>
            </div>

            {!loading && (
              <button
                type="button"
                className="discover-refresh-button"
                onClick={handleRetry}
              >
                Refresh
              </button>
            )}
          </div>

          {loading ? (
            <div
              className="discover-loading"
              role="status"
              aria-label="Finding your best matches"
            >
              <p className="discover-loading-text">
                Finding your best matches...
              </p>

              <div className="discover-issue-grid">
                {Array.from({ length: 4 }, (_, index) => (
                  <IssueCardSkeleton key={index} />
                ))}
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div
                  className="discover-error"
                  role="alert"
                >
                  <h3>
                    Unable to load recommendations
                  </h3>

                  <p>{error}</p>

                  <button
                    type="button"
                    onClick={handleRetry}
                  >
                    Try Again
                  </button>
                </div>
              )}

              {!error && recommendations.length === 0 && (
                <div className="discover-status">
                  <h3>No recommendations found</h3>

                  <p>
                    Try updating your skills or interests
                    to discover more opportunities.
                  </p>

                  <Link to="/profile">
                    Update Profile
                  </Link>
                </div>
              )}

              {recommendations.length > 0 && (
                <>
                  <div className="discover-results-info">
                    <span>
                      {recommendations.length} recommendation
                      {recommendations.length === 1
                        ? ""
                        : "s"}{" "}
                      displayed
                    </span>

                    <span>
                      Ranked within each fetched page
                    </span>
                  </div>

                  <div className="discover-issue-grid">
                    {recommendations.map((item, index) => (
                      <IssueCard
                        key={getIssueKey(item, index)}
                        recommendation={item}
                      />
                    ))}
                  </div>

                  {loadMoreError && (
                    <div
                      className="discover-error discover-load-more-error"
                      role="alert"
                    >
                      <p>{loadMoreError}</p>

                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                      >
                        Try Again
                      </button>
                    </div>
                  )}

                  {pagination?.hasNextPage && (
                    <div className="discover-load-more">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                      >
                        {loadingMore
                          ? "Loading..."
                          : "Load More Issues"}
                      </button>
                    </div>
                  )}

                  {loadingMore && (
                    <div
                      className="discover-issue-grid discover-more-skeletons"
                      role="status"
                      aria-label="Loading more recommendations"
                    >
                      {Array.from(
                        { length: 2 },
                        (_, index) => (
                          <IssueCardSkeleton key={index} />
                        )
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
