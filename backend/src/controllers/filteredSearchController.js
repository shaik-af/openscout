import { getProfile } from "../services/profileService.js";
import { searchIssues } from "../services/issueService.js";
import { rankRecommendedIssues } from "../services/issueRankingService.js";

const LANGUAGES = new Set([
  "JavaScript", "TypeScript", "Python", "Java", "C++",
  "C#", "Go", "Rust", "Ruby", "PHP", "HTML", "CSS"
]);

const DIFFICULTIES = new Set([
  "Beginner", "Intermediate", "Advanced"
]);

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = "INVALID_SEARCH_FILTER";
  throw error;
}

function readPage(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    badRequest("Invalid pagination value");
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > maximum) {
    badRequest("Pagination value exceeds the allowed limit");
  }
  return number;
}

export async function filteredSearch(req, res, next) {
  try {
    const { q, language, difficulty, label, sort, userId } = req.query;

    for (const value of [q, language, difficulty, label, sort, userId]) {
      if (value !== undefined && typeof value !== "string") {
        badRequest("Invalid search parameter");
      }
    }

    if (q && q.length > 100) badRequest("Search query is too long");
    if (language && !LANGUAGES.has(language)) badRequest("Invalid language");
    if (difficulty && !DIFFICULTIES.has(difficulty)) badRequest("Invalid difficulty");
    if (label && (label.length > 50 || !/^[\w .:+-]+$/.test(label))) {
      badRequest("Invalid label");
    }
    if (sort && !["fit", "freshness"].includes(sort)) {
      badRequest("Invalid sort");
    }

    const page = readPage(req.query.page, 1, 10);
    const limit = readPage(req.query.limit, 10, 10);

    const terms = ["is:issue", "is:open", "archived:false"];

    if (q?.trim()) {
      const keywords = q.trim()
        .replace(/[^\w\s.-]/g, " ")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 10);

      terms.push(...keywords);
    }

    if (language) terms.push(`language:"${language}"`);
    if (label) terms.push(`label:"${label}"`);

    const searchQuery = terms.join(" ");
    const result = await searchIssues(searchQuery, page, limit);

    let items = result.items.map(issue => ({ issue }));

    if (userId?.trim()) {
      const profile = await getProfile(userId.trim());

      if (profile) {
        items = await rankRecommendedIssues(userId.trim(), result.items);
      }
    }

    if (difficulty) {
      items = items.filter(item => item.difficulty === difficulty);
    }

    if (sort === "freshness") {
      items.sort((a, b) =>
        new Date(b.issue.updatedAt) - new Date(a.issue.updatedAt)
      );
    }

    res.json({
      success: true,
      query: searchQuery,
      items,
      pagination: {
        page,
        limit,
        returned: items.length,
        totalGitHubMatches: result.totalCount,
        hasNextPage: page < 10 && page * limit < result.totalCount
      },
      rankingScope: "current_candidate_page",
      cacheStatus: result.cacheStatus,
      rateLimit: result.rateLimit
    });
  } catch (error) {
    next(error);
  }
}
