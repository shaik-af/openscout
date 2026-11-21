import test from "node:test";
import assert from "node:assert/strict";

import {
    compareSkills
} from "../../src/services/skillMatchingService.js";

test("Exact skill matches receive 100", () => {
    const result = compareSkills(
        ["JavaScript", "CSS"],
        ["JavaScript", "CSS", "Python"]
    );

    assert.equal(result.skillMatchScore, 100);
    assert.deepEqual(result.matchedSkills, ["JavaScript", "CSS"]);
});

test("Skill matching is case insensitive", () => {
    const result = compareSkills(
        ["javascript", "CSS"],
        ["JavaScript", "css"]
    );

    assert.equal(result.skillMatchScore, 100);
});

test("Partial skill matches receive partial credit", () => {
    const result = compareSkills(
        ["Responsive Design"],
        ["CSS"]
    );

    assert.equal(result.skillMatchScore, 50);
    assert.deepEqual(result.partialSkills, ["Responsive Design"]);
});

test("No matching skills receive zero", () => {
    const result = compareSkills(
        ["Python", "Java"],
        ["HTML", "CSS"]
    );

    assert.equal(result.skillMatchScore, 0);
    assert.deepEqual(result.missingSkills, ["Python", "Java"]);
});

test("Mixed matches calculate the correct score", () => {
    const result = compareSkills(
        ["JavaScript", "Responsive Design", "Python"],
        ["JavaScript", "CSS"]
    );

    assert.equal(result.skillMatchScore, 50);
});

test("Empty extracted skills return zero", () => {
    const result = compareSkills([], ["JavaScript"]);

    assert.equal(result.skillMatchScore, 0);
});

test("Invalid extracted skills are rejected", () => {
    assert.throws(
        () => compareSkills(null, ["JavaScript"]),
        /Extracted skills must be an array/
    );
});

test("Invalid profile languages are rejected", () => {
    assert.throws(
        () => compareSkills(["JavaScript"], null),
        /Profile languages must be an array/
    );
});
