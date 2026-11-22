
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

vi.mock("../services/api.js", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("../clientId.js", () => ({
  getClientId: vi.fn(),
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

    expect(links).toHaveLength(2);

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
      screen.getByRole("button", {
        name: /Back/,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: "Discover Dashboard",
      })
    ).toBeInTheDocument();
  });
});
