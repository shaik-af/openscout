
import {
    useCallback,
    useMemo,
    useRef,
    useState
} from "react";

import ContributionContext
    from "./ContributionContext.js";

import {
    CONTRIBUTION_STATUSES,
    EMPTY_CONTRIBUTION_COUNTS,
    normalizeContributionInput,
    fetchContributions as fetchContributionRecords,
    trackContribution as createContributionRecord,
    updateContributionStatus as updateContributionRecord,
    removeContribution as deleteContributionRecord
} from "../services/contributionApi.js";

// =============================================
// COUNT SYNCHRONIZATION
// =============================================

function calculateCounts(contributions) {
    const counts = {
        ...EMPTY_CONTRIBUTION_COUNTS
    };

    counts.total = contributions.length;

    for (const contribution of contributions) {
        if (
            CONTRIBUTION_STATUSES.includes(
                contribution.status
            )
        ) {
            counts[contribution.status] += 1;
        }
    }

    return counts;
}

function createSnapshot(contributions) {
    return {
        contributions,
        counts: calculateCounts(contributions)
    };
}

function getErrorMessage(error) {
    return (
        error?.message ||
        "Something went wrong while managing contributions."
    );
}

// =============================================
// CONTRIBUTION PROVIDER
// =============================================

export default function ContributionProvider({
    children
}) {
    const [snapshot, setSnapshot] = useState({
        contributions: [],
        counts: {
            ...EMPTY_CONTRIBUTION_COUNTS
        }
    });

    const [isLoading, setIsLoading] =
        useState(false);

    const [isLoaded, setIsLoaded] =
        useState(false);

    const [error, setError] =
        useState(null);

    const [pendingKeys, setPendingKeys] =
        useState([]);

    // Refs provide synchronous access to the latest
    // data during concurrent asynchronous operations.

    const snapshotRef = useRef(snapshot);
    const loadedRef = useRef(false);
    const fetchPromiseRef = useRef(null);

    const pendingRequestsRef = useRef(
        new Map()
    );

    // Serialize mutations to avoid conflicting
    // updates and stale response ordering.

    const mutationQueueRef = useRef(
        Promise.resolve()
    );

    // Prevent an older GET response from replacing
    // data modified by a successful mutation.

    const revisionRef = useRef(0);

    // =============================================
    // STATE HELPERS
    // =============================================

    const commitSnapshot = useCallback(
        nextSnapshot => {
            snapshotRef.current = nextSnapshot;
            setSnapshot(nextSnapshot);
        },
        []
    );

    const commitContributions = useCallback(
        contributions => {
            revisionRef.current += 1;

            commitSnapshot(
                createSnapshot(contributions)
            );
        },
        [commitSnapshot]
    );

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    const reportError = useCallback(
        requestError => {
            setError({
                message: getErrorMessage(
                    requestError
                ),
                status: requestError?.status ?? null,
                code: requestError?.code ?? null,
                details: requestError?.details ?? []
            });
        },
        []
    );

    // =============================================
    // FETCH CONTRIBUTIONS
    // =============================================

    const loadContributions = useCallback(
        ({ force = false } = {}) => {
            // Reuse an existing in-flight GET.

            if (fetchPromiseRef.current) {
                return fetchPromiseRef.current;
            }

            // Avoid repeated GET requests when
            // navigating between application pages.

            if (loadedRef.current && !force) {
                return Promise.resolve(
                    snapshotRef.current
                );
            }

            setIsLoading(true);
            setError(null);

            const startingRevision =
                revisionRef.current;

            const request = Promise.resolve()
                .then(() =>
                    fetchContributionRecords()
                )
                .then(result => {
                    // If a mutation completed during
                    // this request, preserve newer data.

                    if (
                        revisionRef.current ===
                        startingRevision
                    ) {
                        commitSnapshot({
                            contributions:
                                result.contributions,
                            counts: calculateCounts(
                                result.contributions
                            )
                        });

                        loadedRef.current = true;
                        setIsLoaded(true);
                    }

                    return snapshotRef.current;
                })
                .catch(requestError => {
                    reportError(requestError);
                    throw requestError;
                })
                .finally(() => {
                    fetchPromiseRef.current = null;
                    setIsLoading(false);
                });

            fetchPromiseRef.current = request;

            return request;
        },
        [commitSnapshot, reportError]
    );

    const refreshContributions = useCallback(
        () => loadContributions({
            force: true
        }),
        [loadContributions]
    );

    // =============================================
    // MUTATION REQUEST MANAGEMENT
    // =============================================

    const runMutation = useCallback(
        (key, operation) => {
            const existingRequest =
                pendingRequestsRef.current.get(key);

            // Repeated clicks reuse the same request.

            if (existingRequest) {
                return existingRequest;
            }

            setError(null);

            setPendingKeys(previous => [
                ...previous,
                key
            ]);

            const request =
                mutationQueueRef.current
                    .then(operation)
                    .catch(requestError => {
                        reportError(requestError);
                        throw requestError;
                    })
                    .finally(() => {
                        pendingRequestsRef.current
                            .delete(key);

                        setPendingKeys(previous =>
                            previous.filter(
                                item => item !== key
                            )
                        );
                    });

            pendingRequestsRef.current.set(
                key,
                request
            );

            // A failed mutation must not prevent
            // subsequent operations from executing.

            mutationQueueRef.current =
                request.catch(() => undefined);

            return request;
        },
        [reportError]
    );

    // =============================================
    // TRACK CONTRIBUTION
    // =============================================

    const trackContribution = useCallback(
        input => {
            let normalized;

            try {
                normalized =
                    normalizeContributionInput(
                        input
                    );
            } catch (requestError) {
                reportError(requestError);

                return Promise.reject(
                    requestError
                );
            }

            const issueId =
                normalized.github_issue_id;

            return runMutation(
                `track:${issueId}`,
                async () => {
                    await loadContributions();

                    const existing =
                        snapshotRef.current
                            .contributions.find(
                                contribution =>
                                    contribution.github_issue_id ===
                                    issueId
                            );

                    // Already tracked locally:
                    // do not send another POST.

                    if (existing) {
                        return existing;
                    }

                    let created;

                    try {
                        created =
                            await createContributionRecord(
                                normalized
                            );
                    } catch (requestError) {
                        // Another browser or request
                        // may have tracked this issue.

                        if (
                            requestError?.status === 409 ||
                            requestError?.code ===
                                "CONTRIBUTION_ALREADY_EXISTS"
                        ) {
                            await refreshContributions();

                            const tracked =
                                snapshotRef.current
                                    .contributions.find(
                                        contribution =>
                                            contribution.github_issue_id ===
                                            issueId
                                    );

                            if (tracked) {
                                return tracked;
                            }
                        }

                        throw requestError;
                    }

                    const current =
                        snapshotRef.current
                            .contributions;

                    commitContributions([
                        created,
                        ...current.filter(
                            contribution =>
                                contribution.id !==
                                    created.id &&
                                contribution.github_issue_id !==
                                    issueId
                        )
                    ]);

                    return created;
                }
            );
        },
        [
            runMutation,
            loadContributions,
            refreshContributions,
            commitContributions,
            reportError
        ]
    );

    // =============================================
    // UPDATE CONTRIBUTION STATUS
    // =============================================

    const updateContributionStatus = useCallback(
        (id, status) => {
            if (
                !CONTRIBUTION_STATUSES.includes(
                    status
                )
            ) {
                const requestError = new Error(
                    "Invalid contribution status."
                );

                reportError(requestError);

                return Promise.reject(
                    requestError
                );
            }

            return runMutation(
                `update:${id}:${status}`,
                async () => {
                    await loadContributions();

                    const existing =
                        snapshotRef.current
                            .contributions.find(
                                contribution =>
                                    contribution.id === id
                            );

                    // Avoid unnecessary PATCH
                    // requests for unchanged statuses.

                    if (
                        existing &&
                        existing.status === status
                    ) {
                        return existing;
                    }

                    const updated =
                        await updateContributionRecord(
                            id,
                            status
                        );

                    const current =
                        snapshotRef.current
                            .contributions;

                    const exists = current.some(
                        contribution =>
                            contribution.id === updated.id
                    );

                    const next = exists
                        ? current.map(
                            contribution =>
                                contribution.id === updated.id
                                    ? updated
                                    : contribution
                        )
                        : [updated, ...current];

                    commitContributions(next);

                    return updated;
                }
            );
        },
        [
            runMutation,
            loadContributions,
            commitContributions,
            reportError
        ]
    );

    // =============================================
    // REMOVE CONTRIBUTION
    // =============================================

    const removeContribution = useCallback(
        id => runMutation(
            `remove:${id}`,
            async () => {
                await loadContributions();

                const result =
                    await deleteContributionRecord(
                        id
                    );

                commitContributions(
                    snapshotRef.current
                        .contributions.filter(
                            contribution =>
                                contribution.id !== id
                        )
                );

                return result;
            }
        ),
        [
            runMutation,
            loadContributions,
            commitContributions
        ]
    );

    // =============================================
    // TRACKING LOOKUP
    // =============================================

    const contributionsByIssueId = useMemo(
        () => new Map(
            snapshot.contributions.map(
                contribution => [
                    String(
                        contribution.github_issue_id
                    ),
                    contribution
                ]
            )
        ),
        [snapshot.contributions]
    );

    const getContributionByIssueId = useCallback(
        issueId =>
            contributionsByIssueId.get(
                String(issueId)
            ) ?? null,
        [contributionsByIssueId]
    );

    const isTracked = useCallback(
        issueId =>
            contributionsByIssueId.has(
                String(issueId)
            ),
        [contributionsByIssueId]
    );

    const isTracking = useCallback(
        issueId => pendingKeys.includes(
            `track:${String(issueId)}`
        ),
        [pendingKeys]
    );

    const isContributionPending = useCallback(
        id => pendingKeys.some(
            key =>
                key === `remove:${id}` ||
                key.startsWith(`update:${id}:`)
        ),
        [pendingKeys]
    );

    // =============================================
    // SHARED CONTEXT VALUE
    // =============================================

    const value = useMemo(
        () => ({
            contributions:
                snapshot.contributions,

            counts:
                snapshot.counts,

            isLoading,
            isLoaded,

            isMutating:
                pendingKeys.length > 0,

            error,

            loadContributions,
            refreshContributions,

            trackContribution,
            updateContributionStatus,
            removeContribution,

            getContributionByIssueId,
            isTracked,
            isTracking,
            isContributionPending,

            clearError
        }),
        [
            snapshot,
            isLoading,
            isLoaded,
            pendingKeys,
            error,
            loadContributions,
            refreshContributions,
            trackContribution,
            updateContributionStatus,
            removeContribution,
            getContributionByIssueId,
            isTracked,
            isTracking,
            isContributionPending,
            clearError
        ]
    );

    return (
        <ContributionContext.Provider
            value={value}
        >
            {children}
        </ContributionContext.Provider>
    );
}
