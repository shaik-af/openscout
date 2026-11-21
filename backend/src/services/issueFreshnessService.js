
const FRESHNESS_WINDOW_DAYS = 90;

function getIssueDates(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid GitHub issue is required");
    }

    return {
        createdAt: issue.createdAt || issue.created_at,
        updatedAt: issue.updatedAt || issue.updated_at
    };
}

function getAgeInDays(dateValue, now) {
    if (typeof dateValue !== "string" || !dateValue.trim()) {
        return null;
    }

    const timestamp = Date.parse(dateValue);

    if (!Number.isFinite(timestamp) || timestamp > now.getTime()) {
        return null;
    }

    return Math.floor(
        (now.getTime() - timestamp) / 86400000
    );
}

function calculateUpdateRecencyScore(daysSinceUpdate) {
    if (daysSinceUpdate <= 7) return 60;
    if (daysSinceUpdate <= 30) return 45;
    if (daysSinceUpdate <= 90) return 30;
    if (daysSinceUpdate <= 180) return 15;

    return 0;
}

function calculateIssueAgeScore(issueAgeDays) {
    if (issueAgeDays <= 7) return 40;
    if (issueAgeDays <= 30) return 30;
    if (issueAgeDays <= 90) return 20;
    if (issueAgeDays <= 180) return 10;

    return 0;
}

function getFreshnessStatus(daysSinceUpdate) {
    if (daysSinceUpdate <= 7) {
        return "Recently Updated";
    }

    if (daysSinceUpdate <= 30) {
        return "Active";
    }

    if (daysSinceUpdate <= FRESHNESS_WINDOW_DAYS) {
        return "Aging";
    }

    return "Potentially Stale";
}

function analyzeIssueFreshness(issue, referenceDate = new Date()) {
    if (
        !(referenceDate instanceof Date) ||
        !Number.isFinite(referenceDate.getTime())
    ) {
        throw new Error("A valid reference date is required");
    }

    const { createdAt, updatedAt } = getIssueDates(issue);

    const issueAgeDays = getAgeInDays(
        createdAt,
        referenceDate
    );

    const daysSinceUpdate = getAgeInDays(
        updatedAt,
        referenceDate
    );

    if (
        issueAgeDays === null ||
        daysSinceUpdate === null
    ) {
        return {
            freshnessScore: null,
            freshnessStatus: "Unknown",
            potentiallyStale: null,
            dataComplete: false,
            creationDate: createdAt || null,
            lastUpdatedDate: updatedAt || null,
            issueAgeDays,
            daysSinceUpdate,
            breakdown: null,
            reasons: [
                "Valid creation and update dates are required to calculate freshness"
            ]
        };
    }

    const updateRecencyScore =
        calculateUpdateRecencyScore(daysSinceUpdate);

    const issueAgeScore =
        calculateIssueAgeScore(issueAgeDays);

    const freshnessScore =
        updateRecencyScore + issueAgeScore;

    const potentiallyStale =
        daysSinceUpdate > FRESHNESS_WINDOW_DAYS;

    const freshnessStatus =
        getFreshnessStatus(daysSinceUpdate);

    const reasons = [
        `Issue was created ${issueAgeDays} days ago`,
        `Issue was last updated ${daysSinceUpdate} days ago`
    ];

    if (potentiallyStale) {
        reasons.push(
            "Issue has not been updated for more than 90 days"
        );
    } else {
        reasons.push(
            "Issue has received activity within the last 90 days"
        );
    }

    return {
        freshnessScore,
        freshnessStatus,
        potentiallyStale,
        dataComplete: true,
        creationDate: createdAt,
        lastUpdatedDate: updatedAt,
        issueAgeDays,
        daysSinceUpdate,
        breakdown: {
            updateRecency: updateRecencyScore,
            issueAge: issueAgeScore
        },
        reasons
    };
}

export {
    analyzeIssueFreshness,
    calculateUpdateRecencyScore,
    calculateIssueAgeScore
};
