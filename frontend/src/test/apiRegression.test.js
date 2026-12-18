import { describe, it, expect, vi, afterEach } from "vitest";
import { apiRequest } from "../services/api.js";

describe("API request regression", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("returns successful JSON responses", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            new Response(JSON.stringify({ success: true }), {
                status: 200,
                headers: { "Content-Type": "application/json" }
            })
        ));

        await expect(apiRequest("/test")).resolves.toEqual({
            success: true
        });
    });

    it("handles backend connection failures", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(
            new TypeError("Failed to fetch")
        ));

        await expect(apiRequest("/test")).rejects.toThrow(
            "Cannot connect to the backend"
        );
    });

    it("preserves request cancellation", async () => {
        const error = new DOMException("Aborted", "AbortError");

        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));

        await expect(apiRequest("/test")).rejects.toBe(error);
    });

    it("rejects malformed JSON responses", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            new Response("{invalid", {
                status: 200,
                headers: { "Content-Type": "application/json" }
            })
        ));

        await expect(apiRequest("/test")).rejects.toThrow(
            "The server returned invalid JSON."
        );
    });

    it("preserves rate limit status and error code", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            new Response(JSON.stringify({
                error: {
                    code: "RATE_LIMIT_EXCEEDED",
                    message: "Too many requests."
                }
            }), {
                status: 429,
                headers: { "Content-Type": "application/json" }
            })
        ));

        await expect(apiRequest("/test")).rejects.toMatchObject({
            status: 429,
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many requests."
        });
    });

    it("rejects unexpected non-JSON success responses", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
            new Response("Unexpected HTML", {
                status: 200,
                headers: { "Content-Type": "text/html" }
            })
        ));

        await expect(apiRequest("/test")).rejects.toThrow(
            "The server returned an unexpected response."
        );
    });
});
