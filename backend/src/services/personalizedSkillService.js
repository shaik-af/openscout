// =============================================
// OPENSCOUT - PERSONALIZED SKILL ANALYSIS
// =============================================

// =============================================
// SKILL DEFINITIONS
// =============================================

const SKILL_DEFINITIONS = [
    {
        name: "HTML",
        aliases: ["html", "html5"],
        patterns: [
            /\bhtml5?\b/i,
            /\bsemantic markup\b/i,
            /\bhtml elements?\b/i,
            /\bhtml attributes?\b/i,
            /\banchor tags?\b/i,
            /\bindex\.html\b/i
        ],
        related: []
    },
    {
        name: "CSS",
        aliases: ["css", "css3"],
        patterns: [
            /\bcss3?\b/i,
            /\bstylesheets?\b/i,
            /\bcss selectors?\b/i,
            /\bstyle rules?\b/i,
            /\blogo rules?\b/i,
            /\bmedia queries\b/i,
            /\bselector specificity\b/i,
            /\bflexbox\b/i,
            /\bcss grid\b/i,
            /\bstyle\.css\b/i
        ],
        related: []
    },
    {
        name: "JavaScript",
        aliases: ["javascript", "js", "ecmascript"],
        patterns: [
            /\bjavascript\b/i,
            /\bjs\b/i,
            /\brequestAnimationFrame\b/i,
            /\baddEventListener\b/i,
            /\bquerySelector(?:All)?\b/i,
            /\bgetElementById\b/i,
            /\bJSON\.parse\b/i,
            /\bJSON\.stringify\b/i,
            /\bIntersectionObserver\b/i
        ],
        related: ["TypeScript"]
    },
    {
        name: "TypeScript",
        aliases: ["typescript", "ts"],
        patterns: [
            /\btypescript\b/i,
            /\btsconfig\.json\b/i
        ],
        related: ["JavaScript"]
    },
    {
        name: "React",
        aliases: ["react", "reactjs", "react.js"],
        patterns: [
            /\breact(?:js|\.js)?\b/i,
            /\bjsx\b/i,
            /\buseState\b/i,
            /\buseEffect\b/i
        ],
        related: ["JavaScript", "TypeScript"]
    },
    {
        name: "Node.js",
        aliases: ["node", "nodejs", "node.js"],
        patterns: [
            /\bnode\.js\b/i,
            /\bnodejs\b/i,
            /\bnode runtime\b/i
        ],
        related: ["JavaScript", "TypeScript"]
    },
    {
        name: "Express",
        aliases: ["express", "expressjs", "express.js"],
        patterns: [
            /\bexpress\.js\b/i,
            /\bexpressjs\b/i,
            /\bexpress middleware\b/i
        ],
        related: ["Node.js", "JavaScript"]
    },
    {
        name: "Python",
        aliases: ["python", "python3"],
        patterns: [/\bpython3?\b/i],
        related: []
    },
    {
        name: "Java",
        aliases: ["java"],
        patterns: [/\bjava\b/i],
        related: []
    },
    {
        name: "C",
        aliases: ["c", "c language"],
        patterns: [/\bc programming\b/i],
        related: ["C++"]
    },
    {
        name: "C++",
        aliases: ["c++", "cpp"],
        patterns: [/\bc\+\+(?!\w)/i],
        related: ["C"]
    },
    {
        name: "C#",
        aliases: ["c#", "csharp"],
        patterns: [/\bc#(?!\w)/i, /\bcsharp\b/i],
        related: []
    },
    {
        name: "Go",
        aliases: ["go", "golang"],
        patterns: [
            /\bgolang\b/i,
            /\bgo programming\b/i,
            /\bgo\.mod\b/i
        ],
        related: []
    },
    {
        name: "Rust",
        aliases: ["rust"],
        patterns: [/\brust\b/i, /\bcargo\.toml\b/i],
        related: []
    },
    {
        name: "PHP",
        aliases: ["php"],
        patterns: [/\bphp\b/i],
        related: []
    },
    {
        name: "SQL",
        aliases: ["sql"],
        patterns: [
            /\bsql\b/i,
            /\bsql queries\b/i
        ],
        related: ["PostgreSQL", "MySQL"]
    },
    {
        name: "PostgreSQL",
        aliases: ["postgresql", "postgres", "psql"],
        patterns: [
            /\bpostgresql\b/i,
            /\bpostgres\b/i
        ],
        related: ["SQL", "MySQL"]
    },
    {
        name: "MySQL",
        aliases: ["mysql"],
        patterns: [/\bmysql\b/i],
        related: ["SQL", "PostgreSQL"]
    },
    {
        name: "MongoDB",
        aliases: ["mongodb", "mongo"],
        patterns: [/\bmongodb\b/i],
        related: []
    },
    {
        name: "REST API",
        aliases: ["rest api", "rest", "restful api"],
        patterns: [
            /\brest(?:ful)?\s+apis?\b/i,
            /\bapi endpoints?\b/i,
            /\bhttp endpoints?\b/i
        ],
        related: ["Express", "Node.js"]
    },
    {
        name: "Git",
        aliases: ["git"],
        patterns: [
            /\bgit\b/i,
            /\borigin\/(?:main|master)\b/i,
            /\bworking tree\b/i,
            /\bmerge conflicts?\b/i
        ],
        related: []
    },
    {
        name: "Docker",
        aliases: ["docker"],
        patterns: [
            /\bdocker\b/i,
            /\bdockerfile\b/i
        ],
        related: []
    },
    {
        name: "Responsive Design",
        aliases: [
            "responsive design",
            "responsive web design"
        ],
        patterns: [
            /\bresponsive\b/i,
            /\bmobile layouts?\b/i,
            /\bmedia queries\b/i,
            /\bhorizontal overflow\b/i
        ],
        related: ["CSS"]
    },
    {
        name: "DOM Manipulation",
        aliases: [
            "dom manipulation",
            "dom",
            "document object model"
        ],
        patterns: [
            /\bdom manipulation\b/i,
            /\bquerySelector\b/i,
            /\baddEventListener\b/i,
            /\bIntersectionObserver\b/i,
            /\bpointermove\b/i
        ],
        related: ["JavaScript"]
    },
    {
        name: "Accessibility",
        aliases: [
            "accessibility",
            "a11y",
            "wcag"
        ],
        patterns: [
            /\baccessibility\b/i,
            /\ba11y\b/i,
            /\bwcag\b/i,
            /\baria-[a-z-]+\b/i,
            /\bscreen[- ]reader\b/i,
            /\bkeyboard-only\b/i,
            /\breduced motion\b/i
        ],
        related: []
    },
    {
        name: "Web Performance",
        aliases: [
            "web performance",
            "performance optimization"
        ],
        patterns: [
            /\bweb performance\b/i,
            /\bperformance optimization\b/i,
            /\bperformance constraints\b/i,
            /\brequestAnimationFrame\b/i,
            /\baddEventListener\b/i,
            /\bquerySelector(?:All)?\b/i,
            /\bgetElementById\b/i,
            /\bJSON\.parse\b/i,
            /\bJSON\.stringify\b/i,
            /\bpassive scroll listener\b/i
        ],
        related: ["JavaScript", "CSS"]
    },
    {
        name: "Testing",
        aliases: [
            "testing",
            "unit testing",
            "software testing"
        ],
        patterns: [
            /\bunit tests?\b/i,
            /\bintegration tests?\b/i,
            /\btest coverage\b/i,
            /\btest suite\b/i,
            /\bregression tests?\b/i
        ],
        related: []
    },
    {
        name: "Documentation",
        aliases: [
            "documentation",
            "technical writing"
        ],
        patterns: [
            /\bupdate (?:the )?documentation\b/i,
            /\bwrite documentation\b/i,
            /\bfix (?:the )?documentation\b/i,
            /\bdocumentation (?:update|fix)\b/i
        ],
        related: []
    }
];

// =============================================
// NORMALIZATION
// =============================================

function normalizeSkillKey(value) {
    if (typeof value !== "string") {
        return "";
    }

    return value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

const aliasMap = new Map();

for (const definition of SKILL_DEFINITIONS) {
    aliasMap.set(
        normalizeSkillKey(definition.name),
        definition.name
    );

    for (const alias of definition.aliases) {
        aliasMap.set(
            normalizeSkillKey(alias),
            definition.name
        );
    }
}

function canonicalizeSkill(value) {
    const key = normalizeSkillKey(value);

    if (!key) {
        return null;
    }

    return aliasMap.get(key) ?? value.trim();
}

function normalizeSkillList(values) {
    if (!Array.isArray(values)) {
        return [];
    }

    const unique = new Map();

    for (const item of values) {
        const value =
            typeof item === "string"
                ? item
                : item?.name ?? item?.skill;

        const skill = canonicalizeSkill(value);

        if (skill) {
            unique.set(
                normalizeSkillKey(skill),
                skill
            );
        }
    }

    return [...unique.values()];
}

// =============================================
// SERVICE ERRORS
// =============================================

function createSkillAnalysisError(
    message,
    code,
    status
) {
    const error = new Error(message);

    error.code = code;
    error.status = status;
    error.statusCode = status;

    return error;
}

// =============================================
// PROFILE NORMALIZATION
// =============================================

function normalizeDeveloperProfile(profile) {
    if (
        !profile ||
        typeof profile !== "object" ||
        Array.isArray(profile)
    ) {
        throw createSkillAnalysisError(
            "Developer profile was not found.",
            "PROFILE_NOT_FOUND",
            404
        );
    }

    const listedSkills = normalizeSkillList([
        ...(Array.isArray(profile.languages)
            ? profile.languages
            : []),

        ...(Array.isArray(profile.skills)
            ? profile.skills
            : []),

        ...(Array.isArray(profile.technologies)
            ? profile.technologies
            : []),

        ...(Array.isArray(profile.frameworks)
            ? profile.frameworks
            : [])
    ]);

    const explicitlyUnknownSkills =
        normalizeSkillList(
            profile.explicitlyUnknownSkills
        );

    const listedKeys = new Set(
        listedSkills.map(normalizeSkillKey)
    );

    const conflictingSkills =
        explicitlyUnknownSkills.filter(
            skill =>
                listedKeys.has(
                    normalizeSkillKey(skill)
                )
        );

    return {
        listedSkills,
        explicitlyUnknownSkills,
        conflictingSkills,

        experienceLevel:
            profile.experienceLevel ??
            profile.experience_level ??
            profile.experience ?? null,

        interests:
            Array.isArray(profile.interests)
                ? profile.interests.filter(
                    value => typeof value === "string"
                )
                : []
    };
}

// =============================================
// ISSUE EVIDENCE EXTRACTION
// =============================================

function extractIssueSections(description) {
    if (typeof description !== "string") {
        return [];
    }

    const sections = [];
    let heading = "";
    let excluded = false;

    for (const rawLine of description.split(/\r?\n/)) {
        const line = rawLine.trim();

        if (!line) {
            continue;
        }

        const headingMatch =
            line.match(/^#{1,6}\s+(.+)$/);

        if (headingMatch) {
            heading = headingMatch[1];

            excluded =
                /out of scope|non-goals?|not required|excluded/i
                    .test(heading);

            continue;
        }

        if (excluded) {
            continue;
        }

        // Ignore clearly negative requirements.
        if (
            /^(?:[-*]\s*)?(?:no\b|do not\b|don't\b|not required\b)/i
                .test(line)
        ) {
            continue;
        }

        sections.push({
            source: "issue-description",
            section: heading || null,
            text: line
        });
    }

    return sections;
}

function createEvidenceEntries(analysisEvidence) {
    const issue = analysisEvidence?.issue;

    if (
        !issue ||
        typeof issue !== "object" ||
        Array.isArray(issue)
    ) {
        throw createSkillAnalysisError(
            "Valid issue evidence is required.",
            "INVALID_ISSUE_EVIDENCE",
            400
        );
    }

    const entries = [];

    if (
        typeof issue.title === "string" &&
        issue.title.trim()
    ) {
        entries.push({
            source: "issue-title",
            section: null,
            text: issue.title.trim()
        });
    }

    const description =
        typeof issue.description === "string"
            ? issue.description
            : issue.body;

    entries.push(
        ...extractIssueSections(description)
    );

    if (Array.isArray(issue.labels)) {
        for (const label of issue.labels) {
            const text =
                typeof label === "string"
                    ? label
                    : label?.name;

            if (
                typeof text === "string" &&
                text.trim()
            ) {
                entries.push({
                    source: "issue-label",
                    section: null,
                    text: text.trim()
                });
            }
        }
    }

    return entries;
}

// =============================================
// EVIDENCE HELPERS
// =============================================

function createEvidenceExcerpt(text, match) {
    const maxLength = 240;

    if (text.length <= maxLength) {
        return text;
    }

    const index = match.index ?? 0;

    const start = Math.max(
        0,
        index - 80
    );

    const end = Math.min(
        text.length,
        start + maxLength
    );

    return (
        (start > 0 ? "..." : "") +
        text.slice(start, end) +
        (end < text.length ? "..." : "")
    );
}

function findVerifiedFileReferences(
    entries,
    repositoryTree
) {
    if (
        !repositoryTree?.available ||
        !Array.isArray(repositoryTree.files)
    ) {
        return [];
    }

    const issueText = entries
        .filter(entry =>
            entry.source === "issue-description" ||
            entry.source === "issue-title"
        )
        .map(entry => entry.text)
        .join("\n");

    const references = new Set();

    for (const file of repositoryTree.files) {
        if (
            file?.verified !== true ||
            typeof file.path !== "string" ||
            !file.path.trim()
        ) {
            continue;
        }

        const escapedPath = file.path.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        const pattern = new RegExp(
            `(?:^|[^\\w./-])${escapedPath}(?=$|[^\\w./-])`
        );

        if (pattern.test(issueText)) {
            references.add(file.path);
        }
    }

    return [...references];
}

// =============================================
// REQUIRED SKILL EXTRACTION
// =============================================

function extractRequiredSkills(analysisEvidence) {
    const entries =
        createEvidenceEntries(analysisEvidence);

    const requiredSkills = [];

    const verifiedReferences =
        findVerifiedFileReferences(
            entries,
            analysisEvidence?.repositoryTree
        );

    const extensionSkills = {
        ".html": "HTML",
        ".htm": "HTML",
        ".css": "CSS",
        ".js": "JavaScript",
        ".mjs": "JavaScript",
        ".cjs": "JavaScript",
        ".ts": "TypeScript",
        ".jsx": "React",
        ".tsx": "TypeScript",
        ".py": "Python",
        ".java": "Java",
        ".go": "Go",
        ".rs": "Rust",
        ".php": "PHP",
        ".rb": "Ruby",
        ".cpp": "C++",
        ".c": "C"
    };

    const repositoryLanguage =
        canonicalizeSkill(
            analysisEvidence?.repository?.language
        );

    for (const definition of SKILL_DEFINITIONS) {
        const evidence = [];
        const seen = new Set();

        for (const entry of entries) {
            let matched = null;

            for (const pattern of definition.patterns) {
                matched = entry.text.match(pattern);

                if (matched) {
                    break;
                }
            }

            // Exact aliases are useful for GitHub labels.
            if (
                !matched &&
                entry.source === "issue-label" &&
                canonicalizeSkill(entry.text) ===
                    definition.name
            ) {
                matched = [entry.text];
                matched.index = 0;
            }

            if (!matched) {
                continue;
            }

            const excerpt = createEvidenceExcerpt(
                entry.text,
                matched
            );

            const key =
                `${entry.source}:${excerpt}`;

            if (seen.has(key)) {
                continue;
            }

            seen.add(key);

            evidence.push({
                source: entry.source,
                section: entry.section,
                matchedText: matched[0],
                excerpt
            });

            if (evidence.length >= 5) {
                break;
            }
        }

        // Explicitly referenced files verified against
        // the repository tree provide additional evidence.
        for (const path of verifiedReferences) {
            const extension =
                path.match(/\.[a-z0-9]+$/i)?.[0]
                    ?.toLowerCase();

            if (
                extensionSkills[extension] !== definition.name
            ) {
                continue;
            }

            evidence.push({
                source: "verified-file-reference",
                section: null,
                matchedText: path,
                excerpt:
                    `Issue explicitly references verified file: ${path}`
            });
        }

        // Repository language alone does not establish
        // that a skill is required for this issue.
        if (evidence.length === 0) {
            continue;
        }

        if (
            repositoryLanguage === definition.name
        ) {
            evidence.push({
                source: "repository-language",
                section: null,
                matchedText: repositoryLanguage,
                excerpt:
                    `Repository primary language: ${repositoryLanguage}`
            });
        }

        requiredSkills.push({
            skill: definition.name,
            requirementStatus: "likely-required",
            evidence
        });
    }

    return requiredSkills;
}

// =============================================
// SKILL CLASSIFICATION
// =============================================

function classifyRequiredSkill(
    requirement,
    normalizedProfile
) {
    const skill = canonicalizeSkill(
        requirement.skill
    );

    const skillKey = normalizeSkillKey(skill);

    const listedSkills =
        normalizedProfile.listedSkills;

    const exactMatch = listedSkills.find(
        listed =>
            normalizeSkillKey(listed) === skillKey
    );

    const explicitlyUnknown =
        normalizedProfile.explicitlyUnknownSkills.some(
            listed =>
                normalizeSkillKey(listed) === skillKey
        );

    const base = {
        skill,
        requirementStatus:
            requirement.requirementStatus ??
            "likely-required",

        evidence: requirement.evidence ?? []
    };

    // Conflicting self-reported information.
    if (exactMatch && explicitlyUnknown) {
        return {
            ...base,
            category: "missing",
            knowledgeStatus: "conflicting-profile-data",
            matchedProfileSkills: [exactMatch],
            reason:
                `${skill} has conflicting declarations ` +
                "in your profile. Your knowledge cannot " +
                "be reliably assessed."
        };
    }

    // Exact or alias match.
    if (exactMatch) {
        return {
            ...base,
            category: "matched",
            knowledgeStatus: "listed-in-profile",
            matchedProfileSkills: [exactMatch],
            reason:
                `${skill} is explicitly listed ` +
                "in your developer profile."
        };
    }

    // Explicitly declared lack of knowledge.
    if (explicitlyUnknown) {
        return {
            ...base,
            category: "missing",
            knowledgeStatus:
                "self-reported-not-known",

            matchedProfileSkills: [],
            reason:
                `Your profile explicitly indicates ` +
                `that you do not currently know ${skill}.`
        };
    }

    const definition = SKILL_DEFINITIONS.find(
        item =>
            normalizeSkillKey(item.name) === skillKey
    );

    const relatedKeys = new Set(
        (definition?.related ?? [])
            .map(normalizeSkillKey)
    );

    const relatedMatches = listedSkills.filter(
        listed =>
            relatedKeys.has(
                normalizeSkillKey(listed)
            )
    );

    // Related knowledge is not an exact match.
    if (relatedMatches.length > 0) {
        return {
            ...base,
            category: "partial",
            knowledgeStatus: "related-skill-listed",
            matchedProfileSkills: relatedMatches,
            reason:
                `${relatedMatches.join(", ")} ` +
                `provides a related foundation for ${skill}, ` +
                `but ${skill} itself is not listed ` +
                "in your profile."
        };
    }

    // Absence from a profile is not proof of ignorance.
    return {
        ...base,
        category: "missing",
        knowledgeStatus: "not-listed",
        matchedProfileSkills: [],
        reason:
            `${skill} is not listed in your saved profile. ` +
            "Your actual knowledge of this skill is unknown."
    };
}

// =============================================
// PERSONALIZED SKILL ASSESSMENT
// =============================================

function assessPersonalizedSkills(
    analysisEvidence,
    profile
) {
    const normalizedProfile =
        normalizeDeveloperProfile(profile);

    const entries =
        createEvidenceEntries(analysisEvidence);

    const requiredSkills =
        extractRequiredSkills(analysisEvidence);

    const assessments = requiredSkills.map(
        requirement =>
            classifyRequiredSkill(
                requirement,
                normalizedProfile
            )
    );

    const matchedSkills = assessments.filter(
        item => item.category === "matched"
    );

    const partiallyMatchedSkills =
        assessments.filter(
            item => item.category === "partial"
        );

    const missingSkills = assessments.filter(
        item => item.category === "missing"
    );

    const total = assessments.length;

    const limitations = [];

    const upstreamLimitations =
        analysisEvidence?.evidence?.limitations;

    if (Array.isArray(upstreamLimitations)) {
        limitations.push(...upstreamLimitations);
    }

    if (
        normalizedProfile.listedSkills.length === 0
    ) {
        limitations.push(
            "The developer profile contains no listed skills."
        );
    }

    if (total === 0) {
        limitations.push(
            "No likely required skills could be identified."
        );
    }

    if (
        normalizedProfile.conflictingSkills.length > 0
    ) {
        limitations.push(
            "Conflicting profile declarations: " +
            normalizedProfile.conflictingSkills.join(", ")
        );
    }

    limitations.push(
        "Skill requirements are inferred using " +
        "deterministic issue-evidence rules."
    );

    limitations.push(
        "Listed skills are self-reported and do not " +
        "establish proficiency."
    );

    limitations.push(
        "Unlisted skills do not prove a lack of knowledge."
    );

    return {
        assessmentStatus:
            total > 0
                ? "available"
                : "insufficient-evidence",

        analysisMethod: "deterministic-evidence-based",

        profile: {
            listedSkills:
                normalizedProfile.listedSkills,

            experienceLevel:
                normalizedProfile.experienceLevel
        },

        requiredSkills,

        matchedSkills,

        partiallyMatchedSkills,

        missingSkills,

        summary: {
            totalRequiredSkills: total,

            matchedCount:
                matchedSkills.length,

            partialCount:
                partiallyMatchedSkills.length,

            missingCount:
                missingSkills.length,

            unlistedCount:
                missingSkills.filter(
                    item =>
                        item.knowledgeStatus === "not-listed"
                ).length,

            explicitlyUnknownCount:
                missingSkills.filter(
                    item =>
                        item.knowledgeStatus ===
                        "self-reported-not-known"
                ).length,

            conflictingCount:
                missingSkills.filter(
                    item =>
                        item.knowledgeStatus ===
                        "conflicting-profile-data"
                ).length,

            exactMatchPercentage:
                total > 0
                    ? Math.round(
                        matchedSkills.length /
                        total * 100
                    )
                    : null
        },

        verifiedReferencedFiles:
            findVerifiedFileReferences(
                entries,
                analysisEvidence.repositoryTree
            ),

        limitations
    };
}

// =============================================
// SAVED PROFILE RETRIEVAL
// =============================================

async function getPersonalizedSkillAnalysis(
    userId,
    analysisEvidence,
    options = {}
) {
    if (
        typeof userId !== "string" ||
        !userId.trim()
    ) {
        throw createSkillAnalysisError(
            "A valid userId is required.",
            "INVALID_USER_ID",
            400
        );
    }

    const { loadProfile } = options;

    if (typeof loadProfile !== "function") {
        throw createSkillAnalysisError(
            "A saved profile loader is required.",
            "PROFILE_LOADER_REQUIRED",
            500
        );
    }

    // The loader must return the saved profile object
    // or null when no profile exists.
    const profile = await loadProfile(
        userId.trim()
    );

    if (!profile) {
        throw createSkillAnalysisError(
            "Developer profile was not found.",
            "PROFILE_NOT_FOUND",
            404
        );
    }

    return assessPersonalizedSkills(
        analysisEvidence,
        profile
    );
}

// =============================================
// EXPORTS
// =============================================

export {
    canonicalizeSkill,
    normalizeSkillList,
    normalizeDeveloperProfile,
    extractRequiredSkills,
    classifyRequiredSkill,
    assessPersonalizedSkills,
    getPersonalizedSkillAnalysis
};