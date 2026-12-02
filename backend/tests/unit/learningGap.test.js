
import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeExperience,
    normalizeLearningProfile,
    normalizeKnowledgeStatus,
    explainKnowledgeStatus,
    determineLearningPriority,
    getLearningGuide,
    createExperienceGuidance,
    createSkillPreparationSteps,
    createLearningGap,
    collectLearningGaps,
    createAvailabilityGuidance,
    buildLearningRoadmap
} from "../../src/services/learningGapService.js";

// =============================================
// FIXTURES
// =============================================

function createSkill(
    skill,
    category = "missing",
    overrides = {}
) {
    const statuses = {
        missing: "not-listed",
        partial: "related-skill-listed",
        matched: "listed-in-profile"
    };

    return {
        skill,
        category,

        requirementStatus:
            "likely-required",

        knowledgeStatus:
            statuses[category],

        matchedProfileSkills:
            category === "partial"
                ? ["CSS"]
                : category === "matched"
                    ? [skill]
                    : [],

        reason:
            `Assessment reason for ${skill}.`,

        evidence: [
            {
                source: "issue-description",
                section: "Requirements",
                matchedText: skill,
                excerpt:
                    `The issue requires ${skill}.`
            }
        ],

        ...overrides
    };
}

function createAssessment(overrides = {}) {
    return {
        assessmentStatus: "available",

        analysisMethod:
            "deterministic-evidence-based",

        profile: {
            listedSkills: [
                "CSS",
                "JavaScript"
            ],

            experienceLevel: "Beginner"
        },

        matchedSkills: [
            createSkill("CSS", "matched"),
            createSkill(
                "JavaScript",
                "matched"
            )
        ],

        partiallyMatchedSkills: [
            createSkill(
                "Responsive Design",
                "partial"
            ),

            createSkill(
                "DOM Manipulation",
                "partial",
                {
                    matchedProfileSkills: [
                        "JavaScript"
                    ]
                }
            )
        ],

        missingSkills: [
            createSkill("HTML"),
            createSkill("Accessibility"),
            createSkill("Git")
        ],

        limitations: [],

        ...overrides
    };
}

function createProfile(overrides = {}) {
    return {
        languages: [
            "CSS",
            "JavaScript"
        ],

        experience: "Beginner",

        weekly_hours: 7,

        ...overrides
    };
}

// =============================================
// EXPERIENCE NORMALIZATION
// =============================================

test("normalizes beginner experience", () => {
    assert.equal(
        normalizeExperience("beginner"),
        "Beginner"
    );
});

test("normalizes intermediate experience", () => {
    assert.equal(
        normalizeExperience(" INTERMEDIATE "),
        "Intermediate"
    );
});

test("normalizes advanced experience", () => {
    assert.equal(
        normalizeExperience("advanced"),
        "Advanced"
    );
});

test("supports novice and expert aliases", () => {
    assert.equal(
        normalizeExperience("novice"),
        "Beginner"
    );

    assert.equal(
        normalizeExperience("expert"),
        "Advanced"
    );
});

test("handles unknown experience safely", () => {
    assert.equal(
        normalizeExperience(null),
        "Unknown"
    );

    assert.equal(
        normalizeExperience("unrecognized"),
        "Unknown"
    );
});

test("reads the saved database experience field", () => {
    const profile = normalizeLearningProfile(
        createAssessment(),
        createProfile({
            experience: "Intermediate"
        })
    );

    assert.equal(
        profile.experienceLevel,
        "Intermediate"
    );
});

test("falls back to assessed experience", () => {
    const profile = normalizeLearningProfile(
        createAssessment()
    );

    assert.equal(
        profile.experienceLevel,
        "Beginner"
    );
});

test("reads weekly availability from the database profile", () => {
    const profile = normalizeLearningProfile(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        profile.weeklyHours,
        7
    );
});

test("supports numeric string weekly availability", () => {
    const profile = normalizeLearningProfile(
        createAssessment(),
        createProfile({
            weekly_hours: "7"
        })
    );

    assert.equal(
        profile.weeklyHours,
        7
    );
});

test("rejects invalid weekly availability", () => {
    for (const value of [
        -1,
        0,
        200,
        "invalid",
        "",
        true,
        null
    ]) {
        const profile =
            normalizeLearningProfile(
                createAssessment(),
                createProfile({
                    weekly_hours: value
                })
            );

        assert.equal(
            profile.weeklyHours,
            null
        );
    }
});

test("preserves listed profile skills", () => {
    const profile = normalizeLearningProfile(
        createAssessment(),
        createProfile()
    );

    assert.deepEqual(
        profile.listedSkills,
        ["CSS", "JavaScript"]
    );
});

// =============================================
// KNOWLEDGE STATUS
// =============================================

test("preserves known knowledge statuses", () => {
    assert.equal(
        normalizeKnowledgeStatus({
            knowledgeStatus: "not-listed"
        }),
        "not-listed"
    );
});

test("handles unsupported knowledge statuses", () => {
    assert.equal(
        normalizeKnowledgeStatus({
            knowledgeStatus: "unsupported"
        }),
        "unknown"
    );
});

test("does not describe unlisted skills as confirmed unknown", () => {
    const explanation =
        explainKnowledgeStatus("not-listed");

    assert.match(
        explanation,
        /may already know/i
    );
});

test("distinguishes explicitly unknown skills", () => {
    const explanation =
        explainKnowledgeStatus(
            "self-reported-not-known"
        );

    assert.match(
        explanation,
        /explicitly reports/i
    );
});

test("explains conflicting profile information", () => {
    assert.match(
        explainKnowledgeStatus(
            "conflicting-profile-data"
        ),
        /conflicting/i
    );
});

// =============================================
// PRIORITY CLASSIFICATION
// =============================================

test("prioritizes missing required skills as essential", () => {
    assert.equal(
        determineLearningPriority(
            createSkill("HTML"),
            "missing"
        ),
        "essential"
    );
});

test("prioritizes partially matched skills as recommended", () => {
    assert.equal(
        determineLearningPriority(
            createSkill(
                "Responsive Design",
                "partial"
            ),
            "partial"
        ),
        "recommended"
    );
});

test("treats matched skills as optional review", () => {
    assert.equal(
        determineLearningPriority(
            createSkill("CSS", "matched"),
            "matched"
        ),
        "optional"
    );
});

test("does not prioritize explicitly optional requirements as essential", () => {
    assert.equal(
        determineLearningPriority(
            createSkill("Git", "missing", {
                requirementStatus: "optional"
            }),
            "missing"
        ),
        "optional"
    );
});

test("treats supporting requirements as optional", () => {
    assert.equal(
        determineLearningPriority(
            createSkill("Documentation", "missing", {
                requirementStatus: "supporting"
            }),
            "missing"
        ),
        "optional"
    );
});

// =============================================
// LEARNING GUIDES
// =============================================

test("provides a curated HTML learning guide", () => {
    const guide = getLearningGuide("HTML");

    assert.equal(
        guide.guideSource,
        "curated-knowledge-base"
    );

    assert.ok(guide.topics.length > 0);
    assert.ok(guide.practice.length > 0);
    assert.ok(guide.readiness.length > 0);
});

test("provides curated accessibility guidance", () => {
    const guide =
        getLearningGuide("Accessibility");

    assert.ok(
        guide.topics.includes(
            "Keyboard navigation"
        )
    );
});

test("provides curated Git guidance", () => {
    const guide = getLearningGuide("Git");

    assert.ok(
        guide.topics.includes("Branches")
    );
});

test("supports case-insensitive learning guide lookup", () => {
    assert.deepEqual(
        getLearningGuide("javascript"),
        getLearningGuide("JavaScript")
    );
});

test("covers every current personalized skill definition", () => {
    const skills = [
        "HTML",
        "CSS",
        "JavaScript",
        "TypeScript",
        "React",
        "Node.js",
        "Express",
        "Python",
        "Java",
        "C",
        "C++",
        "C#",
        "Go",
        "Rust",
        "PHP",
        "SQL",
        "PostgreSQL",
        "MySQL",
        "MongoDB",
        "REST API",
        "Git",
        "Docker",
        "Responsive Design",
        "DOM Manipulation",
        "Accessibility",
        "Web Performance",
        "Testing",
        "Documentation"
    ];

    for (const skill of skills) {
        const guide = getLearningGuide(skill);

        assert.equal(
            guide.guideSource,
            "curated-knowledge-base",
            `Missing curated guide for ${skill}`
        );

        assert.ok(guide.topics.length > 0);
        assert.ok(guide.practice);
        assert.ok(guide.readiness);
    }
});

test("provides a fallback for unsupported skills", () => {
    const guide =
        getLearningGuide("Custom Framework");

    assert.equal(
        guide.guideSource,
        "generic-fallback"
    );

    assert.match(
        guide.practice,
        /Custom Framework/
    );
});

test("does not expose mutable knowledge base arrays", () => {
    const guide = getLearningGuide("HTML");

    guide.topics.push("Unexpected topic");

    assert.ok(
        !getLearningGuide("HTML")
            .topics.includes(
                "Unexpected topic"
            )
    );
});

// =============================================
// EXPERIENCE-BASED GUIDANCE
// =============================================

test("provides foundational guidance for beginners", () => {
    const result = createExperienceGuidance(
        "Beginner",
        "missing"
    );

    assert.match(
        result,
        /fundamentals/i
    );
});

test("provides targeted guidance for intermediate developers", () => {
    const result = createExperienceGuidance(
        "Intermediate",
        "missing"
    );

    assert.match(
        result,
        /selectively/i
    );
});

test("provides focused guidance for advanced developers", () => {
    const result = createExperienceGuidance(
        "Advanced",
        "missing"
    );

    assert.match(
        result,
        /targeted experiment/i
    );
});

test("uses general guidance for unknown experience", () => {
    const result = createExperienceGuidance(
        "Unknown",
        "missing"
    );

    assert.match(
        result,
        /assess your current knowledge/i
    );
});

test("connects preparation to existing related skills", () => {
    const result = createExperienceGuidance(
        "Beginner",
        "partial",
        ["CSS"]
    );

    assert.match(result, /CSS/);
});

test("does not force foundational learning for matched skills", () => {
    const result = createExperienceGuidance(
        "Beginner",
        "matched"
    );

    assert.match(
        result,
        /existing knowledge/i
    );
});

// =============================================
// ACTIONABLE PREPARATION
// =============================================

test("starts unlisted skill preparation with self-assessment", () => {
    const steps = createSkillPreparationSteps(
        "HTML",
        "not-listed",
        "missing",
        getLearningGuide("HTML"),
        "Beginner"
    );

    assert.equal(
        steps[0].action,
        "self-assess"
    );
});

test("clarifies conflicting information before learning", () => {
    const steps = createSkillPreparationSteps(
        "HTML",
        "conflicting-profile-data",
        "missing",
        getLearningGuide("HTML"),
        "Beginner"
    );

    assert.equal(
        steps[0].action,
        "clarify-profile"
    );
});

test("builds on transferable skills for partial matches", () => {
    const steps = createSkillPreparationSteps(
        "Responsive Design",
        "related-skill-listed",
        "partial",
        getLearningGuide("Responsive Design"),
        "Beginner"
    );

    assert.equal(
        steps[0].action,
        "identify-transferable-knowledge"
    );
});

test("includes a practical exercise", () => {
    const steps = createSkillPreparationSteps(
        "HTML",
        "not-listed",
        "missing",
        getLearningGuide("HTML"),
        "Beginner"
    );

    assert.ok(
        steps.some(
            step => step.action === "practice"
        )
    );
});

test("connects learning to the selected issue", () => {
    const steps = createSkillPreparationSteps(
        "HTML",
        "not-listed",
        "missing",
        getLearningGuide("HTML"),
        "Beginner"
    );

    assert.ok(
        steps.some(
            step =>
                step.action ===
                "connect-to-issue"
        )
    );
});

test("provides a readiness check", () => {
    const steps = createSkillPreparationSteps(
        "HTML",
        "not-listed",
        "missing",
        getLearningGuide("HTML"),
        "Beginner"
    );

    assert.equal(
        steps.at(-1).action,
        "check-readiness"
    );
});

test("keeps matched skill preparation optional", () => {
    const steps = createSkillPreparationSteps(
        "CSS",
        "listed-in-profile",
        "matched",
        getLearningGuide("CSS"),
        "Beginner"
    );

    assert.equal(
        steps[0].action,
        "review-if-needed"
    );

    assert.ok(
        !steps.some(
            step => step.action === "practice"
        )
    );
});

// =============================================
// INDIVIDUAL LEARNING GAPS
// =============================================

test("preserves the original skill assessment reason", () => {
    const skill = createSkill("HTML");

    const gap = createLearningGap(
        skill,
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(
        gap.assessmentReason,
        skill.reason
    );
});

test("preserves issue evidence", () => {
    const skill = createSkill("HTML");

    const gap = createLearningGap(
        skill,
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.deepEqual(
        gap.evidence,
        skill.evidence
    );
});

test("does not mark unlisted skills as confirmed knowledge gaps", () => {
    const gap = createLearningGap(
        createSkill("HTML"),
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(
        gap.confirmedKnowledgeGap,
        false
    );

    assert.equal(
        gap.requiresSelfAssessment,
        true
    );
});

test("recognizes explicitly reported knowledge gaps", () => {
    const gap = createLearningGap(
        createSkill("HTML", "missing", {
            knowledgeStatus:
                "self-reported-not-known"
        }),
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(
        gap.confirmedKnowledgeGap,
        true
    );
});

test("does not treat conflicting information as confirmed lack of knowledge", () => {
    const gap = createLearningGap(
        createSkill("HTML", "missing", {
            knowledgeStatus:
                "conflicting-profile-data"
        }),
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(
        gap.confirmedKnowledgeGap,
        false
    );

    assert.equal(
        gap.requiresSelfAssessment,
        true
    );
});

test("preserves related profile skills", () => {
    const gap = createLearningGap(
        createSkill(
            "Responsive Design",
            "partial"
        ),
        "partial",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.deepEqual(
        gap.relatedProfileSkills,
        ["CSS"]
    );
});

test("rejects invalid skill entries", () => {
    assert.equal(
        createLearningGap(
            null,
            "missing",
            {
                experienceLevel: "Beginner"
            }
        ),
        null
    );
});

test("handles missing evidence without inventing evidence", () => {
    const gap = createLearningGap(
        createSkill("HTML", "missing", {
            evidence: null
        }),
        "missing",
        {
            experienceLevel: "Beginner"
        }
    );

    assert.deepEqual(
        gap.evidence,
        []
    );
});

// =============================================
// GAP COLLECTION
// =============================================

test("deduplicates repeated skills", () => {
    const assessment = createAssessment({
        missingSkills: [
            createSkill("HTML"),
            createSkill("HTML")
        ],

        matchedSkills: [],
        partiallyMatchedSkills: []
    });

    const result = collectLearningGaps(
        assessment,
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(result.length, 1);
});

test("deduplicates skill names case-insensitively", () => {
    const assessment = createAssessment({
        missingSkills: [
            createSkill("HTML"),
            createSkill("html")
        ],

        matchedSkills: [],
        partiallyMatchedSkills: []
    });

    const result = collectLearningGaps(
        assessment,
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(result.length, 1);
});

test("flags contradictory skill classifications", () => {
    const assessment = createAssessment({
        missingSkills: [
            createSkill("HTML")
        ],

        matchedSkills: [
            createSkill("HTML", "matched")
        ],

        partiallyMatchedSkills: []
    });

    const result = collectLearningGaps(
        assessment,
        {
            experienceLevel: "Beginner"
        }
    );

    assert.equal(result.length, 1);

    assert.equal(
        result[0].knowledgeStatus,
        "conflicting-profile-data"
    );

    assert.equal(
        result[0].confirmedKnowledgeGap,
        false
    );
});

test("orders essential gaps before recommended and optional items", () => {
    const result = collectLearningGaps(
        createAssessment(),
        {
            experienceLevel: "Beginner"
        }
    );

    assert.deepEqual(
        result.map(item => item.priority),
        [
            "essential",
            "essential",
            "essential",
            "recommended",
            "recommended",
            "optional",
            "optional"
        ]
    );
});

// =============================================
// AVAILABILITY GUIDANCE
// =============================================

test("handles unavailable weekly hours", () => {
    const result =
        createAvailabilityGuidance(null);

    assert.equal(
        result.weeklyHours,
        null
    );

    assert.match(
        result.guidance,
        /unknown/i
    );
});

test("provides guidance for limited availability", () => {
    const result =
        createAvailabilityGuidance(2);

    assert.match(
        result.guidance,
        /one essential learning gap/i
    );
});

test("provides guidance for moderate availability", () => {
    const result =
        createAvailabilityGuidance(7);

    assert.match(
        result.guidance,
        /divide/i
    );
});

test("provides guidance for greater availability", () => {
    const result =
        createAvailabilityGuidance(15);

    assert.match(
        result.guidance,
        /focused preparation/i
    );
});

test("does not fabricate learning completion times", () => {
    assert.equal(
        createAvailabilityGuidance(7)
            .estimatedCompletionTime,
        null
    );
});

// =============================================
// COMPLETE ROADMAP
// =============================================

test("builds an available personalized roadmap", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.assessmentStatus,
        "available"
    );

    assert.equal(
        result.analysisMethod,
        "deterministic-evidence-based"
    );
});

test("identifies essential learning gaps", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.essentialGaps.length,
        3
    );
});

test("identifies recommended learning gaps", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.recommendedGaps.length,
        2
    );
});

test("identifies optional learning items", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.optionalGaps.length,
        2
    );
});

test("maintains consistent summary counts", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.summary.totalLearningItems,
        result.summary.essentialCount +
        result.summary.recommendedCount +
        result.summary.optionalCount
    );

    assert.equal(
        result.summary.totalLearningItems,
        result.learningGaps.length
    );
});

test("counts unlisted skills separately from confirmed gaps", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.summary.unlistedSkillCount,
        3
    );

    assert.equal(
        result.summary.confirmedKnowledgeGapCount,
        0
    );
});

test("counts explicitly reported knowledge gaps", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            missingSkills: [
                createSkill("HTML", "missing", {
                    knowledgeStatus:
                        "self-reported-not-known"
                })
            ]
        }),
        createProfile()
    );

    assert.equal(
        result.summary.confirmedKnowledgeGapCount,
        1
    );
});

test("includes an ordered preparation roadmap", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.deepEqual(
        result.roadmap.map(
            stage => stage.order
        ),

        Array.from(
            {
                length: result.roadmap.length
            },
            (_, index) => index + 1
        )
    );
});

test("places essential preparation before recommended preparation", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    const essential = result.roadmap.findIndex(
        stage =>
            stage.id === "essential-preparation"
    );

    const recommended = result.roadmap.findIndex(
        stage =>
            stage.id === "recommended-preparation"
    );

    assert.ok(essential >= 0);
    assert.ok(recommended > essential);
});

test("provides actions for every roadmap stage", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.ok(
        result.roadmap.every(
            stage =>
                stage.actions.length > 0
        )
    );
});

test("personalizes roadmap guidance by experience", () => {
    const beginner = buildLearningRoadmap(
        createAssessment(),
        createProfile({
            experience: "Beginner"
        })
    );

    const advanced = buildLearningRoadmap(
        createAssessment(),
        createProfile({
            experience: "Advanced"
        })
    );

    assert.notEqual(
        beginner.essentialGaps[0]
            .experienceGuidance,

        advanced.essentialGaps[0]
            .experienceGuidance
    );
});

test("does not change learning priorities merely because experience changes", () => {
    const beginner = buildLearningRoadmap(
        createAssessment(),
        createProfile({
            experience: "Beginner"
        })
    );

    const advanced = buildLearningRoadmap(
        createAssessment(),
        createProfile({
            experience: "Advanced"
        })
    );

    assert.equal(
        beginner.summary.essentialCount,
        advanced.summary.essentialCount
    );
});

test("handles fully matched skill assessments", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            missingSkills: [],
            partiallyMatchedSkills: []
        }),
        createProfile()
    );

    assert.equal(
        result.preparationStatus,
        "no-major-gap-identified"
    );

    assert.equal(
        result.essentialGaps.length,
        0
    );
});

test("handles partially matched skills without essential gaps", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            missingSkills: []
        }),
        createProfile()
    );

    assert.equal(
        result.preparationStatus,
        "targeted-preparation-recommended"
    );
});

test("does not claim readiness when essential gaps exist", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.preparationStatus,
        "essential-preparation-to-review"
    );
});

// =============================================
// INSUFFICIENT EVIDENCE
// =============================================

test("handles unavailable skill assessments", () => {
    const result =
        buildLearningRoadmap(null);

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(
        result.learningGaps.length,
        0
    );
});

test("handles insufficient upstream evidence", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            assessmentStatus:
                "insufficient-evidence"
        })
    );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );

    assert.equal(
        result.learningGaps.length,
        0
    );
});

test("handles empty skill assessments", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            missingSkills: [],
            matchedSkills: [],
            partiallyMatchedSkills: []
        })
    );

    assert.equal(
        result.assessmentStatus,
        "insufficient-evidence"
    );
});

test("provides evidence clarification steps when evidence is insufficient", () => {
    const result =
        buildLearningRoadmap(null);

    assert.ok(
        result.roadmap.some(
            stage =>
                stage.id ===
                "clarify-requirements"
        )
    );
});

test("does not create essential learning stages without sufficient evidence", () => {
    const result =
        buildLearningRoadmap(null);

    assert.ok(
        !result.roadmap.some(
            stage =>
                stage.id ===
                "essential-preparation"
        )
    );
});

test("preserves upstream assessment limitations", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            limitations: [
                "Issue evidence is limited."
            ]
        })
    );

    assert.ok(
        result.limitations.includes(
            "Issue evidence is limited."
        )
    );
});

test("reports fallback guide limitations", () => {
    const result = buildLearningRoadmap(
        createAssessment({
            missingSkills: [
                createSkill(
                    "Custom Framework"
                )
            ]
        })
    );

    assert.ok(
        result.limitations.some(
            limitation =>
                /curated learning guides/i
                    .test(limitation)
        )
    );
});

// =============================================
// OUTPUT INTEGRITY
// =============================================

test("provides explanations for every learning item", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.ok(
        result.learningGaps.every(
            gap =>
                gap.knowledgeExplanation &&
                gap.priorityExplanation &&
                gap.experienceGuidance &&
                gap.assessmentReason
        )
    );
});

test("provides practical exercises and readiness checks", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.ok(
        result.learningGaps.every(
            gap =>
                gap.practicalExercise &&
                gap.readinessCheck &&
                gap.learningTopics.length > 0
        )
    );
});

test("does not introduce skills absent from the upstream assessment", () => {
    const assessment = createAssessment();

    const allowedSkills = new Set([
        ...assessment.missingSkills,
        ...assessment.partiallyMatchedSkills,
        ...assessment.matchedSkills
    ].map(skill => skill.skill));

    const result =
        buildLearningRoadmap(assessment);

    assert.ok(
        result.learningGaps.every(
            gap => allowedSkills.has(gap.skill)
        )
    );
});

test("does not mutate the original assessment or profile", () => {
    const assessment = createAssessment();
    const profile = createProfile();

    const originalAssessment =
        structuredClone(assessment);

    const originalProfile =
        structuredClone(profile);

    buildLearningRoadmap(
        assessment,
        profile
    );

    assert.deepEqual(
        assessment,
        originalAssessment
    );

    assert.deepEqual(
        profile,
        originalProfile
    );
});

test("produces deterministic results", () => {
    const assessment = createAssessment();
    const profile = createProfile();

    assert.deepEqual(
        buildLearningRoadmap(
            assessment,
            profile
        ),

        buildLearningRoadmap(
            assessment,
            profile
        )
    );
});

test("does not expose unsupported completion estimates", () => {
    const result = buildLearningRoadmap(
        createAssessment(),
        createProfile()
    );

    assert.equal(
        result.availability
            .estimatedCompletionTime,
        null
    );
});
