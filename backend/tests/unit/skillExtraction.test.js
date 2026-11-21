import test from "node:test";
import assert from "node:assert/strict";

import {
    extractIssueSkills
} from "../../src/services/skillExtractionService.js";

function names(result) {
    return result.map(skill => skill.name);
}

test("Extracts JavaScript from issue title", () => {
    const result = extractIssueSkills({
        title: "Fix JavaScript error",
        description: "",
        labels: []
    });

    assert.ok(names(result).includes("JavaScript"));
    assert.ok(result.find(s => s.name === "JavaScript")
        .matchedFrom.includes("title"));
});

test("Extracts Python from issue description", () => {
    const result = extractIssueSkills({
        title: "Fix API",
        description: "The Python service needs debugging.",
        labels: []
    });

    assert.ok(names(result).includes("Python"));
    assert.ok(result.find(s => s.name === "Python")
        .matchedFrom.includes("description"));
});

test("Extracts CSS from issue labels", () => {
    const result = extractIssueSkills({
        title: "Improve styling",
        description: "",
        labels: ["css", "documentation"]
    });

    assert.ok(names(result).includes("CSS"));
    assert.ok(result.find(s => s.name === "CSS")
        .matchedFrom.includes("labels"));
});

test("Extracts multiple technologies", () => {
    const result = extractIssueSkills({
        title: "Build React frontend",
        description: "Use JavaScript, HTML and CSS.",
        labels: []
    });

    for (const skill of ["React", "Frontend", "JavaScript", "HTML", "CSS"]) {
        assert.ok(names(result).includes(skill), `${skill} not detected`);
    }
});

test("Skill extraction is case insensitive", () => {
    const result = extractIssueSkills({
        title: "PYTHON and javascript",
        description: "",
        labels: []
    });

    assert.ok(names(result).includes("Python"));
    assert.ok(names(result).includes("JavaScript"));
});

test("Empty issue description is handled", () => {
    const result = extractIssueSkills({
        title: "Fix CSS layout",
        description: "",
        labels: []
    });

    assert.ok(names(result).includes("CSS"));
});

test("Missing labels are handled", () => {
    const result = extractIssueSkills({
        title: "Fix Python bug",
        description: "Update Python logic."
    });

    assert.ok(names(result).includes("Python"));
});

test("Missing description is handled", () => {
    const result = extractIssueSkills({
        title: "Fix JavaScript bug",
        labels: []
    });

    assert.ok(names(result).includes("JavaScript"));
});

test("Empty issue produces no extracted skills", () => {
    const result = extractIssueSkills({
        title: "",
        description: "",
        labels: []
    });

    assert.deepEqual(result, []);
});

test("Repeated skill mentions do not create duplicates", () => {
    const result = extractIssueSkills({
        title: "JavaScript issue",
        description: "Fix JavaScript using JS.",
        labels: ["javascript"]
    });

    assert.equal(
        names(result).filter(name => name === "JavaScript").length,
        1
    );

    assert.deepEqual(
        result.find(s => s.name === "JavaScript").matchedFrom,
        ["title", "description", "labels"]
    );
});

test("Detects responsive design terminology", () => {
    const result = extractIssueSkills({
        title: "Improve mobile layout",
        description: "Add media queries for smaller screens.",
        labels: []
    });

    assert.ok(names(result).includes("Responsive Design"));
});

test("Detects backend technologies", () => {
    const result = extractIssueSkills({
        title: "Backend API development",
        description: "Use Node.js and Express with PostgreSQL.",
        labels: []
    });

    for (const skill of ["Backend", "Node.js", "Express", "SQL"]) {
        assert.ok(names(result).includes(skill), `${skill} not detected`);
    }
});

test("Invalid issue input throws an error", () => {
    assert.throws(
        () => extractIssueSkills(null),
        /A valid issue object is required/
    );
});

test("Non-string labels are safely ignored", () => {
    const result = extractIssueSkills({
        title: "Fix CSS",
        description: "",
        labels: [null, 123, { name: "Python" }]
    });

    assert.ok(names(result).includes("CSS"));
    assert.ok(!names(result).includes("Python"));
});
