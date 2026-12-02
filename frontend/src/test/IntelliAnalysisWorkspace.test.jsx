import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    render,
    screen,
    fireEvent,
    cleanup,
    waitFor
} from "@testing-library/react";

import IntelliAnalysisWorkspace from
    "../components/IntelliAnalysisWorkspace.jsx";

import {
    buildContributionPlan,
    createProgressKey,
    safeGitHubUrl
} from "../services/contributionWorkspace.js";

vi.mock("../clientId.js", () => ({
    getClientId: () => "workspace-test-user"
}));

function createReport() {
    return {
        assessmentStatus: "available",

        issue: {
            number: 42,
            title: "Fix layout behavior",
            url:
                "https://github.com/example/project/issues/42"
        },

        repository: {
            fullName: "example/project"
        },

        profile: {
            experienceLevel: "Beginner"
        },

        recommendation: {
            status: "recommended",

            label: "Recommended",

            explanation:
                "Your CSS skills match the issue.",

            availability: {
                blockers: []
            }
        },

        skillAnalysis: {
            assessmentStatus: "available",

            matchedSkills: [
                {
                    skill: "CSS",
                    reason: "Listed in profile."
                }
            ]
        },

        difficultyAnalysis: {
            difficulty: "Beginner",

            evidenceAssessment: {
                status: "available",
                confidence: "moderate"
            },

            reasons: [
                "Localized layout changes."
            ]
        },

        limitations: [
            "Source contents were not inspected."
        ],

        workspace: {
            version: "1.0",

            effort: {
                status: "estimated",

                minHours: 1,
                maxHours: 3,

                weeklyHours: 7,

                minWeeklyPercentage: 14,
                maxWeeklyPercentage: 43,

                availabilityStatus: "fits",

                factors: [
                    "Beginner planning range."
                ]
            },

            navigation: {
                repositoryUrl:
                    "https://github.com/example/project",

                targets: [
                    {
                        path: "src/style.css",

                        relevance: "explicit",

                        verified: true,

                        reason:
                            "Referenced in the issue.",

                        url:
                            "https://github.com/example/project/blob/main/src/style.css"
                    }
                ]
            },

            preparation: {
                matched: ["CSS"],

                partial: ["Responsive Design"],

                unlisted: ["HTML"],

                confirmedGaps: [],

                challenges: [
                    "Avoid layout regressions"
                ]
            },

            investigation: {
                prompts: [
                    {
                        id: "reproduction",

                        label:
                            "Reproduction instructions were not detected",

                        question:
                            "Could you share reproduction steps?"
                    }
                ],

                question:
                    "Could you share reproduction steps?"
            },

            roadmap: [
                {
                    id: "understand",

                    title:
                        "Understand and reproduce",

                    description:
                        "Confirm expected behavior."
                },
                {
                    id: "inspect",

                    title:
                        "Inspect and prepare",

                    description:
                        "Inspect the source file."
                },
                {
                    id: "implement",

                    title:
                        "Implement a focused solution",

                    description:
                        "Make a focused change."
                },
                {
                    id: "validate",

                    title:
                        "Test and prepare for review",

                    description:
                        "Run applicable tests."
                }
            ]
        }
    };
}

let clipboard;

beforeEach(() => {
    localStorage.clear();

    clipboard = vi.fn().mockResolvedValue(
        undefined
    );

    vi.stubGlobal("navigator", navigator);

    Object.defineProperty(
        navigator,
        "clipboard",
        {
            configurable: true,

            value: {
                writeText: clipboard
            }
        }
    );
});

afterEach(() => {
    cleanup();

    vi.unstubAllGlobals();
});

describe("Intelli Analysis Workspace", () => {
    it("renders the professional overview", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        expect(
            screen.getByRole("heading", {
                name: "Intelli Analysis"
            })
        ).toBeTruthy();

        expect(
            screen.getByRole("heading", {
                name: "Recommended"
            })
        ).toBeTruthy();
    });

    it("displays effort and weekly availability", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        expect(
            screen.getByText("1–3 hours")
        ).toBeTruthy();

        expect(
            screen.getByText(
                "7 hrs/week available"
            )
        ).toBeTruthy();

        expect(
            screen.getByText(
                "Fits your weekly availability"
            )
        ).toBeTruthy();
    });

    it("provides a direct GitHub file link", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        const link = screen.getByRole(
            "link",
            {
                name: "View on GitHub"
            }
        );

        expect(
            link.getAttribute("href")
        ).toBe(
            "https://github.com/example/project/blob/main/src/style.css"
        );
    });

    it("copies a file path", async () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        fireEvent.click(
            screen.getByRole("button", {
                name:
                    "Copy file path: src/style.css"
            })
        );

        await waitFor(() => {
            expect(clipboard)
                .toHaveBeenCalledWith(
                    "src/style.css"
                );
        });
    });

    it("shows repository fallback when no targets exist", () => {
        const report = createReport();

        report.workspace.navigation.targets = [];

        render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        expect(
            screen.getByText("Repository root")
        ).toBeTruthy();

        expect(
            screen.getByRole("link", {
                name: "Explore repository"
            })
        ).toBeTruthy();
    });

    it("updates roadmap progress", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        const boxes = screen.getAllByRole(
            "checkbox"
        );

        fireEvent.click(boxes[0]);

        expect(boxes[0].checked).toBe(true);

        expect(
            screen.getByText("1/4 completed")
        ).toBeTruthy();

        expect(
            screen.getByRole("progressbar")
                .getAttribute("aria-valuenow")
        ).toBe("25");
    });

    it("preserves progress after remounting", () => {
        const report = createReport();

        const view = render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        fireEvent.click(
            screen.getAllByRole("checkbox")[0]
        );

        view.unmount();

        render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        expect(
            screen.getAllByRole("checkbox")[0]
                .checked
        ).toBe(true);
    });

    it("isolates progress between issues", () => {
        const report = createReport();

        const view = render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        fireEvent.click(
            screen.getAllByRole("checkbox")[0]
        );

        const nextReport = createReport();

        nextReport.issue.number = 43;

        view.rerender(
            <IntelliAnalysisWorkspace
                report={nextReport}
            />
        );

        expect(
            screen.getAllByRole("checkbox")[0]
                .checked
        ).toBe(false);
    });

    it("resets roadmap progress", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        fireEvent.click(
            screen.getAllByRole("checkbox")[0]
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Reset progress"
            })
        );

        expect(
            screen.getByText("0/4 completed")
        ).toBeTruthy();
    });

    it("shows investigation prompts for insufficient evidence", () => {
        const report = createReport();

        report.assessmentStatus =
            "insufficient-evidence";

        report.workspace.effort = {
            status: "not-established"
        };

        render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        expect(
            screen.getByRole("heading", {
                name: "Further assessment needed"
            })
        ).toBeTruthy();

        expect(
            screen.getByText(
                "Reproduction instructions were not detected"
            )
        ).toBeTruthy();
    });

    it("copies the clarifying question", async () => {
        const report = createReport();

        report.assessmentStatus =
            "insufficient-evidence";

        render(
            <IntelliAnalysisWorkspace
                report={report}
            />
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Copy clarifying question"
            })
        );

        await waitFor(() => {
            expect(clipboard)
                .toHaveBeenCalledWith(
                    "Could you share reproduction steps?"
                );
        });
    });

    it("copies the complete contribution plan", async () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        fireEvent.click(
            screen.getAllByRole("checkbox")[0]
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Copy Contribution Plan"
            })
        );

        await waitFor(() => {
            expect(clipboard)
                .toHaveBeenCalledWith(
                    expect.stringContaining(
                        "- [x] Understand and reproduce"
                    )
                );
        });
    });

    it("keeps supporting evidence collapsed initially", () => {
        const view = render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        const drawer = view.container
            .querySelector(
                ".iaw-evidence-drawer"
            );

        expect(drawer.open).toBe(false);
    });

    it("groups evidence into separate expandable sections", () => {
        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        expect(
            screen.getByText("Skill Match Rules")
        ).toBeTruthy();

        expect(
            screen.getByText("Difficulty Signals")
        ).toBeTruthy();

        expect(
            screen.getByText("Engine Limitations")
        ).toBeTruthy();
    });

    it("handles a clipboard failure without crashing", async () => {
        clipboard.mockRejectedValueOnce(
            new Error("Permission denied")
        );

        render(
            <IntelliAnalysisWorkspace
                report={createReport()}
            />
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Copy Contribution Plan"
            })
        );

        await waitFor(() => {
            expect(
                screen.getByText(
                    "Copy failed. Select and copy the text manually."
                )
            ).toBeTruthy();
        });
    });
});

describe("Contribution workspace utilities", () => {
    it("exports a clean Markdown plan", () => {
        const plan = buildContributionPlan(
            createReport(),
            ["understand"]
        );

        expect(plan).toContain(
            "# Contribution Plan"
        );

        expect(plan).toContain(
            "src/style.css"
        );

        expect(plan).toContain(
            "- [x] Understand and reproduce"
        );

        expect(plan).toContain(
            "- [ ] Inspect and prepare"
        );
    });

    it("creates separate progress keys per developer", () => {
        const first = createProgressKey({
            userId: "developer-one",
            repository: "example/project",
            issueNumber: 42
        });

        const second = createProgressKey({
            userId: "developer-two",
            repository: "example/project",
            issueNumber: 42
        });

        expect(first).not.toBe(second);
    });

    it("rejects unsafe external URLs", () => {
        expect(
            safeGitHubUrl(
                "javascript:alert(1)"
            )
        ).toBeNull();

        expect(
            safeGitHubUrl(
                "https://github.com.example.org/file"
            )
        ).toBeNull();

        expect(
            safeGitHubUrl(
                "https://github.com/example/project"
            )
        ).not.toBeNull();
    });
});