import test from "node:test";
import assert from "node:assert/strict";

import {
    canonicalizeSkill,
    normalizeSkillList,
    normalizeDeveloperProfile,
    extractRequiredSkills,
    assessPersonalizedSkills,
    getPersonalizedSkillAnalysis
} from "../../src/services/personalizedSkillService.js";

// =============================================
// TEST FIXTURES
// =============================================

function createEvidence(
    title = "Improve CSS styling",
    description = "",
    overrides = {}
) {
    return {
        issue: {
            number: 1,
            title,
            description,
            labels: []
        },

        repository: {
            language: "CSS"
        },

        repositoryTree: {
            available: true,
            complete: true,
            files: []
        },

        evidence: {
            issueAvailable: true,
            limitations: []
        },

        ...overrides
    };
}

function createProfile(languages = [], extra = {}) {
    return {
        languages,
        experienceLevel: "Beginner",
        ...extra
    };
}

// =============================================
// NORMALIZATION TESTS
// =============================================

test("normalizes JavaScript aliases", () => {
    assert.equal(
        canonicalizeSkill(" JS "),
        "JavaScript"
    );
});

test("normalizes React aliases", () => {
    assert.equal(
        canonicalizeSkill("React.js"),
        "React"
    );
});

test("normalizes PostgreSQL aliases", () => {
    assert.equal(
        canonicalizeSkill("postgres"),
        "PostgreSQL"
    );
});

test("deduplicates case-insensitive skills", () => {
    assert.deepEqual(
        normalizeSkillList([
            "CSS",
            "css",
            "CSS3",
            "JS",
            "JavaScript"
        ]),
        ["CSS", "JavaScript"]
    );
});

test("ignores invalid skill values", () => {
    assert.deepEqual(
        normalizeSkillList([
            null,
            12,
            {},
            "",
            "CSS"
        ]),
        ["CSS"]
    );
});

test("supports object-based skill entries", () => {
    assert.deepEqual(
        normalizeSkillList([
            { name: "JavaScript" },
            { skill: "CSS" }
        ]),
        ["JavaScript", "CSS"]
    );
});

test("combines profile skill fields", () => {
    const result = normalizeDeveloperProfile({
        languages: ["JavaScript"],
        skills: ["CSS"],
        frameworks: ["React"],
        technologies: ["Git"]
    });

    assert.deepEqual(
        result.listedSkills,
        ["JavaScript", "CSS", "Git", "React"]
    );
});

test("rejects a missing developer profile", () => {
    assert.throws(
        () => normalizeDeveloperProfile(null),
        error =>
            error.code === "PROFILE_NOT_FOUND" &&
            error.status === 404
    );
});

// =============================================
// REQUIRED SKILL EXTRACTION TESTS
// =============================================

test("extracts skills from issue title", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix CSS layout")
    );

    assert.ok(
        result.some(item => item.skill === "CSS")
    );
});

test("extracts skills from issue description", () => {
    const result = extractRequiredSkills(
        createEvidence(
            "Improve application",
            "Update the JavaScript implementation."
        )
    );

    assert.ok(
        result.some(
            item => item.skill === "JavaScript"
        )
    );
});

test("extracts skills from GitHub labels", () => {
    const evidence = createEvidence("Fix bug");

    evidence.issue.labels = [
        "typescript",
        { name: "react" }
    ];

    const skills = extractRequiredSkills(evidence)
        .map(item => item.skill);

    assert.ok(skills.includes("TypeScript"));
    assert.ok(skills.includes("React"));
});

test("does not duplicate repeated skills", () => {
    const result = extractRequiredSkills(
        createEvidence(
            "CSS bug",
            "CSS styling and CSS layout."
        )
    );

    assert.equal(
        result.filter(
            item => item.skill === "CSS"
        ).length,
        1
    );
});

test("preserves evidence source and excerpt", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix CSS styling")
    );

    const css = result.find(
        item => item.skill === "CSS"
    );

    assert.equal(
        css.evidence[0].source,
        "issue-title"
    );

    assert.equal(
        css.evidence[0].excerpt,
        "Fix CSS styling"
    );
});

test("repository language alone is insufficient", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix an unspecified problem")
    );

    assert.deepEqual(result, []);
});

test("does not treat unrelated repository files as requirements", () => {
    const evidence = createEvidence("Fix a bug");

    evidence.repositoryTree.files = [
        {
            path: "src/App.jsx",
            verified: true
        },
        {
            path: "Dockerfile",
            verified: true
        }
    ];

    assert.deepEqual(
        extractRequiredSkills(evidence),
        []
    );
});

test("ignores out-of-scope sections", () => {
    const result = extractRequiredSkills(
        createEvidence(
            "Fix CSS layout",
            [
                "## Out of Scope",
                "React and Docker changes.",
                "## Solution",
                "Improve CSS."
            ].join("\n")
        )
    );

    const skills = result.map(
        item => item.skill
    );

    assert.ok(skills.includes("CSS"));
    assert.ok(!skills.includes("React"));
    assert.ok(!skills.includes("Docker"));
});

test("ignores clearly negative requirements", () => {
    const result = extractRequiredSkills(
        createEvidence(
            "Fix CSS",
            "No new React or Docker dependencies."
        )
    );

    const skills = result.map(
        item => item.skill
    );

    assert.ok(!skills.includes("React"));
    assert.ok(!skills.includes("Docker"));
});

test("JavaScript does not imply Java", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix JavaScript bug")
    );

    assert.ok(
        !result.some(item => item.skill === "Java")
    );
});

test("detects C++ without confusing it with C", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix C++ memory issue")
    );

    assert.ok(
        result.some(item => item.skill === "C++")
    );

    assert.ok(
        !result.some(item => item.skill === "C")
    );
});

test("detects C sharp requirements", () => {
    const result = extractRequiredSkills(
        createEvidence("Fix C# application")
    );

    assert.ok(
        result.some(item => item.skill === "C#")
    );
});

// =============================================
// CLASSIFICATION TESTS
// =============================================

test("classifies exact skills as matched", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix CSS"),
        createProfile(["CSS"])
    );

    assert.equal(result.matchedSkills.length, 1);

    assert.equal(
        result.matchedSkills[0].knowledgeStatus,
        "listed-in-profile"
    );
});

test("classifies aliases as exact matches", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix JavaScript"),
        createProfile(["JS"])
    );

    assert.equal(result.matchedSkills.length, 1);
    assert.equal(
        result.partiallyMatchedSkills.length,
        0
    );
});

test("classifies related skills as partial matches", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Improve React component"),
        createProfile(["JavaScript"])
    );

    assert.equal(
        result.partiallyMatchedSkills.length,
        1
    );

    assert.deepEqual(
        result.partiallyMatchedSkills[0]
            .matchedProfileSkills,
        ["JavaScript"]
    );
});

test("exact matches take priority over related matches", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix React component"),
        createProfile(["React", "JavaScript"])
    );

    assert.equal(result.matchedSkills.length, 1);

    assert.equal(
        result.partiallyMatchedSkills.length,
        0
    );
});

test("unlisted skills have unknown knowledge status", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix Python script"),
        createProfile(["CSS"])
    );

    assert.equal(result.missingSkills.length, 1);

    assert.equal(
        result.missingSkills[0].knowledgeStatus,
        "not-listed"
    );

    assert.match(
        result.missingSkills[0].reason,
        /knowledge.*unknown/i
    );
});

test("supports explicit lack of knowledge", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix Python script"),
        createProfile(["CSS"], {
            explicitlyUnknownSkills: ["Python"]
        })
    );

    assert.equal(
        result.missingSkills[0].knowledgeStatus,
        "self-reported-not-known"
    );

    assert.equal(
        result.summary.explicitlyUnknownCount,
        1
    );
});

test("explicit lack of knowledge overrides related skills", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix React component"),
        createProfile(["JavaScript"], {
            explicitlyUnknownSkills: ["React"]
        })
    );

    assert.equal(result.missingSkills.length, 1);

    assert.equal(
        result.partiallyMatchedSkills.length,
        0
    );
});

test("conflicting profile declarations are reported", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix CSS"),
        createProfile(["CSS"], {
            explicitlyUnknownSkills: ["CSS"]
        })
    );

    assert.equal(
        result.missingSkills[0].knowledgeStatus,
        "conflicting-profile-data"
    );

    assert.equal(
        result.summary.conflictingCount,
        1
    );
});

test("empty profiles do not imply lack of knowledge", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix CSS"),
        createProfile([])
    );

    assert.equal(
        result.missingSkills[0].knowledgeStatus,
        "not-listed"
    );

    assert.equal(
        result.summary.explicitlyUnknownCount,
        0
    );
});

test("interests do not count as technical skills", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix React"),
        createProfile([], {
            interests: ["React", "Frontend"]
        })
    );

    assert.equal(result.matchedSkills.length, 0);
    assert.equal(result.missingSkills.length, 1);
});

test("experience level does not imply specific skills", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix Python"),
        {
            experienceLevel: "Advanced",
            languages: []
        }
    );

    assert.equal(result.missingSkills.length, 1);
});

test("same issue produces different profile-specific results", () => {
    const evidence = createEvidence(
        "Fix React component"
    );

    const first = assessPersonalizedSkills(
        evidence,
        createProfile(["React"])
    );

    const second = assessPersonalizedSkills(
        evidence,
        createProfile(["JavaScript"])
    );

    const third = assessPersonalizedSkills(
        evidence,
        createProfile(["Python"])
    );

    assert.equal(first.matchedSkills.length, 1);

    assert.equal(
        second.partiallyMatchedSkills.length,
        1
    );

    assert.equal(third.missingSkills.length, 1);
});

// =============================================
// ASSESSMENT SUMMARY TESTS
// =============================================

test("summary counts all required skills correctly", () => {
    const result = assessPersonalizedSkills(
        createEvidence(
            "Fix CSS, React and Python"
        ),
        createProfile(["CSS", "JavaScript"])
    );

    assert.equal(
        result.summary.totalRequiredSkills,
        3
    );

    assert.equal(result.summary.matchedCount, 1);
    assert.equal(result.summary.partialCount, 1);
    assert.equal(result.summary.missingCount, 1);
});

test("calculates exact match percentage", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix CSS and Python"),
        createProfile(["CSS"])
    );

    assert.equal(
        result.summary.exactMatchPercentage,
        50
    );
});

test("returns null percentage for insufficient evidence", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix unspecified bug"),
        createProfile(["CSS"])
    );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(
        result.summary.exactMatchPercentage,
        null
    );
});

test("returns explanations for every classified skill", () => {
    const result = assessPersonalizedSkills(
        createEvidence("Fix CSS, React and Python"),
        createProfile(["CSS", "JavaScript"])
    );

    const all = [
        ...result.matchedSkills,
        ...result.partiallyMatchedSkills,
        ...result.missingSkills
    ];

    assert.ok(
        all.every(item => item.reason.length > 0)
    );
});

test("preserves upstream evidence limitations", () => {
    const evidence = createEvidence("Fix CSS");

    evidence.evidence.limitations = [
        "Repository tree unavailable."
    ];

    const result = assessPersonalizedSkills(
        evidence,
        createProfile(["CSS"])
    );

    assert.ok(
        result.limitations.includes(
            "Repository tree unavailable."
        )
    );
});

test("returns only verified referenced repository files", () => {
    const evidence = createEvidence(
        "Fix CSS",
        "Update css/style.css and missing.js."
    );

    evidence.repositoryTree.files = [
        {
            path: "css/style.css",
            verified: true
        },
        {
            path: "missing.js",
            verified: false
        },
        {
            path: "README.md",
            verified: true
        }
    ];

    const result = assessPersonalizedSkills(
        evidence,
        createProfile(["CSS"])
    );

    assert.deepEqual(
        result.verifiedReferencedFiles,
        ["css/style.css"]
    );
});

test("rejects invalid issue evidence", () => {
    assert.throws(
        () => assessPersonalizedSkills(
            null,
            createProfile(["CSS"])
        ),
        error =>
            error.code === "INVALID_ISSUE_EVIDENCE"
    );
});

test("does not mutate original inputs", () => {
    const evidence = createEvidence("Fix CSS");
    const profile = createProfile(["CSS"]);

    const originalEvidence =
        structuredClone(evidence);

    const originalProfile =
        structuredClone(profile);

    assessPersonalizedSkills(evidence, profile);

    assert.deepEqual(evidence, originalEvidence);
    assert.deepEqual(profile, originalProfile);
});

// =============================================
// SAVED PROFILE RETRIEVAL TESTS
// =============================================

test("retrieves the requested saved profile", async () => {
    let receivedUserId = null;

    const result =
        await getPersonalizedSkillAnalysis(
            "developer-123",
            createEvidence("Fix CSS"),
            {
                loadProfile: async userId => {
                    receivedUserId = userId;

                    return createProfile(["CSS"]);
                }
            }
        );

    assert.equal(
        receivedUserId,
        "developer-123"
    );

    assert.equal(result.matchedSkills.length, 1);
});

test("rejects a missing saved profile", async () => {
    await assert.rejects(
        () => getPersonalizedSkillAnalysis(
            "missing-user",
            createEvidence("Fix CSS"),
            {
                loadProfile: async () => null
            }
        ),
        error =>
            error.code === "PROFILE_NOT_FOUND" &&
            error.status === 404
    );
});

test("rejects an invalid userId", async () => {
    await assert.rejects(
        () => getPersonalizedSkillAnalysis(
            " ",
            createEvidence("Fix CSS"),
            {
                loadProfile: async () =>
                    createProfile(["CSS"])
            }
        ),
        error =>
            error.code === "INVALID_USER_ID"
    );
});

test("requires a profile loader", async () => {
    await assert.rejects(
        () => getPersonalizedSkillAnalysis(
            "developer-123",
            createEvidence("Fix CSS")
        ),
        error =>
            error.code === "PROFILE_LOADER_REQUIRED"
    );
});

test("propagates profile database failures", async () => {
    const databaseError =
        new Error("Database unavailable");

    await assert.rejects(
        () => getPersonalizedSkillAnalysis(
            "developer-123",
            createEvidence("Fix CSS"),
            {
                loadProfile: async () => {
                    throw databaseError;
                }
            }
        ),
        error => error === databaseError
    );
});

test("does not retrieve a profile for an invalid userId", async () => {
    let calls = 0;

    await assert.rejects(
        () => getPersonalizedSkillAnalysis(
            "",
            createEvidence("Fix CSS"),
            {
                loadProfile: async () => {
                    calls += 1;
                    return createProfile(["CSS"]);
                }
            }
        )
    );

    assert.equal(calls, 0);
});

test("supports the saved database profile experience field", () => {
    const result = normalizeDeveloperProfile({
        languages: ["CSS", "JavaScript"],
        experience: "Beginner",
        interests: ["Frontend", "Full Stack"]
    });

    assert.equal(
        result.experienceLevel,
        "Beginner"
    );

    assert.deepEqual(
        result.listedSkills,
        ["CSS", "JavaScript"]
    );
});
