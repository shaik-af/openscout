import test from "node:test";
import assert from "node:assert/strict";
import { calculateContributionAccessibility } from "../../src/services/contributionAccessibilityService.js";
import { calculateRepositoryHealthScore } from "../../src/services/repositoryHealthService.js";
import { calculateContributionFitScore } from "../../src/services/fitScoreService.js";
import { assessEvidenceCoverage, classifyConfidence } from "../../src/services/evidenceCoverageService.js";
import { compareRankedIssues, rankRecommendedIssues } from "../../src/services/issueRankingService.js";
import { normalizeIssue } from "../../src/services/contributionFitService.js";

test("Helpful labels increase accessibility", () => {
  const base = { title: "Fix documentation", description: "Update docs" };
  const a = calculateContributionAccessibility({ ...base, labels: [] });
  const b = calculateContributionAccessibility({ ...base, labels: ["help wanted"] });
  assert.ok(b.contributionAccessibilityScore > a.contributionAccessibilityScore);
});

test("Assigned issues are less accessible", () => {
  const issue = { title: "Fix documentation", labels: [] };
  const free = calculateContributionAccessibility(issue);
  const assigned = calculateContributionAccessibility({ ...issue, assignee: { login: "dev" } });
  assert.equal(free.contributionAccessibilityScore - assigned.contributionAccessibilityScore, 15);
});

test("Repository documentation increases accessibility", () => {
  const issue = { title: "Fix documentation", labels: [] };
  const without = calculateContributionAccessibility(issue);
  const withDocs = calculateContributionAccessibility(issue, {
    hasReadme: true,
    hasContributionGuidelines: true,
    hasDocumentation: true,
    repositoryAvailable: true
  });
  assert.ok(withDocs.contributionAccessibilityScore > without.contributionAccessibilityScore);
});

test("Accessibility stays within 0-100", () => {
  const result = calculateContributionAccessibility({
    title: "Implement comprehensive improvements",
    description: "Implement requirements and acceptance criteria. ".repeat(12),
    labels: ["good first issue"]
  }, {
    hasReadme: true,
    hasContributionGuidelines: true,
    hasDocumentation: true,
    repositoryAvailable: true
  });
  assert.ok(result.contributionAccessibilityScore >= 0);
  assert.ok(result.contributionAccessibilityScore <= 100);
});

const activity = {
  recentCommitCount: 10,
  recentIssueCount: 10,
  openIssueCount: 2,
  closedIssueCount: 8,
  recentPullRequestCount: 10,
  recentReleaseCount: 3
};
const docs = {
  hasReadme: true,
  hasContributionGuidelines: true,
  hasDocumentation: true
};
const repo = {
  archived: false,
  disabled: false,
  pushedAt: new Date(Date.now() - 86400000).toISOString()
};

test("Active repository receives high health score", () => {
  const result = calculateRepositoryHealthScore(repo, activity, docs);
  assert.ok(result.repositoryHealthScore >= 75);
  assert.equal(result.healthStatus, "Healthy");
});

test("Archived repository receives zero health score", () => {
  const result = calculateRepositoryHealthScore({ ...repo, archived: true }, activity, docs);
  assert.equal(result.repositoryHealthScore, 0);
  assert.equal(result.healthStatus, "Archived");
});

test("Missing maintenance metadata reduces evidence coverage", () => {
  const result = calculateRepositoryHealthScore({
    archived: null, disabled: null, pushedAt: null
  }, activity, docs);
  assert.equal(result.breakdown.maintenance, null);
  assert.equal(result.evidenceCoverage, 80);
});

test("No issue resolution evidence is excluded", () => {
  const result = calculateRepositoryHealthScore(repo, {
    ...activity, openIssueCount: 0, closedIssueCount: 0
  }, docs);
  assert.equal(result.breakdown.issueResolution, null);
  assert.equal(result.evidenceCoverage, 90);
});

const scores = {
  skillMatch: 100,
  difficultyMatch: 80,
  repositoryActivity: 60,
  issueFreshness: 40,
  contributionAccessibility: 80,
  repositoryHealth: 60
};

test("Fit score uses correct weighted formula", () => {
  const result = calculateContributionFitScore(scores);
  assert.equal(result.fitScore, 78);
  assert.equal(result.evidenceCoverage, 100);
});

test("Missing fit components are reweighted", () => {
  const result = calculateContributionFitScore({
    skillMatch: 100,
    difficultyMatch: 50
  });
  assert.equal(result.fitScore, 82);
  assert.equal(result.evidenceCoverage, 55);
});

test("No available fit components returns null", () => {
  const result = calculateContributionFitScore({});
  assert.equal(result.fitScore, null);
  assert.equal(result.evidenceCoverage, 0);
});

test("Invalid fit score is rejected", () => {
  assert.throws(
    () => calculateContributionFitScore({ skillMatch: 101 }),
    /between 0 and 100/
  );
});

test("Partial evidence factor adjusts fit score", () => {
  const result = calculateContributionFitScore({
    skillMatch: 100,
    difficultyMatch: 0
  }, {
    skillMatch: 0.5
  });
  assert.equal(result.evidenceCoverage, 38);
  assert.equal(result.fitScore, 47);
});

test("Confidence classification thresholds", () => {
  assert.equal(classifyConfidence(0), "Insufficient");
  assert.equal(classifyConfidence(50), "Low");
  assert.equal(classifyConfidence(75), "Medium");
  assert.equal(classifyConfidence(90), "High");
});

test("Missing evidence produces zero coverage", () => {
  const result = assessEvidenceCoverage({});
  assert.equal(result.evidenceCoverage, 0);
  assert.equal(result.confidence, "Insufficient");
});

test("Missing skills do not count as evidence", () => {
  const result = assessEvidenceCoverage({
    extractedSkills: [],
    skillMatch: { skillMatchScore: 0 }
  });
  assert.equal(result.evidenceFactors.skillMatch, 0);
});

test("Partial repository health evidence is weighted", () => {
  const result = assessEvidenceCoverage({
    repositoryHealth: {
      repositoryHealthScore: 80,
      evidenceCoverage: 50
    }
  });
  assert.equal(result.evidenceCoverage, 5);
  assert.equal(result.evidenceFactors.repositoryHealth, 0.5);
});

const ranked = (id, fitScore, evidenceCoverage) => ({
  issue: { id },
  fitScore,
  evidenceCoverage
});

test("Ranking prioritizes fit score", () => {
  assert.ok(compareRankedIssues(ranked("a", 90, 20), ranked("b", 80, 100)) < 0);
});

test("Ranking breaks score ties using evidence coverage", () => {
  assert.ok(compareRankedIssues(ranked("a", 80, 90), ranked("b", 80, 50)) < 0);
});

test("Ranking uses stable issue identifiers for ties", () => {
  assert.ok(compareRankedIssues(ranked("a", 80, 90), ranked("b", 80, 90)) < 0);
});

test("Missing fit scores rank below valid scores", () => {
  assert.ok(compareRankedIssues(ranked("a", null, 100), ranked("b", 0, 0)) > 0);
});

test("Ranking empty issue list returns empty array", async () => {
  assert.deepEqual(await rankRecommendedIssues("developer", []), []);
});

test("Invalid ranking inputs are rejected", async () => {
  await assert.rejects(rankRecommendedIssues("", []), /valid userId/);
  await assert.rejects(rankRecommendedIssues("developer", null), /array/);
});

test("Issue normalization handles missing metadata", () => {
  const result = normalizeIssue({ title: "Fix bug" });
  assert.equal(result.description, "");
  assert.deepEqual(result.labels, []);
  assert.equal(result.createdAt, null);
  assert.equal(result.repositoryUrl, null);
});

test("Issue normalization handles GitHub label objects", () => {
  const result = normalizeIssue({
    title: "Fix bug",
    body: "Fix the API",
    labels: [{ name: "bug" }, { name: "help wanted" }]
  });
  assert.deepEqual(result.labels, ["bug", "help wanted"]);
  assert.equal(result.description, "Fix the API");
});

test("Invalid issue normalization input throws", () => {
  assert.throws(() => normalizeIssue(null), /valid GitHub issue/);
});
