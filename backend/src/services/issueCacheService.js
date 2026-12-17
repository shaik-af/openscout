import pool from "../db/connection.js";

// =========================================
// CACHE CONFIGURATION
// =========================================

const CACHE_TTL_MS = 5 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

// =========================================
// ISSUE CACHE SERVICE
// =========================================

function createIssueCacheService(db = pool) {

    let nextCleanupAt = 0;

    // =========================================
    // EXPIRED CACHE CLEANUP
    // =========================================

    async function cleanupExpiredIssues() {
        const now = Date.now();

        if (now < nextCleanupAt) {
            return;
        }

        nextCleanupAt = now + CLEANUP_INTERVAL_MS;

        try {
            await db.query(`
                DELETE FROM public.issue_cache
                WHERE expires_at <= NOW()
            `);
        } catch (error) {
            console.warn(
                "Issue cache cleanup failed:",
                error.code ?? error.name
            );
        }
    }

    // =========================================
    // READ CACHED ISSUE
    // =========================================

    async function getCachedIssue(owner, repo, issueNumber) {
        const result = await db.query(
            `
            SELECT issue_data
            FROM public.issue_cache
            WHERE LOWER(repository_full_name) = LOWER($1)
              AND issue_number = $2
              AND expires_at > NOW()
            ORDER BY fetched_at DESC
            LIMIT 1
            `,
            [
                `${owner}/${repo}`,
                Number(issueNumber)
            ]
        );

        return result.rows[0]?.issue_data ?? null;
    }

    // =========================================
    // CACHE MULTIPLE ISSUES
    // =========================================

    async function cacheIssues(issues) {
        if (!Array.isArray(issues) || issues.length === 0) {
            return 0;
        }

        const records = new Map();

        for (const issue of issues) {
            if (
                !issue ||
                typeof issue !== "object" ||
                !Number.isSafeInteger(issue.id) ||
                issue.id <= 0 ||
                !Number.isSafeInteger(issue.number) ||
                issue.number <= 0 ||
                issue.number > 2147483647 ||
                typeof issue.title !== "string" ||
                !issue.title.trim() ||
                Object.hasOwn(issue, "pull_request") ||
                !["open", "closed"].includes(issue.state)
            ) {
                continue;
            }

            const updatedAt = Date.parse(issue.updated_at);

            if (!Number.isFinite(updatedAt)) {
                continue;
            }

            let repository;

            try {
                const url = new URL(issue.repository_url);

                if (
                    url.protocol !== "https:" ||
                    url.hostname !== "api.github.com" ||
                    !/^\/repos\/[^/]+\/[^/]+$/.test(url.pathname)
                ) {
                    continue;
                }

                repository = url.pathname
                    .split("/")
                    .filter(Boolean)
                    .slice(1)
                    .join("/");

                const issueUrl = new URL(issue.html_url);

                if (
                    issueUrl.protocol !== "https:" ||
                    issueUrl.hostname !== "github.com" ||
                    issueUrl.pathname.toLowerCase() !==
                        `/${repository}/issues/${issue.number}`.toLowerCase()
                ) {
                    continue;
                }

            } catch {
                continue;
            }

            // Keep the newest version within the batch.
            const existing = records.get(issue.id);

            if (
                existing &&
                Date.parse(existing.issue_data.updated_at) > updatedAt
            ) {
                continue;
            }

            records.set(issue.id, {
                github_issue_id: issue.id,
                repository_full_name: repository,
                issue_number: issue.number,
                issue_data: issue
            });
        }

        if (records.size === 0) {
            return 0;
        }

        // =========================================
        // BATCH INSERT / UPDATE
        // =========================================

        const result = await db.query(
            `
            INSERT INTO public.issue_cache (
                github_issue_id,
                repository_full_name,
                issue_number,
                issue_data,
                fetched_at,
                expires_at
            )
            SELECT
                record.github_issue_id,
                record.repository_full_name,
                record.issue_number,
                record.issue_data,
                NOW(),
                NOW() + ($2::integer * INTERVAL '1 millisecond')
            FROM jsonb_to_recordset($1::jsonb) AS record (
                github_issue_id bigint,
                repository_full_name text,
                issue_number integer,
                issue_data jsonb
            )
            ON CONFLICT (github_issue_id)
            DO UPDATE SET
                repository_full_name =
                    EXCLUDED.repository_full_name,
                issue_number = EXCLUDED.issue_number,
                issue_data = EXCLUDED.issue_data,
                fetched_at = EXCLUDED.fetched_at,
                expires_at = EXCLUDED.expires_at
            WHERE
                COALESCE(
                    (EXCLUDED.issue_data->>'updated_at')::timestamptz,
                    '-infinity'::timestamptz
                ) >= COALESCE(
                    (issue_cache.issue_data->>'updated_at')::timestamptz,
                    '-infinity'::timestamptz
                )
            `,
            [
                JSON.stringify([...records.values()]),
                CACHE_TTL_MS
            ]
        );

        // Cleanup does not block the current response.
        void cleanupExpiredIssues();

        return result.rowCount;
    }

    // =========================================
    // CACHE SINGLE ISSUE
    // =========================================

    async function cacheIssue(issue) {
        return cacheIssues([issue]);
    }

    return {
        getCachedIssue,
        cacheIssues,
        cacheIssue
    };
}

// =========================================
// DEFAULT SERVICE INSTANCE
// =========================================

const issueCacheService = createIssueCacheService();

const {
    getCachedIssue,
    cacheIssues,
    cacheIssue
} = issueCacheService;

// =========================================
// EXPORTS
// =========================================

export {
    CACHE_TTL_MS,
    createIssueCacheService,
    getCachedIssue,
    cacheIssues,
    cacheIssue
};