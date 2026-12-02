
import { apiRequest } from "./api.js";
import { getClientId } from "../clientId.js";

function isObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

export async function requestIntelliAnalysis({
    owner,
    repo,
    number,
    signal
}) {
    const normalizedOwner = String(owner ?? "").trim();
    const normalizedRepo = String(repo ?? "").trim();
    const normalizedNumber = String(number ?? "").trim();

    if (
        !/^[a-zA-Z0-9-]+$/.test(normalizedOwner) ||
        !/^[a-zA-Z0-9_.-]+$/.test(normalizedRepo) ||
        [".", ".."].includes(normalizedRepo)
    ) {
        throw new Error("Invalid repository coordinates.");
    }

    if (
        !/^[1-9]\d*$/.test(normalizedNumber) ||
        !Number.isSafeInteger(Number(normalizedNumber))
    ) {
        throw new Error("Invalid issue number.");
    }

    const userId = getClientId();

    if (typeof userId !== "string" || !userId.trim()) {
        throw new Error("Developer profile ID is unavailable.");
    }

    const path =
        `/issues/${encodeURIComponent(normalizedOwner)}` +
        `/${encodeURIComponent(normalizedRepo)}` +
        `/${encodeURIComponent(normalizedNumber)}/analysis`;

    const report = await apiRequest(path, {
        method: "POST",

        headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
        },

        body: JSON.stringify({
            userId
        }),

        signal,

        cache: "no-store"
    });

    // The backend returns the report directly.
    // Validate the required report sections.

    if (
        !isObject(report) ||
        !isObject(report.recommendation) ||
        !isObject(report.suggestedApproach)
    ) {
        throw new Error("Invalid Intelli Analysis response.");
    }

    return report;
}
