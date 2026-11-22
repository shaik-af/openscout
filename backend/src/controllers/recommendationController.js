import { getRecommendations } from "../services/recommendationService.js";

function parseInteger(value, defaultValue, max, name) {
    if (value === undefined) return defaultValue;

    if (
        typeof value !== "string" ||
        !/^[1-9]\d*$/.test(value)
    ) {
        const error = new Error(`${name} must be a positive whole number`);
        error.status = 400;
        error.code = `INVALID_${name.toUpperCase()}`;
        throw error;
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number) || number > max) {
        const error = new Error(`${name} must be between 1 and ${max}`);
        error.status = 400;
        error.code = `INVALID_${name.toUpperCase()}`;
        throw error;
    }

    return number;
}

async function listRecommendations(req, res, next) {
    try {
        const { userId } = req.query;

        if (typeof userId !== "string" || !userId.trim()) {
            const error = new Error("A valid userId is required");
            error.status = 400;
            error.code = "INVALID_USER_ID";
            throw error;
        }

        const page = parseInteger(req.query.page, 1, 10, "page");
        const limit = parseInteger(req.query.limit, 10, 10, "limit");

        const result = await getRecommendations(userId, page, limit);

        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

export { listRecommendations };
