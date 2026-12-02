
import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import { apiRequest } from "../services/api.js";
import { getClientId } from "../clientId.js";

import {
    requestIntelliAnalysis
} from "../services/intelliAnalysisService.js";

vi.mock("../services/api.js", () => ({
    apiRequest: vi.fn()
}));

vi.mock("../clientId.js", () => ({
    getClientId: vi.fn()
}));

const coordinates = {
    owner: "linuxmint",
    repo: "mint-themes",
    number: 563
};

const report = {
    reportVersion: "1.0",
    analysisMethod: "deterministic-evidence-based",
    assessmentStatus: "available",

    recommendation: {
        status: "available",
        label: "Suitable with preparation"
    },

    suggestedApproach: {
        steps: []
    }
};

describe("Intelli Analysis API service", () => {
    beforeEach(() => {
        vi.resetAllMocks();

        getClientId.mockReturnValue("test-user");

        apiRequest.mockResolvedValue(report);
    });

    it("returns the direct backend report", async () => {
        const result =
            await requestIntelliAnalysis(coordinates);

        expect(result).toEqual(report);
    });

    it("uses the correct POST endpoint", async () => {
        await requestIntelliAnalysis(coordinates);

        expect(apiRequest).toHaveBeenCalledTimes(1);

        expect(apiRequest).toHaveBeenCalledWith(
            "/issues/linuxmint/mint-themes/563/analysis",
            expect.objectContaining({
                method: "POST"
            })
        );
    });

    it("sends the saved developer profile ID", async () => {
        await requestIntelliAnalysis(coordinates);

        const options = apiRequest.mock.calls[0][1];

        expect(JSON.parse(options.body)).toEqual({
            userId: "test-user"
        });
    });

    it("sends JSON headers", async () => {
        await requestIntelliAnalysis(coordinates);

        expect(apiRequest.mock.calls[0][1].headers)
            .toEqual({
                "Content-Type": "application/json",
                Accept: "application/json"
            });
    });

    it("disables response caching", async () => {
        await requestIntelliAnalysis(coordinates);

        expect(apiRequest.mock.calls[0][1].cache)
            .toBe("no-store");
    });

    it("forwards the abort signal", async () => {
        const controller = new AbortController();

        await requestIntelliAnalysis({
            ...coordinates,
            signal: controller.signal
        });

        expect(apiRequest.mock.calls[0][1].signal)
            .toBe(controller.signal);
    });

    it("normalizes surrounding whitespace", async () => {
        await requestIntelliAnalysis({
            owner: " linuxmint ",
            repo: " mint-themes ",
            number: " 563 "
        });

        expect(apiRequest.mock.calls[0][0])
            .toBe(
                "/issues/linuxmint/mint-themes/563/analysis"
            );
    });

    it.each([
        "",
        "invalid/owner",
        "../owner",
        "owner name"
    ])("rejects invalid owner: %s", async owner => {
        await expect(
            requestIntelliAnalysis({
                ...coordinates,
                owner
            })
        ).rejects.toThrow(
            "Invalid repository coordinates."
        );

        expect(apiRequest).not.toHaveBeenCalled();
    });

    it.each([
        "",
        ".",
        "..",
        "invalid/repo",
        "repo name"
    ])("rejects invalid repository: %s", async repo => {
        await expect(
            requestIntelliAnalysis({
                ...coordinates,
                repo
            })
        ).rejects.toThrow(
            "Invalid repository coordinates."
        );

        expect(apiRequest).not.toHaveBeenCalled();
    });

    it.each([
        0,
        -1,
        1.5,
        "abc",
        "",
        "01",
        "9007199254740992"
    ])("rejects invalid issue number: %s", async number => {
        await expect(
            requestIntelliAnalysis({
                ...coordinates,
                number
            })
        ).rejects.toThrow("Invalid issue number.");

        expect(apiRequest).not.toHaveBeenCalled();
    });

    it.each([
        null,
        undefined,
        "",
        "   ",
        123
    ])("rejects unavailable profile ID: %s", async userId => {
        getClientId.mockReturnValue(userId);

        await expect(
            requestIntelliAnalysis(coordinates)
        ).rejects.toThrow(
            "Developer profile ID is unavailable."
        );

        expect(apiRequest).not.toHaveBeenCalled();
    });

    it.each([
        null,
        undefined,
        "",
        [],
        {},
        { recommendation: {} },
        { suggestedApproach: {} },
        {
            recommendation: null,
            suggestedApproach: {}
        },
        {
            recommendation: [],
            suggestedApproach: {}
        },
        {
            recommendation: {},
            suggestedApproach: []
        }
    ])("rejects malformed reports: %j", async response => {
        apiRequest.mockResolvedValue(response);

        await expect(
            requestIntelliAnalysis(coordinates)
        ).rejects.toThrow(
            "Invalid Intelli Analysis response."
        );
    });

    it("rejects the obsolete wrapped response", async () => {
        apiRequest.mockResolvedValue({
            success: true,
            analysis: report
        });

        await expect(
            requestIntelliAnalysis(coordinates)
        ).rejects.toThrow(
            "Invalid Intelli Analysis response."
        );
    });

    it("accepts insufficient-evidence reports", async () => {
        const limitedReport = {
            ...report,
            assessmentStatus: "insufficient-evidence",

            recommendation: {
                status: "insufficient-evidence"
            }
        };

        apiRequest.mockResolvedValue(limitedReport);

        await expect(
            requestIntelliAnalysis(coordinates)
        ).resolves.toEqual(limitedReport);
    });

    it("preserves backend error messages", async () => {
        apiRequest.mockRejectedValue(
            new Error("Developer profile not found")
        );

        await expect(
            requestIntelliAnalysis(coordinates)
        ).rejects.toThrow(
            "Developer profile not found"
        );
    });

    it("preserves cancellation errors", async () => {
        const error = new DOMException(
            "Request cancelled",
            "AbortError"
        );

        apiRequest.mockRejectedValue(error);

        await expect(
            requestIntelliAnalysis(coordinates)
        ).rejects.toBe(error);
    });
});
