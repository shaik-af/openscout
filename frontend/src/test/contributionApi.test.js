
import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import { getClientId } from "../clientId.js";

import { API_BASE_URL }
    from "../services/api.js";

import {
    fetchContributions,
    trackContribution,
    updateContributionStatus,
    removeContribution,
    normalizeContributionInput
} from "../services/contributionApi.js";

vi.mock("../clientId.js", () => ({
    getClientId: vi.fn()
}));

const USER_ID =
    "123e4567-e89b-42d3-a456-426614174000";

const RECORD_ID =
    "123e4567-e89b-42d3-a456-426614174001";

const INPUT = {
    github_issue_id: "9223372036854775804",
    repository_full_name: "example/project",
    issue_number: 42,
    issue_title: "Example issue",
    issue_url:
        "https://github.com/example/project/issues/42"
};

const CONTRIBUTION = {
    ...INPUT,
    id: RECORD_ID,
    status: "interested"
};

const COUNTS = {
    total: 1,
    interested: 1,
    in_progress: 0,
    submitted: 0,
    merged: 0
};

function mockResponse(data, status = 200) {
    fetch.mockResolvedValueOnce({
        ok: status >= 200 && status < 300,
        status,
        headers: {
            get: () => "application/json"
        },
        json: async () => data
    });
}

describe("Contribution API service", () => {
    beforeEach(() => {
        vi.resetAllMocks();

        getClientId.mockReturnValue(
            USER_ID
        );

        vi.stubGlobal(
            "fetch",
            vi.fn()
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("fetches contributions using the existing client ID", async () => {
        mockResponse({
            success: true,
            contributions: [CONTRIBUTION],
            counts: COUNTS
        });

        const result =
            await fetchContributions();

        expect(fetch).toHaveBeenCalledWith(
            `${API_BASE_URL}/contributions?userId=${USER_ID}`,
            expect.objectContaining({
                method: "GET",
                cache: "no-store"
            })
        );

        expect(result).toEqual({
            contributions: [CONTRIBUTION],
            counts: COUNTS
        });
    });

    it("tracks an issue using the client ID in the JSON body", async () => {
        mockResponse({
            success: true,
            contribution: CONTRIBUTION
        }, 201);

        const result =
            await trackContribution(INPUT);

        const [url, options] =
            fetch.mock.calls[0];

        expect(url).toBe(
            `${API_BASE_URL}/contributions`
        );

        expect(options.method).toBe("POST");

        expect(
            JSON.parse(options.body)
        ).toEqual({
            ...INPUT,
            userId: USER_ID,
            status: "interested"
        });

        expect(result).toEqual(
            CONTRIBUTION
        );
    });

    it("does not allow callers to override client identity", async () => {
        mockResponse({
            success: true,
            contribution: CONTRIBUTION
        }, 201);

        await trackContribution({
            ...INPUT,
            userId: "another-user",
            profile_id: "another-profile"
        });

        const body = JSON.parse(
            fetch.mock.calls[0][1].body
        );

        expect(body.userId).toBe(
            USER_ID
        );

        expect(body).not.toHaveProperty(
            "profile_id"
        );
    });

    it.each([
        "interested",
        "in_progress",
        "submitted",
        "merged"
    ])(
        "updates contribution status to %s",
        async status => {
            mockResponse({
                success: true,
                contribution: {
                    ...CONTRIBUTION,
                    status
                }
            });

            const result =
                await updateContributionStatus(
                    RECORD_ID,
                    status
                );

            expect(fetch).toHaveBeenCalledWith(
                `${API_BASE_URL}/contributions/${RECORD_ID}?userId=${USER_ID}`,
                expect.objectContaining({
                    method: "PATCH",
                    body: JSON.stringify({
                        status
                    })
                })
            );

            expect(result.status).toBe(
                status
            );
        }
    );

    it("removes a contribution using the query string client ID", async () => {
        mockResponse({
            success: true,
            id: RECORD_ID,
            deleted: true
        });

        const result =
            await removeContribution(
                RECORD_ID
            );

        expect(fetch).toHaveBeenCalledWith(
            `${API_BASE_URL}/contributions/${RECORD_ID}?userId=${USER_ID}`,
            expect.objectContaining({
                method: "DELETE"
            })
        );

        expect(
            fetch.mock.calls[0][1].body
        ).toBeUndefined();

        expect(result).toEqual({
            id: RECORD_ID,
            deleted: true
        });
    });

    it("preserves large GitHub issue IDs as strings", () => {
        const normalized =
            normalizeContributionInput(
                INPUT
            );

        expect(
            normalized.github_issue_id
        ).toBe(
            "9223372036854775804"
        );
    });

    it("rejects unsafe numeric GitHub issue IDs", () => {
        expect(() =>
            normalizeContributionInput({
                ...INPUT,
                github_issue_id:
                    Number.MAX_SAFE_INTEGER + 1
            })
        ).toThrow(
            "A valid GitHub issue ID is required."
        );
    });

    it("rejects invalid statuses before making a request", async () => {
        await expect(
            updateContributionStatus(
                RECORD_ID,
                "invalid"
            )
        ).rejects.toThrow(
            "Invalid contribution status."
        );

        expect(fetch).not.toHaveBeenCalled();
    });

    it("rejects a missing client ID", async () => {
        getClientId.mockReturnValue("");

        await expect(
            fetchContributions()
        ).rejects.toThrow(
            "Developer profile ID is unavailable."
        );

        expect(fetch).not.toHaveBeenCalled();
    });

    it("preserves duplicate conflict errors", async () => {
        mockResponse({
            success: false,
            error:
                "This issue is already being tracked",
            code:
                "CONTRIBUTION_ALREADY_EXISTS",
            details: []
        }, 409);

        await expect(
            trackContribution(INPUT)
        ).rejects.toMatchObject({
            status: 409,
            code:
                "CONTRIBUTION_ALREADY_EXISTS",
            message:
                "This issue is already being tracked"
        });
    });

    it("preserves missing profile errors", async () => {
        mockResponse({
            success: false,
            error: "Profile not found",
            code: "PROFILE_NOT_FOUND"
        }, 404);

        await expect(
            fetchContributions()
        ).rejects.toMatchObject({
            status: 404,
            code: "PROFILE_NOT_FOUND"
        });
    });

    it("preserves backend validation details", async () => {
        const details = [{
            field: "issue_url",
            message: "Invalid issue URL"
        }];

        mockResponse({
            success: false,
            error:
                "Contribution validation failed",
            code: "VALIDATION_ERROR",
            details
        }, 400);

        await expect(
            trackContribution(INPUT)
        ).rejects.toMatchObject({
            status: 400,
            code: "VALIDATION_ERROR",
            details
        });
    });

    it("rejects malformed contribution responses", async () => {
        mockResponse({
            success: true,
            contributions: null,
            counts: COUNTS
        });

        await expect(
            fetchContributions()
        ).rejects.toThrow(
            "Invalid contributions response."
        );
    });

    it("rejects inconsistent status counts", async () => {
        mockResponse({
            success: true,
            contributions: [CONTRIBUTION],
            counts: {
                ...COUNTS,
                total: 5
            }
        });

        await expect(
            fetchContributions()
        ).rejects.toThrow(
            "Inconsistent contribution counts."
        );
    });

    it("handles backend connectivity failures", async () => {
        fetch.mockRejectedValueOnce(
            new TypeError("Failed to fetch")
        );

        await expect(
            fetchContributions()
        ).rejects.toThrow(
            "Cannot connect to the backend."
        );
    });

    it("passes the abort signal to the API helper", async () => {
        const controller =
            new AbortController();

        mockResponse({
            success: true,
            contributions: [CONTRIBUTION],
            counts: COUNTS
        });

        await fetchContributions({
            signal: controller.signal
        });

        expect(fetch).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                signal: controller.signal
            })
        );
    });
});
