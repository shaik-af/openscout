import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateDifficultyMatch
} from "../../src/services/difficultyMatchingService.js";

test("Exact Beginner match scores 100", () => {
    const result = calculateDifficultyMatch("Beginner", "Beginner");

    assert.equal(result.difficultyMatchScore, 100);
    assert.equal(result.matchStatus, "Exact match");
    assert.equal(result.difficultyDirection, "Matches preferred difficulty");
});

test("Exact Intermediate match scores 100", () => {
    const result = calculateDifficultyMatch("Intermediate", "Intermediate");

    assert.equal(result.difficultyMatchScore, 100);
});

test("Exact Advanced match scores 100", () => {
    const result = calculateDifficultyMatch("Advanced", "Advanced");

    assert.equal(result.difficultyMatchScore, 100);
});

test("One level harder scores 70", () => {
    const result = calculateDifficultyMatch("Intermediate", "Advanced");

    assert.equal(result.difficultyMatchScore, 70);
    assert.equal(result.matchStatus, "Close match");
    assert.equal(result.difficultyDirection, "Harder than preferred");
});

test("One level easier scores 70", () => {
    const result = calculateDifficultyMatch("Advanced", "Intermediate");

    assert.equal(result.difficultyMatchScore, 70);
    assert.equal(result.difficultyDirection, "Easier than preferred");
});

test("Two levels apart scores 35", () => {
    const result = calculateDifficultyMatch("Beginner", "Intermediate");

    assert.equal(result.difficultyMatchScore, 35);
    assert.equal(result.matchStatus, "Poor match");
});

test("Three levels apart scores 10", () => {
    const result = calculateDifficultyMatch("Beginner", "Advanced");

    assert.equal(result.difficultyMatchScore, 10);
    assert.equal(result.difficultyDirection, "Harder than preferred");
});

test("Difficulty matching is symmetric in score", () => {
    const harder = calculateDifficultyMatch("Beginner", "Advanced");
    const easier = calculateDifficultyMatch("Advanced", "Beginner");

    assert.equal(harder.difficultyMatchScore, easier.difficultyMatchScore);
});

test("Invalid preferred difficulty throws", () => {
    assert.throws(
        () => calculateDifficultyMatch("Expert", "Beginner"),
        /Invalid preferred difficulty/
    );
});

test("Invalid estimated difficulty throws", () => {
    assert.throws(
        () => calculateDifficultyMatch("Beginner", "Expert"),
        /Invalid estimated difficulty/
    );
});

test("Missing preferred difficulty throws", () => {
    assert.throws(
        () => calculateDifficultyMatch(undefined, "Beginner"),
        /Invalid preferred difficulty/
    );
});

test("Missing estimated difficulty throws", () => {
    assert.throws(
        () => calculateDifficultyMatch("Beginner", undefined),
        /Invalid estimated difficulty/
    );
});
