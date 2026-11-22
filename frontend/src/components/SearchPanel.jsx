
import { useRef, useState } from "react";
import { searchGitHubIssues } from "../services/searchApi.js";
import IssueCard from "./IssueCard.jsx";
import IssueCardSkeleton from "./IssueCardSkeleton.jsx";

const INITIAL_FILTERS = {
  q: "",
  language: "",
  difficulty: "",
  label: "",
  sort: "fit",
  page: 1,
};

const LANGUAGES = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "Ruby",
  "PHP",
  "HTML",
  "CSS",
];

function getIssueKey(item, index) {
  return (
    item.issue?.id ??
    item.issue?.issueUrl ??
    `${item.issue?.repositoryName}-${item.issue?.number}-${index}`
  );
}

export default function SearchPanel({ onSearchChange }) {
  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
  });

  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const requestId = useRef(0);
  const lastSearch = useRef(null);

  async function runSearch(nextPage = 1, retry = false) {
    const searchFilters =
      retry && lastSearch.current
        ? { ...lastSearch.current }
        : { ...filters, page: nextPage };

    const currentRequest = ++requestId.current;

    lastSearch.current = searchFilters;

    setHasSearched(true);
    onSearchChange?.(true);
    setLoading(true);
    setError("");

    try {
      const data = await searchGitHubIssues(searchFilters);

      if (currentRequest !== requestId.current) return;

      if (!data?.success || !Array.isArray(data.items)) {
        throw new Error("Invalid search response");
      }

      setResults(data.items);
      setPagination(data.pagination ?? null);

      setFilters(previous => ({
        ...previous,
        page: searchFilters.page,
      }));
    } catch (err) {
      if (currentRequest !== requestId.current) return;

      setError(
        err instanceof Error
          ? err.message
          : "Could not search GitHub issues."
      );
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }

  function update(key, value) {
    setFilters(previous => ({
      ...previous,
      [key]: value,
      page: 1,
    }));
  }

  function clearSearch() {
    requestId.current += 1;
    lastSearch.current = null;

    setFilters({ ...INITIAL_FILTERS });
    setResults([]);
    setPagination(null);
    setError("");
    setLoading(false);
    setHasSearched(false);

    onSearchChange?.(false);
  }

  const currentPage = pagination?.page ?? 1;
  const canGoBack = currentPage > 1;
  const canGoForward = Boolean(pagination?.hasNextPage);

  return (
    <section
      className="explore-section"
      aria-labelledby="explore-title"
    >
      <h2 id="explore-title">
        Explore GitHub Issues
      </h2>

      <p className="explore-subtitle">
        Search beyond your personalized recommendations.
      </p>

      <form
        className="explore-search-form"
        onSubmit={event => {
          event.preventDefault();
          runSearch(1);
        }}
      >
        <input
          aria-label="Search keywords"
          placeholder="Search issues..."
          value={filters.q}
          onChange={event =>
            update("q", event.target.value)
          }
        />

        <select
          aria-label="Programming language"
          value={filters.language}
          onChange={event =>
            update("language", event.target.value)
          }
        >
          <option value="">
            All languages
          </option>

          {LANGUAGES.map(language => (
            <option
              key={language}
              value={language}
            >
              {language}
            </option>
          ))}
        </select>

        <select
          aria-label="Difficulty"
          value={filters.difficulty}
          onChange={event =>
            update("difficulty", event.target.value)
          }
        >
          <option value="">
            All difficulties
          </option>

          {[
            "Beginner",
            "Intermediate",
            "Advanced",
          ].map(level => (
            <option
              key={level}
              value={level}
            >
              {level}
            </option>
          ))}
        </select>

        <input
          aria-label="GitHub label"
          placeholder="Label (optional)"
          value={filters.label}
          onChange={event =>
            update("label", event.target.value)
          }
        />

        <select
          aria-label="Sort results"
          value={filters.sort}
          onChange={event =>
            update("sort", event.target.value)
          }
        >
          <option value="fit">
            Best fit
          </option>

          <option value="freshness">
            Most recently updated
          </option>
        </select>

        <button
          type="submit"
          disabled={loading}
        >
          {loading
            ? "Searching..."
            : "Search Issues"}
        </button>

        {hasSearched && (
          <button
            type="button"
            className="explore-clear-button"
            onClick={clearSearch}
          >
            Clear Search
          </button>
        )}
      </form>

      {hasSearched && (
        <div
          className="explore-results"
          aria-labelledby="search-results-title"
        >
          <h2 id="search-results-title">
            Search Results
          </h2>

          {loading && (
            <div
              role="status"
              aria-label="Searching GitHub issues"
            >
              <p className="explore-results-count">
                Loading search page...
              </p>

              <div className="discover-issue-grid">
                {Array.from(
                  { length: 4 },
                  (_, index) => (
                    <IssueCardSkeleton
                      key={index}
                    />
                  )
                )}
              </div>
            </div>
          )}

          {!loading && error && (
            <div
              className="discover-error"
              role="alert"
            >
              <h3>
                Unable to load search results
              </h3>

              <p>{error}</p>

              <button
                type="button"
                onClick={() =>
                  runSearch(1, true)
                }
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              <p className="explore-results-count">
                Page {currentPage} ·{" "}
                {results.length} matching{" "}
                {results.length === 1
                  ? "issue"
                  : "issues"}{" "}
                on this page
              </p>

              {results.length === 0 ? (
                <div className="discover-status explore-empty-state">
                  <h3>
                    No matching issues on this page
                  </h3>

                  <p>
                    GitHub results may be excluded by
                    language or difficulty filters.
                    Try another page or adjust your search.
                  </p>
                </div>
              ) : (
                <div className="discover-issue-grid">
                  {results.map((item, index) => (
                    <IssueCard
                      key={getIssueKey(
                        item,
                        index
                      )}
                      recommendation={item}
                    />
                  ))}
                </div>
              )}

              {pagination && (
                <div className="explore-pagination">
                  <span>
                    GitHub search page{" "}
                    {currentPage}
                  </span>

                  <button
                    type="button"
                    disabled={!canGoBack}
                    onClick={() =>
                      runSearch(
                        currentPage - 1
                      )
                    }
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={!canGoForward}
                    onClick={() =>
                      runSearch(
                        currentPage + 1
                      )
                    }
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
