import {
    act,
    cleanup,
    render,
    screen,
    within,
    waitFor
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import { MemoryRouter } from "react-router-dom";

import MyContributionsPage
    from "../pages/MyContributionsPage.jsx";

import ContributionProvider
    from "../context/ContributionProvider.jsx";

import useContributions
    from "../hooks/useContributions.js";

import * as contributionApi
    from "../services/contributionApi.js";

vi.mock(
    "../services/contributionApi.js",
    async importOriginal => {
        const original = await importOriginal();

        return {
            ...original,
            fetchContributions: vi.fn(),
            trackContribution: vi.fn(),
            updateContributionStatus: vi.fn(),
            removeContribution: vi.fn()
        };
    }
);

const EMPTY_COUNTS = {
    total: 0,
    interested: 0,
    in_progress: 0,
    submitted: 0,
    merged: 0
};

const STATUSES = [
    "interested",
    "in_progress",
    "submitted",
    "merged"
];

function makeContribution(
    number,
    status = "interested"
) {
    return {
        id: `record-${number}`,
        github_issue_id: String(100000 + number),
        repository_full_name: "example/project",
        issue_number: number,
        issue_title: `Example issue ${number}`,
        issue_url:
            `https://github.com/example/project/issues/${number}`,
        status,
        created_at: "2026-12-16T10:00:00Z",
        updated_at: "2026-12-16T11:00:00Z"
    };
}

function makeResponse(contributions = []) {
    const counts = {
        ...EMPTY_COUNTS,
        total: contributions.length
    };

    for (const contribution of contributions) {
        counts[contribution.status] += 1;
    }

    return {
        contributions,
        counts
    };
}

function expectMetric(key, value) {
    expect(
        within(
            screen.getByTestId(`metric-${key}`)
        ).getByText(String(value), {
            exact: true
        })
    ).toBeInTheDocument();
}

function expectCounts(counts) {
    for (const [key, value] of Object.entries(counts)) {
        expectMetric(key, value);
    }
}

function renderPage() {
    let context;

    function ContextCapture() {
        context = useContributions({
            autoLoad: false
        });

        return null;
    }

    const result = render(
        <MemoryRouter>
            <ContributionProvider>
                <ContextCapture />
                <MyContributionsPage />
            </ContributionProvider>
        </MemoryRouter>
    );

    return {
        ...result,
        getContext: () => context
    };
}

async function waitForLoaded(page) {
    await waitFor(() => {
        expect(
            page.getContext().isLoaded
        ).toBe(true);
    });
}

async function renderWithRecords(records) {
    contributionApi.fetchContributions
        .mockResolvedValueOnce(
            makeResponse(records)
        );

    const page = renderPage();

    await waitForLoaded(page);

    return page;
}

function getStatusControl(number = 1) {
    return screen.getByRole("combobox", {
        name: `Change status for Example issue ${number}`
    });
}

function getFilterControl() {
    return screen.getByRole("combobox", {
        name: "Filter by status"
    });
}

function createDeferred() {
    let resolve;
    let reject;

    const promise = new Promise(
        (resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        }
    );

    return {
        promise,
        resolve,
        reject
    };
}

beforeEach(() => {
    vi.resetAllMocks();

    contributionApi.fetchContributions
        .mockResolvedValue(makeResponse());

    contributionApi.trackContribution
        .mockImplementation(
            async input => ({
                ...makeContribution(
                    input.issue_number,
                    input.status
                ),
                ...input
            })
        );

    contributionApi.updateContributionStatus
        .mockImplementation(
            async (id, status) => ({
                ...makeContribution(
                    Number(id.replace("record-", "")),
                    status
                ),
                id
            })
        );

    contributionApi.removeContribution
        .mockImplementation(
            async id => ({
                id,
                deleted: true
            })
        );
});

afterEach(() => {
    cleanup();
});

// =============================================
// PART 10 — DASHBOARD REGRESSION TESTS
// =============================================

describe("My Contributions dashboard", () => {
    it("renders all five dashboard metrics", async () => {
        const page = renderPage();

        await waitForLoaded(page);

        expect(
            screen.getByRole("heading", {
                name: "My Contributions"
            })
        ).toBeInTheDocument();

        const dashboard = screen.getByRole("region", {
            name: "Contribution dashboard"
        });

        for (const label of [
            "Total Tracked",
            "Interested",
            "In Progress",
            "Submitted",
            "Merged"
        ]) {
            expect(
                within(dashboard).getByText(label, {
                    exact: true
                })
            ).toBeInTheDocument();
        }
    });

    it("displays zero counts for an empty collection", async () => {
        const page = renderPage();

        await waitForLoaded(page);

        expectCounts(EMPTY_COUNTS);

        expect(
            screen.getByText("No contributions yet")
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Track your first issue to see your contribution distribution."
            )
        ).toBeInTheDocument();

        expect(
            screen.queryByRole("img")
        ).not.toBeInTheDocument();
    });

    it("does not display false zero counts while loading", () => {
        contributionApi.fetchContributions
            .mockReturnValueOnce(
                new Promise(() => {})
            );

        renderPage();

        for (const key of Object.keys(EMPTY_COUNTS)) {
            expectMetric(key, "—");
        }

        expect(
            screen.getByText("Loading contributions...")
        ).toBeInTheDocument();
    });

    it("displays accurate counts for mixed statuses", async () => {
        await renderWithRecords([
            makeContribution(1, "interested"),
            makeContribution(2, "interested"),
            makeContribution(3, "in_progress"),
            makeContribution(4, "submitted"),
            makeContribution(5, "merged")
        ]);

        expectCounts({
            total: 5,
            interested: 2,
            in_progress: 1,
            submitted: 1,
            merged: 1
        });

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(5);
    });

    it("displays the correct contribution distribution", async () => {
        await renderWithRecords([
            makeContribution(1, "interested"),
            makeContribution(2, "interested"),
            makeContribution(3, "in_progress"),
            makeContribution(4, "merged")
        ]);

        expect(
            screen.getByRole("img", {
                name: "Interested: 2, In Progress: 1, Submitted: 0, Merged: 1"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("50%")
        ).toBeInTheDocument();

        expect(
            screen.getAllByText("25%")
        ).toHaveLength(2);

        expect(
            screen.getByText("0%")
        ).toBeInTheDocument();
    });

    it("updates counts immediately after tracking", async () => {
        const page = renderPage();

        await waitForLoaded(page);

        const contribution = makeContribution(1);

        await act(async () => {
            await page.getContext()
                .trackContribution(contribution);
        });

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            interested: 1
        });

        expect(
            screen.getByRole("heading", {
                name: contribution.issue_title
            })
        ).toBeInTheDocument();
    });

    it("synchronizes counts through every status", async () => {
        const contribution = makeContribution(1);

        const page = await renderWithRecords([
            contribution
        ]);

        for (const status of [
            ...STATUSES.slice(1),
            "interested"
        ]) {
            await act(async () => {
                await page.getContext()
                    .updateContributionStatus(
                        contribution.id,
                        status
                    );
            });

            expectCounts({
                ...EMPTY_COUNTS,
                total: 1,
                [status]: 1
            });
        }
    });

    it("updates counts after removing a contribution", async () => {
        const records = [
            makeContribution(1, "interested"),
            makeContribution(2, "merged")
        ];

        const page =
            await renderWithRecords(records);

        await act(async () => {
            await page.getContext()
                .removeContribution(records[1].id);
        });

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            interested: 1
        });

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(1);
    });

    it("returns to zero counts after removing the final issue", async () => {
        const contribution = makeContribution(1);

        const page = await renderWithRecords([
            contribution
        ]);

        await act(async () => {
            await page.getContext()
                .removeContribution(contribution.id);
        });

        expectCounts(EMPTY_COUNTS);

        expect(
            screen.getByText("No contributions yet")
        ).toBeInTheDocument();
    });

    it("refreshes dashboard counts from saved records", async () => {
        const user = userEvent.setup();

        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1)
                ])
            )
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1, "merged"),
                    makeContribution(2, "submitted")
                ])
            );

        const page = renderPage();

        await waitForLoaded(page);

        await user.click(
            screen.getByRole("button", {
                name: "Refresh"
            })
        );

        await waitFor(() => {
            expectCounts({
                ...EMPTY_COUNTS,
                total: 2,
                submitted: 1,
                merged: 1
            });
        });

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(2);
    });

    it("restores saved counts after remounting", async () => {
        const response = makeResponse([
            makeContribution(1, "submitted"),
            makeContribution(2, "merged")
        ]);

        contributionApi.fetchContributions
            .mockResolvedValue(response);

        const firstPage = renderPage();

        await waitForLoaded(firstPage);

        expectCounts(response.counts);

        firstPage.unmount();

        const secondPage = renderPage();

        await waitForLoaded(secondPage);

        expectCounts(response.counts);
    });

    it("does not increase counts for duplicate tracking", async () => {
        const contribution = makeContribution(1);

        const page = await renderWithRecords([
            contribution
        ]);

        await act(async () => {
            await page.getContext()
                .trackContribution(contribution);
        });

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            interested: 1
        });

        expect(
            contributionApi.trackContribution
        ).not.toHaveBeenCalled();
    });

    it("preserves counts when a status update fails", async () => {
        const contribution = makeContribution(1);

        contributionApi.updateContributionStatus
            .mockRejectedValueOnce(
                new Error("Update failed")
            );

        const page = await renderWithRecords([
            contribution
        ]);

        await act(async () => {
            await expect(
                page.getContext()
                    .updateContributionStatus(
                        contribution.id,
                        "merged"
                    )
            ).rejects.toThrow("Update failed");
        });

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            interested: 1
        });
    });

    it("preserves existing counts when refreshing fails", async () => {
        const user = userEvent.setup();

        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1, "merged")
                ])
            )
            .mockRejectedValueOnce(
                new Error("Network unavailable")
            );

        const page = renderPage();

        await waitForLoaded(page);

        await user.click(
            screen.getByRole("button", {
                name: "Refresh"
            })
        );

        await screen.findByRole("alert");

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            merged: 1
        });

        expect(
            screen.getByText(
                "Showing the last successfully loaded contribution statistics."
            )
        ).toBeInTheDocument();
    });

    it("shows unavailable counts after an initial load failure", async () => {
        contributionApi.fetchContributions
            .mockRejectedValueOnce(
                new Error("Network unavailable")
            );

        renderPage();

        await screen.findByRole("alert");

        for (const key of Object.keys(EMPTY_COUNTS)) {
            expectMetric(key, "—");
        }
    });

    it("preserves issue details and GitHub navigation", async () => {
        const contribution = makeContribution(42);

        await renderWithRecords([
            contribution
        ]);

        expect(
            screen.getByRole("link", {
                name: "View Details →"
            })
        ).toHaveAttribute(
            "href",
            "/issues/example/project/42"
        );

        expect(
            screen.getByRole("link", {
                name: "Open GitHub ↗"
            })
        ).toHaveAttribute(
            "href",
            contribution.issue_url
        );

        expect(
            screen.getByText("Issue #42")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Tracked on")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Last modified")
        ).toBeInTheDocument();
    });
});

// =============================================
// PART 11 — CONTRIBUTION MANAGEMENT TESTS
// =============================================

describe("My Contributions management", () => {
    it("renders every available status option", async () => {
        await renderWithRecords([
            makeContribution(1)
        ]);

        const control = getStatusControl();

        expect(control).toHaveValue("interested");

        expect(
            within(control)
                .getAllByRole("option")
                .map(option => option.value)
        ).toEqual(STATUSES);
    });

    it("allows reversible status changes through the UI", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        const transitions = [
            "in_progress",
            "submitted",
            "merged",
            "interested",
            "merged",
            "in_progress"
        ];

        for (const status of transitions) {
            await user.selectOptions(
                getStatusControl(),
                status
            );

            await waitFor(() => {
                expect(
                    getStatusControl()
                ).toHaveValue(status);

                expect(
                    getStatusControl()
                ).toBeEnabled();

                expectCounts({
                    ...EMPTY_COUNTS,
                    total: 1,
                    [status]: 1
                });
            });

            expect(
                contributionApi.updateContributionStatus
            ).toHaveBeenLastCalledWith(
                "record-1",
                status
            );
        }

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenCalledTimes(
            transitions.length
        );
    });

    it("filters records without changing dashboard counts", async () => {
        const user = userEvent.setup();

        const records = [
            makeContribution(1, "interested"),
            makeContribution(2, "in_progress"),
            makeContribution(3, "submitted"),
            makeContribution(4, "merged")
        ];

        await renderWithRecords(records);

        for (const record of records) {
            await user.selectOptions(
                getFilterControl(),
                record.status
            );

            expect(
                screen.getAllByRole("article")
            ).toHaveLength(1);

            expect(
                screen.getByRole("heading", {
                    name: record.issue_title
                })
            ).toBeInTheDocument();

            expectCounts(
                makeResponse(records).counts
            );
        }

        await user.selectOptions(
            getFilterControl(),
            "all"
        );

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(4);

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("shows an empty filter state and clears the filter", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getFilterControl(),
            "merged"
        );

        expect(
            screen.getByText(
                "No contributions match this status"
            )
        ).toBeInTheDocument();

        expect(
            screen.queryByRole("article")
        ).not.toBeInTheDocument();

        expectMetric("total", 1);

        await user.click(
            screen.getByRole("button", {
                name: "Clear filter"
            })
        );

        expect(
            getFilterControl()
        ).toHaveValue("all");

        expect(
            screen.getByRole("article")
        ).toBeInTheDocument();
    });

    it("updates filtered results after a status change", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getFilterControl(),
            "interested"
        );

        await user.selectOptions(
            getStatusControl(),
            "merged"
        );

        await screen.findByText(
            "No contributions match this status"
        );

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            merged: 1
        });

        await user.selectOptions(
            getFilterControl(),
            "merged"
        );

        expect(
            getStatusControl()
        ).toHaveValue("merged");
    });

    it("cancels removal without sending a request", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        expect(
            screen.getByRole("group", {
                name: "Confirm removal"
            })
        ).toBeInTheDocument();

        expect(
            getStatusControl()
        ).toBeDisabled();

        await user.click(
            screen.getByRole("button", {
                name: "Cancel"
            })
        );

        expect(
            screen.queryByRole("group", {
                name: "Confirm removal"
            })
        ).not.toBeInTheDocument();

        expect(
            contributionApi.removeContribution
        ).not.toHaveBeenCalled();

        expect(
            getStatusControl()
        ).toBeEnabled();

        expectMetric("total", 1);
    });

    it("removes a contribution only after confirmation", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        expect(
            contributionApi.removeContribution
        ).not.toHaveBeenCalled();

        await user.click(
            screen.getByRole("button", {
                name: "Confirm removal"
            })
        );

        await screen.findByText(
            "No contributions yet"
        );

        expect(
            contributionApi.removeContribution
        ).toHaveBeenCalledExactlyOnceWith(
            "record-1"
        );

        expectCounts(EMPTY_COUNTS);

        expect(
            screen.queryByRole("article")
        ).not.toBeInTheDocument();
    });

    it("disables controls while saving a status", async () => {
        const user = userEvent.setup();
        const deferred = createDeferred();

        contributionApi.updateContributionStatus
            .mockReturnValueOnce(
                deferred.promise
            );

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getStatusControl(),
            "merged"
        );

        await screen.findByText(
            "Saving changes..."
        );

        expect(
            getStatusControl()
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "Refresh"
            })
        ).toBeDisabled();

        expectMetric("interested", 1);
        expectMetric("merged", 0);

        await act(async () => {
            deferred.resolve(
                makeContribution(1, "merged")
            );
        });

        await waitFor(() => {
            expect(
                getStatusControl()
            ).toBeEnabled();

            expect(
                getStatusControl()
            ).toHaveValue("merged");
        });

        expectMetric("interested", 0);
        expectMetric("merged", 1);

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenCalledTimes(1);
    });

    it("preserves the saved status after a failed update", async () => {
        const user = userEvent.setup();

        contributionApi.updateContributionStatus
            .mockRejectedValueOnce(
                new Error("Status update failed")
            );

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getStatusControl(),
            "merged"
        );

        await waitFor(() => {
            expect(
                screen.getAllByText(
                    "Status update failed"
                ).length
            ).toBeGreaterThan(0);

            expect(
                getStatusControl()
            ).toBeEnabled();
        });

        expect(
            getStatusControl()
        ).toHaveValue("interested");

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            interested: 1
        });

        await user.selectOptions(
            getStatusControl(),
            "merged"
        );

        await waitFor(() => {
            expect(
                getStatusControl()
            ).toHaveValue("merged");

            expectMetric("merged", 1);
        });
    });

    it("prevents duplicate removal while a request is pending", async () => {
        const user = userEvent.setup();
        const deferred = createDeferred();

        contributionApi.removeContribution
            .mockReturnValueOnce(
                deferred.promise
            );

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        await user.click(
            screen.getByRole("button", {
                name: "Confirm removal"
            })
        );

        const removingButton =
            await screen.findByRole("button", {
                name: "Removing..."
            });

        expect(removingButton).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "Cancel"
            })
        ).toBeDisabled();

        await user.click(removingButton);

        expect(
            contributionApi.removeContribution
        ).toHaveBeenCalledTimes(1);

        expectMetric("total", 1);

        await act(async () => {
            deferred.resolve({
                id: "record-1",
                deleted: true
            });
        });

        await screen.findByText(
            "No contributions yet"
        );

        expectCounts(EMPTY_COUNTS);
    });

    it("preserves the contribution when removal fails", async () => {
        const user = userEvent.setup();

        contributionApi.removeContribution
            .mockRejectedValueOnce(
                new Error("Removal failed")
            );

        await renderWithRecords([
            makeContribution(1, "submitted")
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        await user.click(
            screen.getByRole("button", {
                name: "Confirm removal"
            })
        );

        await waitFor(() => {
            expect(
                screen.getAllByText(
                    "Removal failed"
                ).length
            ).toBeGreaterThan(0);

            expect(
                screen.getByRole("button", {
                    name: "Confirm removal"
                })
            ).toBeEnabled();
        });

        expect(
            screen.getByRole("article")
        ).toBeInTheDocument();

        expectCounts({
            ...EMPTY_COUNTS,
            total: 1,
            submitted: 1
        });

        await user.click(
            screen.getByRole("button", {
                name: "Cancel"
            })
        );

        expect(
            getStatusControl()
        ).toBeEnabled();

        expect(
            getStatusControl()
        ).toHaveValue("submitted");
    });

    it("keeps the active filter after refreshing", async () => {
        const user = userEvent.setup();

        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1, "interested"),
                    makeContribution(2, "merged")
                ])
            )
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1, "merged"),
                    makeContribution(2, "merged")
                ])
            );

        const page = renderPage();

        await waitForLoaded(page);

        await user.selectOptions(
            getFilterControl(),
            "merged"
        );

        expect(
            screen.getAllByRole("article")
        ).toHaveLength(1);

        await user.click(
            screen.getByRole("button", {
                name: "Refresh"
            })
        );

        await waitFor(() => {
            expect(
                screen.getAllByRole("article")
            ).toHaveLength(2);
        });

        expect(
            getFilterControl()
        ).toHaveValue("merged");

        expectCounts({
            ...EMPTY_COUNTS,
            total: 2,
            merged: 2
        });
    });
});




// =============================================
// PART 12 — EXPERIENCE REFINEMENT TESTS
// =============================================

describe("My Contributions experience refinement", () => {
    it("renders the enhanced empty state", async () => {
        await renderWithRecords([]);

        expect(
            screen.getByRole("heading", {
                name: "No contributions yet"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Discover", {
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Track", {
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Contribute", {
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "Explore GitHub Issues →"
            })
        ).toHaveAttribute("href", "/discover");
    });

    it("renders skeletons during the initial request", async () => {
        const deferred = createDeferred();

        contributionApi.fetchContributions
            .mockReturnValueOnce(deferred.promise);

        renderPage();

        expect(
            screen.getByRole("status", {
                name: "Loading contributions"
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByText("No contributions yet")
        ).not.toBeInTheDocument();

        expectMetric("total", "—");

        await act(async () => {
            deferred.resolve(
                makeResponse([
                    makeContribution(1)
                ])
            );
        });

        await screen.findByRole("heading", {
            name: "Example issue 1"
        });

        expect(
            screen.queryByRole("status", {
                name: "Loading contributions"
            })
        ).not.toBeInTheDocument();

        expectMetric("total", 1);
    });

    it("sorts recently updated contributions first by default", async () => {
        const records = [
            {
                ...makeContribution(1),
                updated_at: "2026-12-14T10:00:00Z"
            },
            {
                ...makeContribution(2),
                updated_at: "2026-12-17T10:00:00Z"
            },
            {
                ...makeContribution(3),
                updated_at: "2026-12-15T10:00:00Z"
            }
        ];

        await renderWithRecords(records);

        expect(
            screen.getByRole("combobox", {
                name: "Sort by"
            })
        ).toHaveValue("updated");

        const titles = screen
            .getAllByRole("article")
            .map(card =>
                within(card)
                    .getByRole("heading", {
                        level: 3
                    })
                    .textContent
            );

        expect(titles).toEqual([
            "Example issue 2",
            "Example issue 3",
            "Example issue 1"
        ]);
    });

    it("sorts by recently tracked and oldest tracked", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            {
                ...makeContribution(1),
                created_at: "2026-12-10T10:00:00Z"
            },
            {
                ...makeContribution(2),
                created_at: "2026-12-17T10:00:00Z"
            },
            {
                ...makeContribution(3),
                created_at: "2026-12-13T10:00:00Z"
            }
        ]);

        const sortControl = screen.getByRole(
            "combobox",
            { name: "Sort by" }
        );

        function getTitles() {
            return screen
                .getAllByRole("article")
                .map(card =>
                    within(card)
                        .getByRole("heading", {
                            level: 3
                        })
                        .textContent
                );
        }

        await user.selectOptions(
            sortControl,
            "newest"
        );

        expect(getTitles()).toEqual([
            "Example issue 2",
            "Example issue 3",
            "Example issue 1"
        ]);

        await user.selectOptions(
            sortControl,
            "oldest"
        );

        expect(getTitles()).toEqual([
            "Example issue 1",
            "Example issue 3",
            "Example issue 2"
        ]);

        expectMetric("total", 3);

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("combines sorting and status filtering", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            {
                ...makeContribution(1, "merged"),
                created_at: "2026-12-10T10:00:00Z"
            },
            {
                ...makeContribution(2, "interested"),
                created_at: "2026-12-17T10:00:00Z"
            },
            {
                ...makeContribution(3, "merged"),
                created_at: "2026-12-15T10:00:00Z"
            }
        ]);

        await user.selectOptions(
            getFilterControl(),
            "merged"
        );

        await user.selectOptions(
            screen.getByRole("combobox", {
                name: "Sort by"
            }),
            "oldest"
        );

        const titles = screen
            .getAllByRole("article")
            .map(card =>
                within(card)
                    .getByRole("heading", {
                        level: 3
                    })
                    .textContent
            );

        expect(titles).toEqual([
            "Example issue 1",
            "Example issue 3"
        ]);

        expectMetric("total", 3);
        expectMetric("merged", 2);
        expectMetric("interested", 1);
    });

    it("moves a recently updated contribution to the top", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            {
                ...makeContribution(1),
                updated_at: "2026-12-10T10:00:00Z"
            },
            {
                ...makeContribution(2),
                updated_at: "2026-12-15T10:00:00Z"
            }
        ]);

        contributionApi.updateContributionStatus
            .mockResolvedValueOnce({
                ...makeContribution(1, "submitted"),
                updated_at: "2026-12-17T10:00:00Z"
            });

        await user.selectOptions(
            getStatusControl(1),
            "submitted"
        );

        await waitFor(() => {
            const firstCard =
                screen.getAllByRole("article")[0];

            expect(
                within(firstCard).getByRole(
                    "heading",
                    { name: "Example issue 1" }
                )
            ).toBeInTheDocument();
        });

        expectMetric("submitted", 1);
        expectMetric("total", 2);
    });

    it("handles missing or invalid update timestamps", async () => {
        await renderWithRecords([
            {
                ...makeContribution(1),
                created_at: "2026-12-17T10:00:00Z",
                updated_at: null
            },
            {
                ...makeContribution(2),
                created_at: "2026-12-10T10:00:00Z",
                updated_at: "invalid-date"
            }
        ]);

        const firstCard =
            screen.getAllByRole("article")[0];

        expect(
            within(firstCard).getByRole("heading", {
                name: "Example issue 1"
            })
        ).toBeInTheDocument();

        expect(
            screen.getAllByText("Unavailable")
        ).toHaveLength(2);
    });

    it("recovers from an initial loading failure using retry", async () => {
        const user = userEvent.setup();

        contributionApi.fetchContributions
            .mockRejectedValueOnce(
                new Error("Network unavailable")
            )
            .mockResolvedValueOnce(
                makeResponse([
                    makeContribution(1)
                ])
            );

        renderPage();

        await screen.findByRole("alert");

        expect(
            screen.getByText(
                "Unable to load contributions"
            )
        ).toBeInTheDocument();

        await user.click(
            screen.getByRole("button", {
                name: "Try Again"
            })
        );

        await screen.findByRole("heading", {
            name: "Example issue 1"
        });

        expectMetric("total", 1);

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument();
    });

    it("retries the exact failed status update", async () => {
        const user = userEvent.setup();

        contributionApi.updateContributionStatus
            .mockRejectedValueOnce(
                new Error("Temporary update failure")
            );

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getStatusControl(),
            "submitted"
        );

        const retryButton =
            await screen.findByRole("button", {
                name: "Retry status update"
            });

        expect(
            getStatusControl()
        ).toHaveValue("interested");

        await user.click(retryButton);

        await waitFor(() => {
            expect(
                getStatusControl()
            ).toHaveValue("submitted");
        });

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenCalledTimes(2);

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenLastCalledWith(
            "record-1",
            "submitted"
        );

        expectMetric("submitted", 1);
        expectMetric("interested", 0);
    });

    it("retries a failed removal without losing the contribution", async () => {
        const user = userEvent.setup();

        contributionApi.removeContribution
            .mockRejectedValueOnce(
                new Error("Temporary removal failure")
            );

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        await user.click(
            screen.getByRole("button", {
                name: "Confirm removal"
            })
        );

        const retryButton =
            await screen.findByRole("button", {
                name: "Retry removal"
            });

        expectMetric("total", 1);

        expect(
            screen.getByRole("article")
        ).toBeInTheDocument();

        await user.click(retryButton);

        await screen.findByText(
            "No contributions yet"
        );

        expectMetric("total", 0);

        expect(
            contributionApi.removeContribution
        ).toHaveBeenCalledTimes(2);
    });

    it("preserves existing cards during refresh", async () => {
        const user = userEvent.setup();
        const deferred = createDeferred();

        await renderWithRecords([
            makeContribution(1)
        ]);

        contributionApi.fetchContributions
            .mockReturnValueOnce(deferred.promise);

        await user.click(
            screen.getByRole("button", {
                name: "Refresh"
            })
        );

        expect(
            screen.getByText(
                "Refreshing your contributions..."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByRole("article")
        ).toBeInTheDocument();

        expectMetric("total", 1);

        expect(
            getStatusControl()
        ).toBeDisabled();

        await act(async () => {
            deferred.resolve(
                makeResponse([
                    makeContribution(1, "merged")
                ])
            );
        });

        await waitFor(() => {
            expect(
                getStatusControl()
            ).toBeEnabled();

            expect(
                getStatusControl()
            ).toHaveValue("merged");
        });
    });

    it("supports keyboard navigation to contribution controls", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        getFilterControl().focus();

        expect(
            getFilterControl()
        ).toHaveFocus();

        await user.tab();

        expect(
            screen.getByRole("combobox", {
                name: "Sort by"
            })
        ).toHaveFocus();

        await user.tab();

        expect(
            screen.getByRole("link", {
                name: "Example issue 1"
            })
        ).toHaveFocus();

        await user.tab();

        expect(
            getStatusControl()
        ).toHaveFocus();

        await user.tab();

        expect(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        ).toHaveFocus();
    });

    it("focuses cancellation and supports Escape during removal confirmation", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.click(
            screen.getByRole("button", {
                name: "Remove",
                exact: true
            })
        );

        expect(
            screen.getByRole("button", {
                name: "Cancel"
            })
        ).toHaveFocus();

        await user.keyboard("{Escape}");

        expect(
            screen.queryByRole("group", {
                name: "Confirm removal"
            })
        ).not.toBeInTheDocument();

        expect(
            contributionApi.removeContribution
        ).not.toHaveBeenCalled();

        expectMetric("total", 1);
    });

    it("restores filter focus when clearing an empty filter", async () => {
        const user = userEvent.setup();

        await renderWithRecords([
            makeContribution(1)
        ]);

        await user.selectOptions(
            getFilterControl(),
            "merged"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Clear filter"
            })
        );

        expect(
            getFilterControl()
        ).toHaveFocus();

        expect(
            getFilterControl()
        ).toHaveValue("all");
    });

    it("preserves long repository names and issue titles", async () => {
        const repository =
            `example/${"long-repository-name-".repeat(12)}`;

        const title =
            "ExtremelyLongIssueTitle".repeat(20);

        await renderWithRecords([
            {
                ...makeContribution(1),
                repository_full_name: repository,
                issue_title: title
            }
        ]);

        expect(
            screen.getByText(repository)
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: title
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("combobox", {
                name: `Change status for ${title}`
            })
        ).toBeInTheDocument();
    });

    it("identifies contribution statuses as manually managed", async () => {
        await renderWithRecords([
            makeContribution(1, "merged")
        ]);

        expect(
            screen.getByText(
                "Contribution statuses are manually managed by you."
            )
        ).toBeInTheDocument();

        expectMetric("merged", 1);

        expect(
            screen.getByText("Marked as merged")
        ).toBeInTheDocument();
    });
});