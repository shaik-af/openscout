
import { StrictMode } from "react";

import {
    act,
    cleanup,
    renderHook,
    waitFor
} from "@testing-library/react";

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import ContributionProvider
    from "../context/ContributionProvider.jsx";

import useContributions
    from "../hooks/useContributions.js";

import * as contributionApi
    from "../services/contributionApi.js";

vi.mock(
    "../services/contributionApi.js",
    async importOriginal => {
        const original =
            await importOriginal();

        return {
            ...original,
            fetchContributions: vi.fn(),
            trackContribution: vi.fn(),
            updateContributionStatus: vi.fn(),
            removeContribution: vi.fn()
        };
    }
);

const INPUT = {
    github_issue_id: "123456789",
    repository_full_name: "example/project",
    issue_number: 42,
    issue_title: "Example issue",
    issue_url:
        "https://github.com/example/project/issues/42"
};

const CONTRIBUTION = {
    ...INPUT,
    id: "record-1",
    status: "interested"
};

const EMPTY_COUNTS = {
    total: 0,
    interested: 0,
    in_progress: 0,
    submitted: 0,
    merged: 0
};

const TRACKED_COUNTS = {
    ...EMPTY_COUNTS,
    total: 1,
    interested: 1
};

function emptyResponse() {
    return {
        contributions: [],
        counts: {
            ...EMPTY_COUNTS
        }
    };
}

function trackedResponse() {
    return {
        contributions: [
            { ...CONTRIBUTION }
        ],
        counts: {
            ...TRACKED_COUNTS
        }
    };
}

function wrapper({ children }) {
    return (
        <ContributionProvider>
            {children}
        </ContributionProvider>
    );
}

function strictWrapper({ children }) {
    return (
        <StrictMode>
            <ContributionProvider>
                {children}
            </ContributionProvider>
        </StrictMode>
    );
}

function deferred() {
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

describe("ContributionProvider", () => {
    beforeEach(() => {
        vi.resetAllMocks();

        contributionApi.fetchContributions
            .mockResolvedValue(
                emptyResponse()
            );

        contributionApi.trackContribution
            .mockResolvedValue({
                ...CONTRIBUTION
            });

        contributionApi.updateContributionStatus
            .mockImplementation(
                async (id, status) => ({
                    ...CONTRIBUTION,
                    id,
                    status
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

    it("loads contributions automatically", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.isLoaded
            ).toBe(true);
        });

        expect(
            result.current.contributions
        ).toEqual([CONTRIBUTION]);

        expect(
            result.current.counts
        ).toEqual(TRACKED_COUNTS);

        expect(
            result.current.isTracked(
                INPUT.github_issue_id
            )
        ).toBe(true);
    });

    it("supports disabling automatic loading", () => {
        renderHook(
            () => useContributions({
                autoLoad: false
            }),
            { wrapper }
        );

        expect(
            contributionApi.fetchContributions
        ).not.toHaveBeenCalled();
    });

    it("deduplicates automatic loading in StrictMode", async () => {
        const { result } = renderHook(
            () => useContributions(),
            {
                wrapper: strictWrapper
            }
        );

        await waitFor(() => {
            expect(
                result.current.isLoaded
            ).toBe(true);
        });

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("deduplicates concurrent GET requests", async () => {
        const pending = deferred();

        contributionApi.fetchContributions
            .mockReturnValueOnce(
                pending.promise
            );

        const { result } = renderHook(
            () => useContributions({
                autoLoad: false
            }),
            { wrapper }
        );

        let first;
        let second;

        act(() => {
            first =
                result.current.loadContributions();

            second =
                result.current.loadContributions();
        });

        expect(first).toBe(second);

        expect(
            result.current.isLoading
        ).toBe(true);

        await act(async () => {
            pending.resolve(
                emptyResponse()
            );

            await first;
        });

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);

        expect(
            result.current.isLoading
        ).toBe(false);
    });

    it("reuses previously loaded contributions", async () => {
        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.isLoaded
            ).toBe(true);
        });

        await act(async () => {
            await result.current
                .loadContributions();

            await result.current
                .loadContributions();
        });

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("supports an explicit refresh", async () => {
        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.isLoaded
            ).toBe(true);
        });

        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        await act(async () => {
            await result.current
                .refreshContributions();
        });

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(2);

        expect(
            result.current.counts
        ).toEqual(TRACKED_COUNTS);
    });

    it("shares state across multiple consumers", async () => {
        const { result } = renderHook(
            () => ({
                first: useContributions(),
                second: useContributions()
            }),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.first.isLoaded
            ).toBe(true);
        });

        await act(async () => {
            await result.current.first
                .trackContribution(INPUT);
        });

        expect(
            result.current.second.contributions
        ).toEqual([CONTRIBUTION]);

        expect(
            result.current.second.counts
        ).toEqual(TRACKED_COUNTS);

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("tracks an issue and synchronizes counts", async () => {
        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await result.current
                .trackContribution(INPUT);
        });

        expect(
            result.current.contributions
        ).toEqual([CONTRIBUTION]);

        expect(
            result.current.counts
        ).toEqual(TRACKED_COUNTS);

        expect(
            result.current
                .getContributionByIssueId(
                    INPUT.github_issue_id
                )
        ).toEqual(CONTRIBUTION);

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("deduplicates repeated tracking requests", async () => {
        const pending = deferred();

        contributionApi.trackContribution
            .mockReturnValueOnce(
                pending.promise
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        let first;
        let second;

        act(() => {
            first =
                result.current
                    .trackContribution(INPUT);

            second =
                result.current
                    .trackContribution(INPUT);
        });

        expect(first).toBe(second);

        expect(
            result.current.isMutating
        ).toBe(true);

        expect(
            result.current.isTracking(
                INPUT.github_issue_id
            )
        ).toBe(true);

        await act(async () => {
            pending.resolve(
                CONTRIBUTION
            );

            await first;
        });

        expect(
            contributionApi.trackContribution
        ).toHaveBeenCalledTimes(1);

        expect(
            result.current.counts.total
        ).toBe(1);

        expect(
            result.current.isMutating
        ).toBe(false);
    });

    it("does not POST an already tracked issue", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await result.current
                .trackContribution(INPUT);
        });

        expect(
            contributionApi.trackContribution
        ).not.toHaveBeenCalled();

        expect(
            result.current.counts.total
        ).toBe(1);
    });

    it("recovers an existing record after a duplicate conflict", async () => {
        contributionApi.trackContribution
            .mockRejectedValueOnce(
                Object.assign(
                    new Error("Already tracked"),
                    {
                        status: 409,
                        code:
                            "CONTRIBUTION_ALREADY_EXISTS"
                    }
                )
            );

        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                emptyResponse()
            )
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await result.current
                .trackContribution(INPUT);
        });

        expect(
            result.current.counts.total
        ).toBe(1);

        expect(
            result.current.error
        ).toBeNull();

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(2);
    });

    it("synchronizes counts through every contribution status", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        for (const status of [
            "in_progress",
            "submitted",
            "merged",
            "interested"
        ]) {
            await act(async () => {
                await result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        status
                    );
            });

            expect(
                result.current.counts
            ).toEqual({
                ...EMPTY_COUNTS,
                total: 1,
                [status]: 1
            });

            expect(
                result.current
                    .contributions[0].status
            ).toBe(status);
        }

        expect(
            contributionApi.fetchContributions
        ).toHaveBeenCalledTimes(1);
    });

    it("skips PATCH when the status has not changed", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await result.current
                .updateContributionStatus(
                    CONTRIBUTION.id,
                    "interested"
                );
        });

        expect(
            contributionApi.updateContributionStatus
        ).not.toHaveBeenCalled();
    });

    it("deduplicates identical pending status updates", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            const first =
                result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        "submitted"
                    );

            const second =
                result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        "submitted"
                    );

            expect(first).toBe(second);

            await Promise.all([
                first,
                second
            ]);
        });

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenCalledTimes(1);

        expect(
            result.current.counts.submitted
        ).toBe(1);
    });

    it("processes different status updates in sequence", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await Promise.all([
                result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        "in_progress"
                    ),

                result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        "merged"
                    )
            ]);
        });

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenNthCalledWith(
            1,
            CONTRIBUTION.id,
            "in_progress"
        );

        expect(
            contributionApi.updateContributionStatus
        ).toHaveBeenNthCalledWith(
            2,
            CONTRIBUTION.id,
            "merged"
        );

        expect(
            result.current.counts.merged
        ).toBe(1);

        expect(
            result.current.counts.in_progress
        ).toBe(0);
    });

    it("removes a contribution and synchronizes counts", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await result.current
                .removeContribution(
                    CONTRIBUTION.id
                );
        });

        expect(
            result.current.contributions
        ).toEqual([]);

        expect(
            result.current.counts
        ).toEqual(EMPTY_COUNTS);

        expect(
            result.current.isTracked(
                INPUT.github_issue_id
            )
        ).toBe(false);
    });

    it("deduplicates repeated removal requests", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            const first =
                result.current
                    .removeContribution(
                        CONTRIBUTION.id
                    );

            const second =
                result.current
                    .removeContribution(
                        CONTRIBUTION.id
                    );

            expect(first).toBe(second);

            await first;
        });

        expect(
            contributionApi.removeContribution
        ).toHaveBeenCalledTimes(1);
    });

    it("handles fetch errors and allows retry", async () => {
        contributionApi.fetchContributions
            .mockRejectedValueOnce(
                Object.assign(
                    new Error("Profile not found"),
                    {
                        status: 404,
                        code: "PROFILE_NOT_FOUND"
                    }
                )
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.error?.code
            ).toBe("PROFILE_NOT_FOUND");
        });

        expect(
            result.current.isLoaded
        ).toBe(false);

        expect(
            result.current.isLoading
        ).toBe(false);

        await act(async () => {
            await result.current
                .refreshContributions();
        });

        expect(
            result.current.isLoaded
        ).toBe(true);

        expect(
            result.current.error
        ).toBeNull();
    });

    it("preserves existing state when an update fails", async () => {
        contributionApi.fetchContributions
            .mockResolvedValueOnce(
                trackedResponse()
            );

        contributionApi.updateContributionStatus
            .mockRejectedValueOnce(
                new Error("Update failed")
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await expect(
                result.current
                    .updateContributionStatus(
                        CONTRIBUTION.id,
                        "merged"
                    )
            ).rejects.toThrow(
                "Update failed"
            );
        });

        expect(
            result.current.counts
        ).toEqual(TRACKED_COUNTS);

        expect(
            result.current.error.message
        ).toBe("Update failed");

        expect(
            result.current.isMutating
        ).toBe(false);
    });

    it("allows subsequent mutations after a failure", async () => {
        contributionApi.trackContribution
            .mockRejectedValueOnce(
                new Error("Tracking failed")
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await act(async () => {
            await expect(
                result.current
                    .trackContribution(INPUT)
            ).rejects.toThrow(
                "Tracking failed"
            );
        });

        await act(async () => {
            await result.current
                .trackContribution(INPUT);
        });

        expect(
            result.current.counts.total
        ).toBe(1);

        expect(
            result.current.error
        ).toBeNull();
    });

    it("preserves newer mutations when an older refresh finishes", async () => {
        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.isLoaded
            ).toBe(true);
        });

        const pending = deferred();

        contributionApi.fetchContributions
            .mockReturnValueOnce(
                pending.promise
            );

        let refresh;

        act(() => {
            refresh =
                result.current
                    .refreshContributions();
        });

        // Mutations wait for an existing fetch,
        // so the refresh cannot overwrite the
        // subsequent successful mutation.

        let mutation;

        act(() => {
            mutation =
                result.current
                    .trackContribution(INPUT);
        });

        await act(async () => {
            pending.resolve(
                emptyResponse()
            );

            await Promise.all([
                refresh,
                mutation
            ]);
        });

        expect(
            result.current.counts.total
        ).toBe(1);

        expect(
            result.current.contributions
        ).toEqual([CONTRIBUTION]);
    });

    it("allows shared errors to be cleared", async () => {
        contributionApi.fetchContributions
            .mockRejectedValueOnce(
                new Error("Network failure")
            );

        const { result } = renderHook(
            () => useContributions(),
            { wrapper }
        );

        await waitFor(() => {
            expect(
                result.current.error
            ).not.toBeNull();
        });

        act(() => {
            result.current.clearError();
        });

        expect(
            result.current.error
        ).toBeNull();
    });
});
