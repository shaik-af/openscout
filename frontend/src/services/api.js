
export const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "/api/v1";

function getErrorMessage(data, status) {
    const error = data?.error;

    if (typeof error === "string" && error.trim()) {
        return error;
    }

    if (error && typeof error === "object") {
        if (
            typeof error.message === "string" &&
            error.message.trim()
        ) {
            return error.message;
        }

        if (
            typeof error.code === "string" &&
            error.code.trim()
        ) {
            return error.code;
        }
    }

    if (
        typeof data?.message === "string" &&
        data.message.trim()
    ) {
        return data.message;
    }

    return `Request failed: ${status}`;
}

export async function apiRequest(path, options = {}) {
    let response;

    try {
        response = await fetch(
            `${API_BASE_URL}${path}`,
            options
        );
    } catch (error) {
        if (
            error?.name === "AbortError" ||
            options.signal?.aborted
        ) {
            throw error;
        }

        throw new Error(
            "Cannot connect to the backend. Check that the backend server is running.",
            { cause: error }
        );
    }

    const contentType =
        response.headers.get("content-type") || "";

    let data = null;

    if (contentType.includes("application/json")) {
        try {
            data = await response.json();
        } catch (error) {
            if (
                error?.name === "AbortError" ||
                options.signal?.aborted
            ) {
                throw error;
            }

            throw new Error(
                "The server returned invalid JSON.",
                { cause: error }
            );
        }
    }

    if (!response.ok) {
        const error = new Error(
            getErrorMessage(data, response.status)
        );

        error.status = response.status;

        const code = data?.code ?? data?.error?.code;

        if (typeof code === "string") {
            error.code = code;
        }

        const details =
            data?.details ?? data?.error?.details;

        if (Array.isArray(details)) {
            error.details = details;
        }

        throw error;
    }

    if (!data) {
        throw new Error(
            "The server returned an unexpected response."
        );
    }

    return data;
}
