import test from "node:test";
import assert from "node:assert/strict";
import { analyzeRepositoryActivity, analyzeIssueRepositoryActivity } from "../../src/services/repositoryAnalysisService.js";

const originalFetch = globalThis.fetch;
const recent = new Date(Date.now() - 86400000).toISOString();
const old = new Date(Date.now() - 200 * 86400000).toISOString();

function mockGitHub({ archived = false, disabled = false, pushed_at = recent, commits = [], issues = [], pulls = [] } = {}) {
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname;
    let data;
    if (path.endsWith("/commits")) data = commits;
    else if (path.endsWith("/issues")) data = issues;
    else if (path.endsWith("/pulls")) data = pulls;
    else data = { full_name: "owner/repo", archived, disabled, pushed_at };

    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => data
    };
  };
}

test("Active repository reaches maximum activity score", async () => {
  mockGitHub({
    commits: Array.from({ length: 5 }, () => ({ commit: { author: { date: recent } } })),
    issues: Array.from({ length: 10 }, () => ({ created_at: recent })),
    pulls: Array.from({ length: 10 }, () => ({ updated_at: recent }))
  });
  try {
    const result = await analyzeRepositoryActivity("owner", "repo");
    assert.equal(result.repositoryActivityScore, 100);
    assert.equal(result.activityWindowDays, 30);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Inactive archived repository scores zero", async () => {
  mockGitHub({ archived: true, pushed_at: old });
  try {
    const result = await analyzeRepositoryActivity("owner", "repo");
    assert.equal(result.repositoryActivityScore, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Old activity is excluded", async () => {
  mockGitHub({
    commits: [{ commit: { author: { date: old } } }],
    issues: [{ created_at: old, updated_at: old }],
    pulls: [{ created_at: old, updated_at: old }]
  });
  try {
    const result = await analyzeRepositoryActivity("owner", "repo");
    assert.equal(result.signals.recentCommitCount, 0);
    assert.equal(result.signals.recentIssueCount, 0);
    assert.equal(result.signals.recentPullRequestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Pull requests are excluded from issue count", async () => {
  mockGitHub({
    issues: [
      { created_at: recent, pull_request: { url: "example" } },
      { created_at: recent }
    ]
  });
  try {
    const result = await analyzeRepositoryActivity("owner", "repo");
    assert.equal(result.signals.recentIssueCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Repository URL identifies owner and repo", async () => {
  mockGitHub();
  try {
    const result = await analyzeIssueRepositoryActivity({
      repositoryUrl: "https://github.com/owner/repo"
    });
    assert.equal(result.repository, "owner/repo");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Invalid repository names are rejected", async () => {
  await assert.rejects(
    analyzeRepositoryActivity("../bad", "repo"),
    /valid GitHub owner/
  );
});

test("Missing repository coordinates are rejected", async () => {
  await assert.rejects(
    analyzeIssueRepositoryActivity({}),
    /could not be identified/
  );
});
