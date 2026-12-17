import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import DiscoverPage from "../pages/DiscoverPage.jsx";
import { fetchRecommendations } from "../services/recommendationApi.js";
import { searchGitHubIssues } from "../services/searchApi.js";

vi.mock("../services/recommendationApi.js", () => ({ fetchRecommendations: vi.fn() }));
vi.mock("../services/searchApi.js", () => ({ searchGitHubIssues: vi.fn() }));

vi.mock("../components/TrackIssueButton.jsx", () => ({
    default: () => null
}));

function makeIssue(id) {
    return {
        issue: {
            id,
            number: id,
            title: `Test issue ${id}`,
            repositoryName: "open-source/demo",
            description: "Test issue description",
            issueUrl: `https://github.com/open-source/demo/issues/${id}`,
            labels: [],
            updatedAt: "2026-01-15T10:00:00Z"
        },
        fitScore: 90,
        difficulty: "Beginner",
        confidence: "high",
        evidenceCoverage: 85
    };
}

function recommendationResponse({
    items = [makeIssue(1)],
    page = 1,
    hasNextPage = false
} = {}) {
    return {
        success: true,
        items,
        pagination: {
            page,
            limit: 10,
            returned: items.length,
            hasNextPage
        }
    };
}

function renderPage() {
    return render(
        <MemoryRouter>
            <DiscoverPage />
        </MemoryRouter>
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    fetchRecommendations.mockResolvedValue(
        recommendationResponse()
    );

    searchGitHubIssues.mockResolvedValue({
        success: true,
        items: [],
        pagination: {
            page: 1,
            hasNextPage: false
        }
    });
});

describe("OpenScout DiscoverPage", () => {
    it("renders the Discover heading and profile link", async () => {
        renderPage();

        expect(
            screen.getByRole("heading", {
                name: "Discover Your Next Contribution"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "My Profile"
            })
        ).toHaveAttribute("href", "/profile");

        await screen.findByText("Test issue 1");
    });

    it("loads recommendations automatically", async () => {
        renderPage();

        await screen.findByText("Test issue 1");

        expect(fetchRecommendations).toHaveBeenCalledWith(
            1,
            10
        );
    });

    it("renders recommended issue cards", async () => {
        renderPage();

        expect(
            await screen.findByText("Test issue 1")
        ).toBeInTheDocument();

        expect(
            screen.getByText("90% Fit")
        ).toBeInTheDocument();

        expect(
            screen.getByText("1 recommendation displayed")
        ).toBeInTheDocument();
    });

    it("shows a loading indicator while fetching", async () => {
        let resolveRequest;

        fetchRecommendations.mockImplementation(
            () => new Promise(resolve => {
                resolveRequest = resolve;
            })
        );

        renderPage();

        expect(
            screen.getByRole("status", {
                name: "Finding your best matches"
            })
        ).toBeInTheDocument();

        resolveRequest(recommendationResponse());

        await screen.findByText("Test issue 1");
    });

    it("shows an empty state when no recommendations exist", async () => {
        fetchRecommendations.mockResolvedValue(
            recommendationResponse({
                items: []
            })
        );

        renderPage();

        expect(
            await screen.findByText("No recommendations found")
        ).toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "Update Profile"
            })
        ).toHaveAttribute("href", "/profile");
    });

    it("displays recommendation API errors", async () => {
        fetchRecommendations.mockRejectedValue(
            new Error("Recommendations unavailable")
        );

        renderPage();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Recommendations unavailable"
        );
    });

    it("retries after a recommendation failure", async () => {
        fetchRecommendations
            .mockRejectedValueOnce(
                new Error("Temporary failure")
            )
            .mockResolvedValueOnce(
                recommendationResponse()
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByRole("alert");

        await user.click(
            screen.getByRole("button", {
                name: "Try Again"
            })
        );

        await screen.findByText("Test issue 1");

        expect(fetchRecommendations).toHaveBeenCalledTimes(2);
    });

    it("refreshes recommendations", async () => {
        fetchRecommendations
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(1)]
                })
            )
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(2)]
                })
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Refresh"
            })
        );

        expect(
            await screen.findByText("Test issue 2")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Test issue 1")
        ).not.toBeInTheDocument();
    });

    it("loads additional recommendation pages", async () => {
        fetchRecommendations
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(1)],
                    page: 1,
                    hasNextPage: true
                })
            )
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(2)],
                    page: 2,
                    hasNextPage: false
                })
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Load More Issues"
            })
        );

        await screen.findByText("Test issue 2");

        expect(
            screen.getByText("Test issue 1")
        ).toBeInTheDocument();

        expect(fetchRecommendations).toHaveBeenLastCalledWith(
            2,
            10
        );
    });

    it("removes duplicate issues across pages", async () => {
        fetchRecommendations
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(1)],
                    hasNextPage: true
                })
            )
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [
                        makeIssue(1),
                        makeIssue(2)
                    ],
                    page: 2
                })
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Load More Issues"
            })
        );

        await screen.findByText("Test issue 2");

        expect(
            screen.getAllByText("Test issue 1")
        ).toHaveLength(1);

        expect(
            screen.getByText("2 recommendations displayed")
        ).toBeInTheDocument();
    });

    it("displays errors when loading more fails", async () => {
        fetchRecommendations
            .mockResolvedValueOnce(
                recommendationResponse({
                    hasNextPage: true
                })
            )
            .mockRejectedValueOnce(
                new Error("Could not load page 2")
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Load More Issues"
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Could not load page 2");
    });

    it("retries a failed Load More request", async () => {
        fetchRecommendations
            .mockResolvedValueOnce(
                recommendationResponse({
                    hasNextPage: true
                })
            )
            .mockRejectedValueOnce(
                new Error("Temporary pagination error")
            )
            .mockResolvedValueOnce(
                recommendationResponse({
                    items: [makeIssue(2)],
                    page: 2
                })
            );

        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Load More Issues"
            })
        );

        const alert = await screen.findByRole("alert");

        await user.click(
            alert.querySelector("button")
        );

        await screen.findByText("Test issue 2");

        expect(fetchRecommendations).toHaveBeenCalledTimes(3);
    });

    it("rejects malformed recommendation responses", async () => {
        fetchRecommendations.mockResolvedValue({
            success: true,
            items: null
        });

        renderPage();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Invalid recommendation response"
        );
    });

    it("hides recommendations while search is active", async () => {
        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Search Issues"
            })
        );

        await waitFor(() => {
            expect(
                screen.queryByRole("heading", {
                    name: "Recommended for You"
                })
            ).not.toBeInTheDocument();
        });

        expect(
            screen.getByRole("heading", {
                name: "Search Results"
            })
        ).toBeInTheDocument();
    });

    it("restores recommendations after clearing search", async () => {
        const user = userEvent.setup();
        renderPage();

        await screen.findByText("Test issue 1");

        await user.click(
            screen.getByRole("button", {
                name: "Search Issues"
            })
        );

        await screen.findByRole("heading", {
            name: "Search Results"
        });

        await user.click(
            screen.getByRole("button", {
                name: "Clear Search"
            })
        );

        expect(
            screen.getByRole("heading", {
                name: "Recommended for You"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Test issue 1")
        ).toBeInTheDocument();
    });
});
