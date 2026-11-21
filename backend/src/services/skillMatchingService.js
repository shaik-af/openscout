
import { getProfile } from "./profileService.js";

const PARTIAL_SKILL_RELATIONSHIPS = {
    "Responsive Design": [
        "CSS",
        "HTML",
        "JavaScript"
    ],
    "Frontend": [
        "HTML",
        "CSS",
        "JavaScript"
    ],
    "Backend": [
        "JavaScript",
        "Java",
        "Python"
    ]
};

function normalizeSkill(skill) {
    return skill.trim().toLowerCase();
}

function compareSkills(extractedSkills, profileLanguages) {
    if (!Array.isArray(extractedSkills)) {
        throw new Error("Extracted skills must be an array");
    }

    if (!Array.isArray(profileLanguages)) {
        throw new Error("Profile languages must be an array");
    }

    const normalizedLanguages = new Set(
        profileLanguages.map(normalizeSkill)
    );

    const matchedSkills = [];
    const partialSkills = [];
    const missingSkills = [];

    for (const skill of extractedSkills) {
        const skillName = typeof skill === "string"
            ? skill
            : skill.name;

        if (typeof skillName !== "string" || !skillName.trim()) {
            continue;
        }

        const normalizedName = normalizeSkill(skillName);

        if (normalizedLanguages.has(normalizedName)) {
            matchedSkills.push(skillName);
            continue;
        }

        const relatedSkills =
            PARTIAL_SKILL_RELATIONSHIPS[skillName] || [];

        const hasRelatedSkill = relatedSkills.some(related =>
            normalizedLanguages.has(normalizeSkill(related))
        );

        if (hasRelatedSkill) {
            partialSkills.push(skillName);
        } else {
            missingSkills.push(skillName);
        }
    }

    const totalSkills =
        matchedSkills.length +
        partialSkills.length +
        missingSkills.length;

    const skillMatchScore = totalSkills === 0
        ? 0
        : Math.round(
            (
                matchedSkills.length +
                partialSkills.length * 0.5
            ) / totalSkills * 100
        );

    return {
        matchedSkills,
        partialSkills,
        missingSkills,
        skillMatchScore
    };
}

async function analyzeSkillMatch(userId, extractedSkills) {
    if (!userId || typeof userId !== "string") {
        throw new Error("A valid userId is required");
    }

    const profile = await getProfile(userId);

    if (!profile) {
        throw new Error("Developer profile not found");
    }

    const result = compareSkills(
        extractedSkills,
        profile.languages
    );

    return {
        userId: profile.user_id,
        matchedSkills: result.matchedSkills,
        partialSkills: result.partialSkills,
        missingSkills: result.missingSkills,
        skillMatchScore: result.skillMatchScore
    };
}

export {
    compareSkills,
    analyzeSkillMatch
};
