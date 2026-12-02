import {
    describe,
    expect,
    it
} from "vitest";

import {
    fireEvent,
    render,
    screen,
    within
} from "@testing-library/react";

import IntelliAnalysisReport from
    "../components/IntelliAnalysisReport.jsx";

const sampleReport = {
    reportVersion: "1.0",

    analysisMethod: "deterministic-evidence-based",

    assessmentStatus: "available",

    skillAnalysis: {
        summary: {
            matched: 2,
            partiallyMatched: 1,
            missing: 1
        },

        matchedSkills: [
            {
                skill: "JavaScript",
                reason: "Listed in your profile."
            },
            {
                skill: "CSS",
                reason: "Exact profile match."
            }
        ],

        partiallyMatchedSkills: [
            {
                skill: "Responsive Design",
                reason: "Related CSS experience."
            }
        ],

        missingSkills: [
            {
                skill: "Accessibility",
                knowledgeStatus: "unknown",
                reason: "Not listed in your profile."
            }
        ]
    },

    difficultyAnalysis: {
        level: "Intermediate",

        reasons: [
            "Responsive layout changes",
            "Interactive behavior"
        ],

        developerComparison: {
            experienceLevel: "Beginner"
        },

        technicalChallenges: {
            implementation: {
                status: "signals-detected",
                count: 1,

                items: [
                    {
                        title: "Responsive layout implementation",
                        explanation: "Test multiple screen sizes."
                    }
                ]
            }
        }
    },

    relevantFiles: {
        verifiedFiles: [
            {
                path: "css/style.css",
                reason: "Explicit issue reference."
            }
        ],

        inferredFiles: [
            {
                path: "tests/layout.test.js",
                reason: "Potential layout testing candidate."
            }
        ]
    },

    learningGaps: {
        items: [
            {
                skill: "Accessibility",
                priority: "essential",
                guidance: "Review keyboard navigation."
            }
        ]
    },

    suggestedApproach: {
        steps: [
            {
                title: "Understand requirements",
                description: "Read the issue carefully."
            },
            {
                title: "Implement changes",
                description: "Modify relevant source files."
            },
            {
                title: "Validate implementation",
                description: "Run the project tests."
            }
        ]
    },

    recommendation: {
        status: "recommended-with-preparation",

        label: "Recommended with preparation",

        explanation:
            "Review the identified learning requirements."
    },

    limitations: [
        "Repository file contents have not been inspected."
    ]
};

function renderReport(report = sampleReport) {
    return render(
        <IntelliAnalysisReport report={report} />
    );
}

function getSection(name) {
    const tabMap = {
        "Personalized skill assessment": "Skills",
        "Relevant repository files": "Files",
        "Likely technical challenges": "Challenges",
        "Suggested contribution approach": "Action Plan",
        "Learning gaps and preparation": "Action Plan"
    };

    if (tabMap[name]) {
        fireEvent.click(
            screen.getByRole("button", {
                name: tabMap[name],
                exact: true
            })
        );
    }

    if (name === "Estimated difficulty") {
        fireEvent.click(
            screen.getByText("View difficulty evidence")
        );
    }

    return screen.getByRole("heading", {
        name,
        level: 3
    }).closest("section");
}

describe("IntelliAnalysisReport", () => {
    it("renders the dedicated report", () => {
        renderReport();

        expect(
            screen.getByRole("heading", {
                name: "Intelli Analysis Report"
            })
        ).toBeInTheDocument();
    });

    it("identifies the rule-based analysis method", () => {
        renderReport();

        expect(
            screen.getByText("Rule-based analysis")
        ).toBeInTheDocument();

        expect(
            screen.getByText(/not a generative AI assessment/)
        ).toBeInTheDocument();
    });

    it("renders matched skills", () => {
        renderReport();

        const section = getSection(
            "Personalized skill assessment"
        );

        expect(
            within(section).getByText("JavaScript")
        ).toBeInTheDocument();

        expect(
            within(section).getByText("CSS")
        ).toBeInTheDocument();
    });

    it("renders partially matched skills", () => {
        renderReport();

        const section = getSection(
            "Personalized skill assessment"
        );

        expect(
            within(section).getByText("Responsive Design")
        ).toBeInTheDocument();
    });

    it("does not treat unlisted skills as confirmed gaps", () => {
        renderReport();

        expect(
            screen.getByText(
                /not necessarily a skill you do not know/
            )
        ).toBeInTheDocument();
    });

    it("renders difficulty and supporting reasons", () => {
        renderReport();

        const section = getSection(
            "Estimated difficulty"
        );

        expect(
            within(section).getByText("Intermediate")
        ).toBeInTheDocument();

        expect(
            within(section).getByText(
                "Responsive layout changes"
            )
        ).toBeInTheDocument();
    });

    it("renders verified files separately", () => {
        renderReport();

        getSection("Relevant repository files");

        const group = screen.getByRole("heading", {
            name: "Verified file references"
        }).parentElement;

        expect(
            within(group).getByText("css/style.css")
        ).toBeInTheDocument();

        expect(
            within(group).queryByText("tests/layout.test.js")
        ).not.toBeInTheDocument();
    });

    it("renders inferred files separately", () => {
        renderReport();

        getSection("Relevant repository files");

        const group = screen.getByRole("heading", {
            name: "Inferred file suggestions"
        }).parentElement;

        expect(
            within(group).getByText("tests/layout.test.js")
        ).toBeInTheDocument();

        expect(
            within(group).queryByText("css/style.css")
        ).not.toBeInTheDocument();
    });

    it("explains that inferred files are not confirmed targets", () => {
        renderReport();

        expect(
            screen.getByText(
                /not confirmed modification targets/
            )
        ).toBeInTheDocument();
    });

    it("renders personalized preparation guidance", () => {
        renderReport();

        const section = getSection(
            "Learning gaps and preparation"
        );

        expect(
            within(section).getByText(
                "Review keyboard navigation."
            )
        ).toBeInTheDocument();
    });

    it("renders likely technical challenges", () => {
        renderReport();

        const section = getSection(
            "Likely technical challenges"
        );

        expect(
            within(section).getByText(
                "Responsive layout implementation"
            )
        ).toBeInTheDocument();
    });

    it("renders contribution steps in order", () => {
        renderReport();

        const section = getSection(
            "Suggested contribution approach"
        );

        const steps = section.querySelectorAll(
            ".iar-steps > li"
        );

        expect(steps).toHaveLength(3);

        expect(steps[0]).toHaveTextContent(
            "Understand requirements"
        );

        expect(steps[1]).toHaveTextContent(
            "Implement changes"
        );

        expect(steps[2]).toHaveTextContent(
            "Validate implementation"
        );
    });

    it("renders the final personalized recommendation", () => {
        renderReport();
        fireEvent.click(screen.getByText("View recommendation evidence"));

        expect(
            screen.getByRole("heading", {
                name: "Recommended with preparation",
                level: 4
            })
        ).toBeInTheDocument();
    });

    it("does not expose unnecessary analysis limitations", () => {
        renderReport();

        expect(
            screen.queryByText(
                "Repository file contents have not been inspected."
            )
        ).not.toBeInTheDocument();

        expect(
            screen.queryByText("Supporting report information")
        ).not.toBeInTheDocument();
    });

    it("does not present a negative suitability verdict when evidence is insufficient", () => {
        renderReport({
            ...sampleReport,

            skillAnalysis: {
                assessmentStatus: "insufficient-evidence"
            },

            recommendation: {
                status: "not-recommended",
                label: "Not recommended currently"
            }
        });

        expect(
            screen.getByRole("heading", {
                name: "Further assessment needed"
            })
        ).toBeVisible();

        expect(
            screen.queryByRole("heading", {
                name: "Not recommended currently"
            })
        ).not.toBeInTheDocument();
    });

    it("does not display internal report metadata", () => {
        renderReport({
            ...sampleReport,

            reportVersion: "1.0.0",

            evidence: {
                cacheStatus: "HIT",
                repositoryTreeAvailable: true
            }
        });

        expect(
            screen.queryByText("Supporting report information")
        ).not.toBeInTheDocument();

        expect(
            screen.queryByText(/Report version:/i)
        ).not.toBeInTheDocument();
    });

    it("handles insufficient evidence", () => {
        renderReport({
            assessmentStatus: "insufficient-evidence",

            recommendation: {
                status: "insufficient-evidence",
                label: "Insufficient evidence"
            }
        });

        expect(
            screen.getByText(
                /not sufficient for a reliable personalized assessment/
            )
        ).toBeInTheDocument();
    });

    it("handles missing optional report sections", () => {
        renderReport({
            recommendation: {
                label: "Recommended with preparation"
            }
        });

        expect(
            screen.getByRole("heading", {
                name: "Intelli Analysis Report"
            })
        ).toBeInTheDocument();

        expect(
            screen.getAllByText(/unavailable|could not|no repository/i)
                .length
        ).toBeGreaterThan(0);
    });

    it("does not render when no report exists", () => {
        const { container } = render(
            <IntelliAnalysisReport report={null} />
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("rejects array reports", () => {
        const { container } = render(
            <IntelliAnalysisReport report={[]} />
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("renders issue evidence as safe text", () => {
        renderReport({
            difficultyAnalysis: {
                reasons: [
                    "<script>alert('unsafe')</script>"
                ]
            }
        });

        expect(
            screen.getByText(
                "<script>alert('unsafe')</script>"
            )
        ).toBeInTheDocument();

        expect(
            document.querySelector("script")
        ).toBeNull();
    });

    it("keeps the report independent of Contribution Fit", () => {
        renderReport();

        expect(
            screen.getByText(
                /independent of the Contribution Fit Score/
            )
        ).toBeInTheDocument();
    });
});

describe("Compact Intelli Analysis report", () => {
    it("displays Overview by default", () => {
        renderReport();

        expect(
            screen.getByRole("button", { name: "Overview" })
        ).toHaveAttribute("aria-pressed", "true");

        expect(
            screen.getByText("Your experience")
        ).toBeVisible();

        expect(
            screen.getByText("Personalized skill assessment")
        ).not.toBeVisible();
    });

    it("switches to the Skills tab", () => {
        renderReport();

        fireEvent.click(
            screen.getByRole("button", { name: "Skills" })
        );

        expect(
            screen.getByRole("button", { name: "Skills" })
        ).toHaveAttribute("aria-pressed", "true");

        expect(
            screen.getByRole("heading", {
                name: "Personalized skill assessment"
            })
        ).toBeVisible();

        expect(
            screen.getByText("Your experience")
        ).not.toBeVisible();
    });

    it("switches between Files and Action Plan", () => {
        renderReport();

        fireEvent.click(
            screen.getByRole("button", { name: "Files" })
        );

        expect(
            screen.getByText("css/style.css")
        ).toBeVisible();

        fireEvent.click(
            screen.getByRole("button", { name: "Action Plan" })
        );

        expect(
            screen.getByText("css/style.css")
        ).not.toBeVisible();

        expect(
            screen.getByText("Understand requirements")
        ).toBeVisible();
    });

    it("keeps supporting evidence collapsed initially", () => {
        renderReport();

        const details = screen.getByText(
            "View difficulty evidence"
        ).closest("details");

        expect(details).not.toHaveAttribute("open");

        fireEvent.click(
            screen.getByText("View difficulty evidence")
        );

        expect(details).toHaveAttribute("open");
    });

    it("consolidates insufficient skill evidence", () => {
        renderReport({
            ...sampleReport,
            skillAnalysis: {
                assessmentStatus: "insufficient-evidence",
                summary: {
                    totalRequiredSkills: 0,
                    matchedCount: 0,
                    missingCount: 0
                }
            }
        });

        expect(
            screen.getByText("Further assessment needed")
        ).toBeVisible();

        fireEvent.click(
            screen.getByRole("button", { name: "Skills" })
        );

        expect(
            screen.getByText(
                /No reliable technical skill requirements/
            )
        ).toBeVisible();

        expect(
            screen.queryByText("Matched Count")
        ).not.toBeInTheDocument();
    });

    it("does not expose internal roadmap identifiers", () => {
        renderReport({
            ...sampleReport,
            suggestedApproach: {
                steps: [
                    {
                        id: "internal-step-identifier",
                        order: 1,
                        title: "Inspect repository"
                    }
                ]
            }
        });

        fireEvent.click(
            screen.getByRole("button", { name: "Action Plan" })
        );

        expect(
            screen.getByText("Inspect repository")
        ).toBeVisible();

        expect(
            screen.queryByText("internal-step-identifier")
        ).not.toBeInTheDocument();
    });
});
