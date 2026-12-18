import { describe, it, expect, beforeEach } from "vitest";
import { getClientId } from "../clientId.js";

describe("OpenScout client identifier", () => {
    const key = "openscout_client_id";

    beforeEach(() => {
        localStorage.clear();
    });

    it("generates a valid UUID for a new client", () => {
        const id = getClientId();

        expect(id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        );
    });

    it("persists the generated identifier", () => {
        const id = getClientId();

        expect(localStorage.getItem(key)).toBe(id);
    });

    it("reuses the identifier across repeated calls", () => {
        expect(getClientId()).toBe(getClientId());
    });

    it("preserves an existing client identifier", () => {
        const existing = "12345678-1234-4234-8234-123456789abc";

        localStorage.setItem(key, existing);

        expect(getClientId()).toBe(existing);
    });

    it("generates a new identifier after storage is cleared", () => {
        const previous = getClientId();

        localStorage.clear();

        expect(getClientId()).not.toBe(previous);
    });
});
