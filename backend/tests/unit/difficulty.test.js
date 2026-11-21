import test from "node:test";
import assert from "node:assert/strict";

import {
    estimateDifficulty,
    DIFFICULTY_LEVELS
} from "../../src/services/difficultyService.js";

test("Simple documentation issue is Beginner", () => {
    const result = estimateDifficulty({
        title: "Fix documentation typo",
        description: "Correct a spelling mistake.",
        labels: []
    });

    assert.equal(result.difficulty, "Beginner");
    assert.ok(result.difficultyScore <= 24);
});

test("Difficulty levels cover scores 0 through 100", () => {
    const levels = DIFFICULTY_LEVELS;

    assert.equal(levels[0].min, 0);
    assert.equal(levels.at(-1).max, 100);

    for (let i = 1; i < levels.length; i++) {
        assert.equal(levels[i].min, levels[i - 1].max + 1);
    }
});

test("Technical complexity increases difficulty", () => {
    const simple = estimateDifficulty({
        title: "Fix documentation",
        description: "Correct a typo."
    });

    const complex = estimateDifficulty({
        title: "Optimize concurrency",
        description:
            "Implement concurrency, authentication, " +
            "performance optimization and a complex algorithm."
    });

    assert.ok(
        complex.difficultyScore > simple.difficultyScore
    );
});

test("Multiple technologies increase difficulty", () => {
    const single = estimateDifficulty({
        title: "Fix Python code",
        description: ""
    });

    const multiple = estimateDifficulty({
        title: "Fix Python JavaScript React SQL code",
        description: ""
    });

    assert.ok(
        multiple.breakdown.technologies >
        single.breakdown.technologies
    );
});

test("Cross-file changes increase difficulty", () => {
    const result = estimateDifficulty({
        title: "Refactor architecture",
        description:
            "Update multiple files and change the database schema."
    });

    assert.ok(result.breakdown.crossFileChanges > 0);
});

test("Testing requirements contribute to difficulty", () => {
    const result = estimateDifficulty({
        title: "Improve testing",
        description:
            "Add unit tests, integration tests, " +
            "e2e tests and regression tests."
    });

    assert.ok(result.breakdown.testing > 0);
});

test("Dependency and concurrency challenges contribute", () => {
    const result = estimateDifficulty({
        title: "Fix distributed processing",
        description:
            "Resolve race conditions and perform a dependency upgrade."
    });

    assert.ok(result.breakdown.dependencies > 0);
});

test("Good first issue label does not artificially lower difficulty", () => {
    const issue = {
        title: "Implement complex architecture",
        description:
            "Implement concurrency, authentication, " +
            "database schema migration, integration tests, " +
            "distributed processing and performance optimization."
    };

    const withoutLabel = estimateDifficulty({
        ...issue,
        labels: []
    });

    const withLabel = estimateDifficulty({
        ...issue,
        labels: ["good first issue"]
    });

    assert.equal(
        withLabel.difficultyScore,
        withoutLabel.difficultyScore
    );

    assert.equal(withLabel.breakdown.labelModifier, 0);
});

test("Conflicting difficulty labels do not change technical score", () => {
    const issue = {
        title: "Refactor backend architecture",
        description:
            "Implement authentication and resolve race conditions."
    };

    const baseline = estimateDifficulty({
        ...issue,
        labels: []
    });

    const conflicting = estimateDifficulty({
        ...issue,
        labels: ["beginner", "advanced", "good first issue"]
    });

    assert.equal(
        conflicting.difficultyScore,
        baseline.difficultyScore
    );
});

test("Empty description is supported when title exists", () => {
    const result = estimateDifficulty({
        title: "Fix CSS",
        description: "",
        labels: []
    });

    assert.ok(result.difficultyScore >= 0);
    assert.ok(result.difficultyScore <= 100);
});

test("Missing labels are handled", () => {
    const result = estimateDifficulty({
        title: "Fix Python bug",
        description: "Update error handling."
    });

    assert.ok(result.difficulty);
});

test("Missing description is handled", () => {
    const result = estimateDifficulty({
        title: "Fix JavaScript bug"
    });

    assert.equal(typeof result.difficultyScore, "number");
});

test("Completely empty issue is rejected", () => {
    assert.throws(
        () => estimateDifficulty({
            title: "",
            description: ""
        }),
        /Issue title or description is required/
    );
});

test("Null issue is rejected", () => {
    assert.throws(
        () => estimateDifficulty(null),
        /A valid GitHub issue is required/
    );
});

test("Difficulty score remains within 0 and 100", () => {
    const result = estimateDifficulty({
        title: "Complex system architecture",
        description: `
            Implement concurrency and parallel processing.
            Refactor multiple files and database schema.
            Add authentication and encryption.
            Resolve race conditions and deadlocks.
            Integrate external APIs.
            Add unit tests and integration tests.
            Add e2e tests and regression tests.
            Migrate dependencies.
            Optimize performance.
            Implement complex algorithm.
        `
    });

    assert.ok(result.difficultyScore >= 0);
    assert.ok(result.difficultyScore <= 100);
});

test("Difficulty score equals the sum of its breakdown", () => {
    const result = estimateDifficulty({
        title: "Improve backend API",
        description:
            "Implement authentication and add unit tests."
    });

    const sum = Object.values(result.breakdown)
        .reduce((total, value) => total + value, 0);

    assert.equal(result.difficultyScore, Math.min(100, sum));
});
