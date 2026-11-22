import { apiRequest } from "./api.js";
import { getClientId } from "../clientId.js";

export function searchGitHubIssues(filters = {}) {
  const params = new URLSearchParams({
    userId: getClientId(),
    page: String(filters.page || 1),
    limit: "10",
    sort: filters.sort || "fit"
  });

  for (const key of ["q", "language", "difficulty", "label"]) {
    if (filters[key]) params.set(key, filters[key]);
  }

  return apiRequest(`/explore?${params.toString()}`);
}
