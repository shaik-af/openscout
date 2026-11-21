import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeIssueFreshness,
  calculateUpdateRecencyScore,
  calculateIssueAgeScore
} from "../../src/services/issueFreshnessService.js";

const now = new Date("2026-11-22T12:00:00Z");
const daysAgo = days => new Date(now.getTime() - days * 86400000).toISOString();
const issue = (created, updated) => ({
  createdAt: daysAgo(created),
  updatedAt: daysAgo(updated)
});

test("New issue scores 100", () => {
  const result = analyzeIssueFreshness(issue(1, 1), now);
  assert.equal(result.freshnessScore, 100);
  assert.equal(result.freshnessStatus, "Recently Updated");
});

test("Old issue scores lower", () => {
  const recent = analyzeIssueFreshness(issue(2, 1), now);
  const old = analyzeIssueFreshness(issue(200, 200), now);
  assert.ok(recent.freshnessScore > old.freshnessScore);
  assert.equal(old.potentiallyStale, true);
});

test("Freshness score uses both components", () => {
  const result = analyzeIssueFreshness(issue(60, 10), now);
  assert.equal(result.freshnessScore, 65);
});

test("Missing dates produce unknown freshness", () => {
  const result = analyzeIssueFreshness({}, now);
  assert.equal(result.freshnessScore, null);
  assert.equal(result.dataComplete, false);
});

test("Invalid dates produce unknown freshness", () => {
  const result = analyzeIssueFreshness({
    createdAt: "invalid",
    updatedAt: "invalid"
  }, now);
  assert.equal(result.freshnessStatus, "Unknown");
});

test("Future dates are rejected as incomplete", () => {
  const result = analyzeIssueFreshness(issue(-1, -1), now);
  assert.equal(result.dataComplete, false);
});

test("Recency scoring thresholds", () => {
  assert.equal(calculateUpdateRecencyScore(7), 60);
  assert.equal(calculateUpdateRecencyScore(30), 45);
  assert.equal(calculateUpdateRecencyScore(90), 30);
  assert.equal(calculateUpdateRecencyScore(180), 15);
  assert.equal(calculateUpdateRecencyScore(181), 0);
});

test("Issue age scoring thresholds", () => {
  assert.equal(calculateIssueAgeScore(7), 40);
  assert.equal(calculateIssueAgeScore(30), 30);
  assert.equal(calculateIssueAgeScore(90), 20);
  assert.equal(calculateIssueAgeScore(180), 10);
  assert.equal(calculateIssueAgeScore(181), 0);
});

test("Invalid reference date throws", () => {
  assert.throws(
    () => analyzeIssueFreshness(issue(1, 1), new Date("invalid")),
    /valid reference date/
  );
});
