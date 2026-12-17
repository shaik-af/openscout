import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import SearchPanel from "../components/SearchPanel.jsx";
import { searchGitHubIssues } from "../services/searchApi.js";


vi.mock("../components/TrackIssueButton.jsx", () => ({
    default: () => null
}));

vi.mock("../services/searchApi.js", () => ({
    searchGitHubIssues: vi.fn()
}));

const sampleIssue = {
    issue: {
        id: 101,
        number: 42,
        title: "Fix JavaScript authentication bug",
        description: "Improve login validation.",
        repositoryName: "open-source/demo",
        labels: ["bug"],
        updatedAt: "2026-01-15T10:00:00Z"
    },
    fitScore: 92,
    difficulty: "Beginner",
    confidence: "high",
    evidenceCoverage: 85
};

function searchResponse({
    items = [sampleIssue],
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

function renderPanel(onSearchChange = vi.fn()) {
    return render(
        <MemoryRouter>
            <SearchPanel onSearchChange={onSearchChange} />
        </MemoryRouter>
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    searchGitHubIssues.mockResolvedValue(searchResponse());
});

describe("OpenScout SearchPanel", () => {
    it("renders search inputs and filters", () => {
        renderPanel();

        expect(screen.getByRole("heading", {
            name: "Explore GitHub Issues"
        })).toBeInTheDocument();

        expect(screen.getByRole("textbox", {
            name: "Search keywords"
        })).toBeInTheDocument();

        expect(screen.getByRole("combobox", {
            name: "Programming language"
        })).toBeInTheDocument();

        expect(screen.getByRole("combobox", {
            name: "Difficulty"
        })).toBeInTheDocument();

        expect(screen.getByRole("textbox", {
            name: "GitHub label"
        })).toBeInTheDocument();

        expect(screen.getByRole("combobox", {
            name: "Sort results"
        })).toBeInTheDocument();
    });

    it("does not search automatically on initial render", () => {
        renderPanel();

        expect(searchGitHubIssues).not.toHaveBeenCalled();
        expect(screen.queryByText("Search Results")).not.toBeInTheDocument();
    });

    it("submits search keywords", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.type(
            screen.getByRole("textbox", { name: "Search keywords" }),
            "authentication"
        );

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        await waitFor(() => {
            expect(searchGitHubIssues).toHaveBeenCalledWith(
                expect.objectContaining({
                    q: "authentication",
                    page: 1
                })
            );
        });
    });

    it("submits language and difficulty filters", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.selectOptions(
            screen.getByRole("combobox", { name: "Programming language" }),
            "Python"
        );

        await user.selectOptions(
            screen.getByRole("combobox", { name: "Difficulty" }),
            "Beginner"
        );

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(searchGitHubIssues).toHaveBeenCalledWith(
            expect.objectContaining({
                language: "Python",
                difficulty: "Beginner"
            })
        );
    });

    it("submits label and sorting filters", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.type(
            screen.getByRole("textbox", { name: "GitHub label" }),
            "good first issue"
        );

        await user.selectOptions(
            screen.getByRole("combobox", { name: "Sort results" }),
            "freshness"
        );

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(searchGitHubIssues).toHaveBeenCalledWith(
            expect.objectContaining({
                label: "good first issue",
                sort: "freshness"
            })
        );
    });

    it("renders returned issue cards", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(
            await screen.findByText("Fix JavaScript authentication bug")
        ).toBeInTheDocument();

        expect(screen.getByText("92% Fit")).toBeInTheDocument();
    });

    it("shows an empty state when no issues match", async () => {
        searchGitHubIssues.mockResolvedValue(
            searchResponse({ items: [] })
        );

        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(
            await screen.findByText("No matching issues on this page")
        ).toBeInTheDocument();
    });

    it("displays an API error", async () => {
        searchGitHubIssues.mockRejectedValue(
            new Error("GitHub is temporarily unavailable")
        );

        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("GitHub is temporarily unavailable");
    });

    it("retries a failed search with the same filters", async () => {
        searchGitHubIssues
            .mockRejectedValueOnce(new Error("Temporary error"))
            .mockResolvedValueOnce(searchResponse());

        const user = userEvent.setup();
        renderPanel();

        await user.type(
            screen.getByRole("textbox", { name: "Search keywords" }),
            "authentication"
        );

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        await screen.findByRole("alert");

        await user.click(
            screen.getByRole("button", { name: "Try Again" })
        );

        await screen.findByText("Fix JavaScript authentication bug");

        expect(searchGitHubIssues).toHaveBeenCalledTimes(2);

        expect(searchGitHubIssues).toHaveBeenLastCalledWith(
            expect.objectContaining({
                q: "authentication",
                page: 1
            })
        );
    });

    it("navigates to the next and previous result pages", async () => {
        searchGitHubIssues
            .mockResolvedValueOnce(
                searchResponse({ page: 1, hasNextPage: true })
            )
            .mockResolvedValueOnce(
                searchResponse({ page: 2, hasNextPage: false })
            )
            .mockResolvedValueOnce(
                searchResponse({ page: 1, hasNextPage: true })
            );

        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        await screen.findByText(/GitHub search page 1/);

        await user.click(
            screen.getByRole("button", { name: "Next" })
        );

        await screen.findByText(/GitHub search page 2/);

        expect(searchGitHubIssues).toHaveBeenLastCalledWith(
            expect.objectContaining({ page: 2 })
        );

        await user.click(
            screen.getByRole("button", { name: "Previous" })
        );

        await screen.findByText(/GitHub search page 1/);

        expect(searchGitHubIssues).toHaveBeenLastCalledWith(
            expect.objectContaining({ page: 1 })
        );
    });

    it("disables pagination buttons when no other pages exist", async () => {
        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        await screen.findByText(/GitHub search page 1/);

        expect(
            screen.getByRole("button", { name: "Previous" })
        ).toBeDisabled();

        expect(
            screen.getByRole("button", { name: "Next" })
        ).toBeDisabled();
    });

    it("clears search results and resets filters", async () => {
        const user = userEvent.setup();
        const onSearchChange = vi.fn();

        renderPanel(onSearchChange);

        await user.type(
            screen.getByRole("textbox", { name: "Search keywords" }),
            "authentication"
        );

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        await screen.findByText("Fix JavaScript authentication bug");

        await user.click(
            screen.getByRole("button", { name: "Clear Search" })
        );

        expect(
            screen.queryByText("Search Results")
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("textbox", { name: "Search keywords" })
        ).toHaveValue("");

        expect(onSearchChange).toHaveBeenLastCalledWith(false);
    });

    it("notifies the parent when searching begins", async () => {
        const user = userEvent.setup();
        const onSearchChange = vi.fn();

        renderPanel(onSearchChange);

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(onSearchChange).toHaveBeenCalledWith(true);
    });

    it("shows loading state while the request is pending", async () => {
        let resolveSearch;

        searchGitHubIssues.mockImplementation(
            () => new Promise(resolve => {
                resolveSearch = resolve;
            })
        );

        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(
            screen.getByRole("status", {
                name: "Searching GitHub issues"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", { name: "Searching..." })
        ).toBeDisabled();

        resolveSearch(searchResponse());

        expect(
            await screen.findByText("Fix JavaScript authentication bug")
        ).toBeInTheDocument();
    });

    it("rejects malformed API responses", async () => {
        searchGitHubIssues.mockResolvedValue({
            success: true,
            items: null
        });

        const user = userEvent.setup();
        renderPanel();

        await user.click(
            screen.getByRole("button", { name: "Search Issues" })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Invalid search response");
    });
});
