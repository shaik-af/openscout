
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  render,
  screen,
  within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  Route,
  Routes,
} from "react-router-dom";

import IssueDetailsPage from "../pages/IssueDetailsPage.jsx";
import { apiRequest } from "../services/api.js";
import { getClientId } from "../clientId.js";
import useContributions from "../hooks/useContributions.js";

vi.mock("../services/api.js", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("../clientId.js", () => ({
  getClientId: vi.fn(),
}));

vi.mock("../hooks/useContributions.js", () => ({
    default: vi.fn()
}));

const sampleDetails = {
  success: true,

  issue: {
    id: 101,
    number: 42,
    title: "Fix authentication bug",
    repositoryName: "openscout/demo",
    repositoryUrl: "https://github.com/openscout/demo",
    issueUrl: "https://github.com/openscout/demo/issues/42",
    state: "open",
    description: "Fix the **login validation** logic.",
    createdAt: "2026-01-10T10:00:00Z",
    updatedAt: "2026-01-15T10:00:00Z",
    commentsCount: 1,
    labels: [
      { name: "bug" },
      { name: "good first issue" },
    ],
  },

  comments: [
    {
      id: 501,
      author: {
        login: "developer123",
      },
      body: "I can help with this issue.",
      createdAt: "2026-01-16T10:00:00Z",
    },
  ],

  commentsPagination: {
    hasNextPage: false,
  },

  recommendation: {
    fitScore: 92.6,
    explanation:
      "Your JavaScript experience matches this issue.",
    breakdown: {
      languageMatch: 95,
      skillMatch: 90,
      difficultyMatch: 85,
    },
    evidenceCoverage: 88.4,
    confidence: "high",
    difficulty: "Beginner",
  },
};

function makeDetails(overrides = {}) {
  return {
    ...sampleDetails,
    ...overrides,
    issue: {
      ...sampleDetails.issue,
      ...(overrides.issue ?? {}),
    },
  };
}

function renderPage(
  initialPath = "/issues/openscout/demo/42"
) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route
          path="/issues/:owner/:repo/:number"
          element={<IssueDetailsPage />}
        />

        <Route
          path="/discover"
          element={<h1>Discover Dashboard</h1>}
        />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  useContributions.mockReturnValue({
    isLoaded: true,
    isLoading: false,
    error: null,
    loadContributions: vi.fn().mockResolvedValue(undefined),
    trackContribution: vi.fn().mockResolvedValue(undefined),
    isTracked: vi.fn().mockReturnValue(false),
    isTracking: vi.fn().mockReturnValue(false)
});
  getClientId.mockReturnValue("test-user-123");

  apiRequest.mockResolvedValue(
    makeDetails()
  );
});

describe("OpenScout IssueDetailsPage", () => {
  it("fetches the correct issue with client ID", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Fix authentication bug",
    });

    expect(apiRequest).toHaveBeenCalledWith(
      "/issues/openscout/demo/42?userId=test-user-123"
    );
  });

  it("shows loading while the request is pending", async () => {
    let resolveRequest;

    apiRequest.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    renderPage();

    expect(
      screen.getByRole("status")
    ).toHaveTextContent(
      "Loading issue details..."
    );

    resolveRequest(makeDetails());

    expect(
      await screen.findByRole("heading", {
        name: "Fix authentication bug",
      })
    ).toBeInTheDocument();
  });

  it("renders issue title and repository metadata", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "Fix authentication bug",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText("Issue #42")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Open", {
        selector: ".issue-state",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Repository",
      })
    ).toBeInTheDocument();
  });

  it("renders the Markdown issue description", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Fix authentication bug",
    });

    const descriptionSection =
      screen.getByRole("heading", {
        name: "Description",
      }).closest("section");

    expect(
      within(descriptionSection).getByText(
        "login validation"
      )
    ).toHaveProperty("tagName", "STRONG");
  });

  it("renders GitHub comments", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Fix authentication bug",
    });

    expect(
      screen.getByRole("heading", {
        name: "Discussion (1)",
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText("developer123")
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "I can help with this issue."
      )
    ).toBeInTheDocument();
  });

  it("shows an empty comment state", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        comments: [],
        commentsPagination: {
          hasNextPage: false,
        },
      })
    );

    renderPage();

    expect(
      await screen.findByText(
        "No comments available."
      )
    ).toBeInTheDocument();
  });

  it("shows a link when more GitHub comments exist", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        commentsPagination: {
          hasNextPage: true,
        },
      })
    );

    renderPage();

    const link = await screen.findByRole("link", {
      name: "View all comments on GitHub",
    });

    expect(link).toHaveAttribute(
      "href",
      "https://github.com/openscout/demo/issues/42"
    );

    expect(link).toHaveAttribute(
      "target",
      "_blank"
    );
  });

  it("renders the rounded Contribution Fit Score", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Contribution Fit",
    });

    const score =
      document.querySelector(
        ".issue-fit-score"
      );

    expect(score).toHaveTextContent(
      "93"
    );

    expect(score).toHaveTextContent(
      "/ 100"
    );
  });

  it("renders the personalized fit explanation", async () => {
    renderPage();

    expect(
      await screen.findByText(
        "Your JavaScript experience matches this issue."
      )
    ).toBeInTheDocument();
  });

  it("supports a nested recommendation explanation", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        recommendation: {
          ...sampleDetails.recommendation,
          explanation: {
            recommendation: {
              message:
                "Your skills match the repository requirements.",
            },
          },
        },
      })
    );

    renderPage();

    expect(
      await screen.findByText(
        "Your skills match the repository requirements."
      )
    ).toBeInTheDocument();
  });

  it("renders scoring breakdown percentages", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Scoring breakdown",
    });

    const breakdown =
      document.querySelector(
        ".issue-fit-breakdown"
      );

    expect(breakdown).toHaveTextContent(
      "Language Match"
    );

    expect(breakdown).toHaveTextContent(
      "95%"
    );

    expect(breakdown).toHaveTextContent(
      "Skill Match"
    );

    expect(breakdown).toHaveTextContent(
      "90%"
    );

    expect(breakdown).toHaveTextContent(
      "Difficulty Match"
    );

    expect(breakdown).toHaveTextContent(
      "85%"
    );
  });

  it("supports nested breakdown score objects", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        recommendation: {
          ...sampleDetails.recommendation,
          breakdown: {
            languageMatch: {
              score: 91.6,
            },
          },
        },
      })
    );

    renderPage();

    await screen.findByRole("heading", {
      name: "Scoring breakdown",
    });

    expect(
      document.querySelector(
        ".issue-fit-breakdown"
      )
    ).toHaveTextContent("92%");
  });

  it("renders confidence, evidence, and difficulty", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Contribution Fit",
    });

    expect(
      screen.getByText(
        "Evidence coverage: 88%"
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Confidence: high"
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Difficulty: Beginner"
      )
    ).toBeInTheDocument();
  });

  it("handles missing scoring explanation and breakdown", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        recommendation: {
          fitScore: null,
          explanation: null,
          breakdown: null,
          evidenceCoverage: null,
          confidence: null,
          difficulty: null,
        },
      })
    );

    renderPage();

    await screen.findByRole("heading", {
      name: "Contribution Fit",
    });

    expect(
      screen.getByText(
        "Explanation unavailable for this issue."
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Scoring breakdown unavailable."
      )
    ).toBeInTheDocument();

    expect(
      document.querySelector(
        ".issue-fit-score"
      )
    ).toHaveTextContent("N/A");

    expect(
      screen.getByText(
        "Evidence coverage: Unavailable"
      )
    ).toBeInTheDocument();
  });

  it("handles missing personalized recommendations", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        recommendation: null,
      })
    );

    renderPage();

    expect(
      await screen.findByText(
        "Personalized fit analysis is unavailable."
      )
    ).toBeInTheDocument();
  });

  it("renders verified GitHub issue links safely", async () => {
    renderPage();

    const links =
      await screen.findAllByRole("link", {
        name: /Open Issue/,
      });

    expect(links).toHaveLength(1);
    expect(links[0].closest("header")).not.toBeNull();

    for (const link of links) {
      expect(link).toHaveAttribute(
        "href",
        "https://github.com/openscout/demo/issues/42"
      );

      expect(link).toHaveAttribute(
        "target",
        "_blank"
      );

      expect(link).toHaveAttribute(
        "rel",
        "noopener noreferrer"
      );
    }
  });

  it("rejects unverified external issue URLs", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        issue: {
          issueUrl:
            "https://example.com/openscout/demo/issues/42",
        },
      })
    );

    renderPage();

    expect(
      await screen.findByText(
        "Verified GitHub issue link unavailable."
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("link", {
        name: /Open Issue/,
      })
    ).not.toBeInTheDocument();
  });

  it("renders repository labels", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Repository",
    });

    expect(
      screen.getByText("bug")
    ).toBeInTheDocument();

    expect(
      screen.getByText("good first issue")
    ).toBeInTheDocument();
  });

  it("shows missing description and labels fallbacks", async () => {
    apiRequest.mockResolvedValue(
      makeDetails({
        issue: {
          description: "",
          labels: [],
        },
      })
    );

    renderPage();

    expect(
      await screen.findByText(
        "No description was provided."
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText("No labels")
    ).toBeInTheDocument();
  });

  it("displays API errors", async () => {
    apiRequest.mockRejectedValue(
      new Error(
        "GitHub API is temporarily unavailable"
      )
    );

    renderPage();

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "GitHub API is temporarily unavailable"
    );
  });

  it("retries after an API failure", async () => {
    apiRequest
      .mockRejectedValueOnce(
        new Error("Temporary failure")
      )
      .mockResolvedValueOnce(
        makeDetails()
      );

    const user = userEvent.setup();

    renderPage();

    await screen.findByRole("alert");

    await user.click(
      screen.getByRole("button", {
        name: "Try Again",
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: "Fix authentication bug",
      })
    ).toBeInTheDocument();

    expect(
      apiRequest
    ).toHaveBeenCalledTimes(2);
  });

  it("rejects malformed API responses", async () => {
    apiRequest.mockResolvedValue({
      success: true,
      issue: null,
    });

    renderPage();

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Invalid issue details response."
    );
  });

  it("navigates back to Discover when no history exists", async () => {
    const user = userEvent.setup();

    renderPage();

    await screen.findByRole("heading", {
      name: "Fix authentication bug",
    });

    await user.click(
      screen.getByRole("link", {
        name: /Back to Discover/,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: "Discover Dashboard",
      })
    ).toBeInTheDocument();
  });
});


describe("Issue details Intelli Analysis integration", () => {

    const analysisResponse = {
        analysisMethod: "deterministic-evidence-based",

        recommendation: {
            label: "Recommended with preparation"
        },

        suggestedApproach: {
            steps: []
        }
    };

    it("renders the Intelli Analysis button", async () => {
        renderPage();

        expect(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        ).toBeInTheDocument();
    });

    it("opening an issue does not trigger Intelli Analysis", async () => {
        renderPage();

        await screen.findByRole("button", {
            name: "Intelli Analysis"
        });

        expect(apiRequest).toHaveBeenCalledTimes(1);

        expect(apiRequest).toHaveBeenCalledWith(
            "/issues/openscout/demo/42?userId=test-user-123"
        );

        const analysisCalls =
            apiRequest.mock.calls.filter(
                ([path]) => path.endsWith("/analysis")
            );

        expect(analysisCalls).toHaveLength(0);
    });

    it("clicking the button sends the analysis POST request", async () => {
        apiRequest
            .mockResolvedValueOnce(makeDetails())
            .mockResolvedValueOnce(analysisResponse);

        const user = userEvent.setup();

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(apiRequest).toHaveBeenCalledTimes(2);

        expect(apiRequest).toHaveBeenLastCalledWith(
            "/issues/openscout/demo/42/analysis",
            expect.objectContaining({
                method: "POST",

                body: JSON.stringify({
                    userId: "test-user-123"
                }),

                signal: expect.any(AbortSignal)
            })
        );
    });

    it("displays successful analysis without removing Contribution Fit", async () => {
        apiRequest
            .mockResolvedValueOnce(makeDetails())
            .mockResolvedValueOnce(analysisResponse);

        const user = userEvent.setup();

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            await screen.findByText(
                "Intelli Analysis completed."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Contribution Fit"
            })
        ).toBeInTheDocument();

        expect(
            document.querySelector(".issue-fit-score")
        ).toHaveTextContent("93");
    });

    it("analysis failure does not remove issue details", async () => {
        apiRequest
            .mockResolvedValueOnce(makeDetails())
            .mockRejectedValueOnce(
                new Error("Analysis temporarily unavailable")
            );

        const user = userEvent.setup();

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Analysis temporarily unavailable"
        );

        expect(
            screen.getByRole("heading", {
                name: "Fix authentication bug"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Contribution Fit"
            })
        ).toBeInTheDocument();
    });

    it("retries analysis without refetching issue details", async () => {
        apiRequest
            .mockResolvedValueOnce(makeDetails())
            .mockRejectedValueOnce(
                new Error("Temporary failure")
            )
            .mockResolvedValueOnce(analysisResponse);

        const user = userEvent.setup();

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await user.click(
            await screen.findByRole("button", {
                name: "Retry Intelli Analysis"
            })
        );

        expect(
            await screen.findByText(
                "Intelli Analysis completed."
            )
        ).toBeInTheDocument();

        const analysisCalls =
            apiRequest.mock.calls.filter(
                ([path]) => path.endsWith("/analysis")
            );

        const issueCalls =
            apiRequest.mock.calls.filter(
                ([path]) => !path.endsWith("/analysis")
            );

        expect(analysisCalls).toHaveLength(2);

        expect(issueCalls).toHaveLength(1);
    });

    it("does not trigger analysis when issue details fail", async () => {
        apiRequest.mockRejectedValue(
            new Error("Unable to retrieve issue")
        );

        renderPage();

        await screen.findByRole("alert");

        expect(
            screen.queryByRole("button", {
                name: "Intelli Analysis"
            })
        ).not.toBeInTheDocument();

        expect(apiRequest).toHaveBeenCalledTimes(1);
    });

    it("cancels pending analysis when leaving the issue page", async () => {
        apiRequest
            .mockResolvedValueOnce(makeDetails())
            .mockImplementationOnce(
                () => new Promise(() => {})
            );

        const user = userEvent.setup();

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Intelli Analysis"
            })
        );

        const signal =
            apiRequest.mock.calls[1][1].signal;

        await user.click(
            screen.getByRole("link", {
        name: /Back to Discover/
            })
        );

        await screen.findByRole("heading", {
            name: "Discover Dashboard"
        });

        expect(signal.aborted).toBe(true);
    });
});



describe("Issue details contribution tracking", () => {

    it("renders Track Issue alongside existing actions", async () => {
        renderPage();

        expect(
            await screen.findByRole("button", {
                name: "Track Issue"
            })
        ).toBeEnabled();

        expect(
            screen.getByRole("link", {
                name: /Open Issue/
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Contribution Fit"
            })
        ).toBeInTheDocument();
    });

    it("tracks the issue as interested by default", async () => {
        const user = userEvent.setup();

        const trackContribution = vi.fn()
            .mockResolvedValue(undefined);

        useContributions.mockReturnValue({
            ...useContributions(),
            trackContribution
        });

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Track Issue"
            })
        );

        expect(trackContribution).toHaveBeenCalledTimes(1);

        expect(trackContribution).toHaveBeenCalledWith({
            github_issue_id: "101",
            repository_full_name: "openscout/demo",
            issue_number: 42,
            issue_title: "Fix authentication bug",
            issue_url:
                "https://github.com/openscout/demo/issues/42",
            status: "interested"
        });
    });

    it("disables tracking for an already tracked issue", async () => {
        useContributions.mockReturnValue({
            ...useContributions(),
            isTracked: vi.fn().mockReturnValue(true)
        });

        renderPage();

        expect(
            await screen.findByRole("button", {
                name: "Tracked"
            })
        ).toBeDisabled();
    });

    it("disables repeated submissions while tracking", async () => {
        useContributions.mockReturnValue({
            ...useContributions(),
            isTracking: vi.fn().mockReturnValue(true)
        });

        renderPage();

        expect(
            await screen.findByRole("button", {
                name: "Tracking..."
            })
        ).toBeDisabled();
    });

    it("displays tracking failures without removing Contribution Fit", async () => {
        const user = userEvent.setup();

        useContributions.mockReturnValue({
            ...useContributions(),
            trackContribution: vi.fn().mockRejectedValue(
                new Error("Unable to track issue.")
            )
        });

        renderPage();

        await user.click(
            await screen.findByRole("button", {
                name: "Track Issue"
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to track issue.");

        expect(
            screen.getByRole("button", {
                name: "Try Again"
            })
        ).toBeEnabled();

        expect(
            screen.getByRole("heading", {
                name: "Contribution Fit"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        ).toBeInTheDocument();
    });

    it("does not offer tracking for unverified issue URLs", async () => {
        apiRequest.mockResolvedValue(
            makeDetails({
                issue: {
                    issueUrl: "https://example.com/issue/42"
                }
            })
        );

        renderPage();

        await screen.findByText(
            "Verified GitHub issue link unavailable."
        );

        expect(
            screen.queryByRole("button", {
                name: "Track Issue"
            })
        ).not.toBeInTheDocument();
    });
});