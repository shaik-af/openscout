import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import IssueCard from "../components/IssueCard.jsx";


vi.mock("../components/TrackIssueButton.jsx", () => ({
    default: () => null
}));

const sampleRecommendation = {
    issue: {
        id: 101,
        number: 42,
        title: "Fix JavaScript authentication bug",
        description: "Improve the login validation logic.",
        repositoryName: "open-source/demo",
        labels: ["bug", "good first issue", "JavaScript"],
        updatedAt: "2026-01-15T10:00:00Z"
    },
    fitScore: 92.6,
    difficulty: "Beginner",
    confidence: "high",
    evidenceCoverage: 85.4
};

function renderCard(recommendation = sampleRecommendation) {
    return render(
        <MemoryRouter>
            <IssueCard recommendation={recommendation} />
        </MemoryRouter>
    );
}

describe("OpenScout IssueCard", () => {
    it("renders the issue title and repository", () => {
        renderCard();

        expect(
            screen.getByText("Fix JavaScript authentication bug")
        ).toBeInTheDocument();

        expect(
            screen.getByText("open-source/demo")
        ).toBeInTheDocument();
    });

    it("displays the rounded contribution fit score", () => {
        renderCard();

        expect(screen.getByText("93% Fit")).toBeInTheDocument();

        expect(
            screen.getByLabelText("Contribution fit score: 93 percent")
        ).toBeInTheDocument();
    });

    it("displays difficulty and confidence", () => {
        renderCard();

        expect(
            screen.getByText("Difficulty: Beginner")
        ).toBeInTheDocument();

        expect(
            screen.getByText("High confidence · 85% evidence")
        ).toBeInTheDocument();
    });

    it("renders the issue description", () => {
        renderCard();

        expect(
            screen.getByText("Improve the login validation logic.")
        ).toBeInTheDocument();
    });

    it("renders issue labels", () => {
        renderCard();

        const labels = screen.getByLabelText("Issue labels");

        expect(within(labels).getByText("bug")).toBeInTheDocument();
        expect(
            within(labels).getByText("good first issue")
        ).toBeInTheDocument();
        expect(
            within(labels).getByText("JavaScript")
        ).toBeInTheDocument();
    });

    it("limits visible labels to three", () => {
        renderCard({
            ...sampleRecommendation,
            issue: {
                ...sampleRecommendation.issue,
                labels: ["bug", "help wanted", "JavaScript", "docs", "easy"]
            }
        });

        const labels = screen.getByLabelText("Issue labels");

        expect(within(labels).getByText("bug")).toBeInTheDocument();
        expect(within(labels).getByText("+2")).toBeInTheDocument();
        expect(within(labels).queryByText("docs")).not.toBeInTheDocument();
        expect(within(labels).queryByText("easy")).not.toBeInTheDocument();
    });

    it("links the title to the issue details page", () => {
        renderCard();

        const titleLink = screen.getByRole("link", {
            name: "Fix JavaScript authentication bug"
        });

        expect(titleLink).toHaveAttribute(
            "href",
            "/issues/open-source/demo/42"
        );
    });

    it("links View Details to the correct issue", () => {
        renderCard();

        const detailsLink = screen.getByRole("link", {
            name: /view details/i
        });

        expect(detailsLink).toHaveAttribute(
            "href",
            "/issues/open-source/demo/42"
        );
    });

    it("handles missing issue metadata safely", () => {
        renderCard({
            issue: {},
            fitScore: null,
            difficulty: null,
            confidence: null,
            evidenceCoverage: null
        });

        expect(
            screen.getByText("Unknown repository")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Untitled issue")
        ).toBeInTheDocument();

        expect(
            screen.getByText("No description available.")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Fit unavailable")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Difficulty: Unknown")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Updated: Unknown")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Details unavailable")
        ).toBeInTheDocument();
    });

    it("does not create navigation links for invalid issue numbers", () => {
        renderCard({
            ...sampleRecommendation,
            issue: {
                ...sampleRecommendation.issue,
                number: 0
            }
        });

        expect(
            screen.queryByRole("link")
        ).not.toBeInTheDocument();

        expect(
            screen.getByText("Details unavailable")
        ).toBeInTheDocument();
    });

    it("handles invalid update dates", () => {
        renderCard({
            ...sampleRecommendation,
            issue: {
                ...sampleRecommendation.issue,
                updatedAt: "invalid-date"
            }
        });

        expect(
            screen.getByText("Updated: Unknown")
        ).toBeInTheDocument();
    });

    it("supports GitHub label objects", () => {
        renderCard({
            ...sampleRecommendation,
            issue: {
                ...sampleRecommendation.issue,
                labels: [
                    { name: "bug" },
                    { name: "documentation" }
                ]
            }
        });

        expect(screen.getByText("bug")).toBeInTheDocument();
        expect(
            screen.getByText("documentation")
        ).toBeInTheDocument();
    });
});
