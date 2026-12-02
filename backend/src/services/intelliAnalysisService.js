import {
    buildContributionWorkspace
} from "./contributionWorkspaceService.js";

import { getProfile } from "./profileService.js";

import {
    getAnalysisEvidence,
    validateAnalysisLocation
} from "./analysisEvidenceService.js";

import {
    assessPersonalizedSkills
} from "./personalizedSkillService.js";

import * as difficultyModule
    from "./difficultyAnalysisService.js";

import {
    identifyRelevantFiles
} from "./relevantFilesService.js";

import * as learningModule
    from "./learningGapService.js";

import {
    generateAnalysisRecommendation
} from "./analysisRecommendationService.js";

const ANALYSIS_METHOD = "deterministic-evidence-based";
const REPORT_VERSION = "1.0.0";

function createAnalysisError(message, code, status = 500) {
    const error = new Error(message);

    error.code = code;
    error.status = status;

    return error;
}

function validateUserId(userId) {
    if (
        typeof userId !== "string" ||
        !userId.trim()
    ) {
        throw createAnalysisError(
            "A valid userId is required",
            "INVALID_USER_ID",
            400
        );
    }

    return userId.trim();
}

function resolveService(module, names, serviceName) {
    for (const name of names) {
        if (typeof module[name] === "function") {
            return module[name];
        }
    }

    throw createAnalysisError(
        `${serviceName} interface could not be resolved. Available exports: ${Object.keys(module).join(", ")}`,
        "ANALYSIS_SERVICE_INTERFACE_MISMATCH"
    );
}

function defaultDifficultyAnalyzer(
    evidence,
    profile,
    skillAnalysis
) {
    const analyze = resolveService(
        difficultyModule,
        [
            "assessDifficulty",
            "assessDifficultyAnalysis",
            "analyzeDifficulty",
            "analyzeIssueDifficulty",
            "analyzeDifficultyAndChallenges",
            "assessDifficultyAndChallenges",
            "generateDifficultyAnalysis"
        ],
        "Difficulty analysis"
    );

    return analyze(
        evidence,
        profile,
        skillAnalysis
    );
}

function defaultLearningAnalyzer(
    skillAnalysis,
    profile,
    difficultyAnalysis
) {
    const analyze = resolveService(
        learningModule,
        [
            "generateLearningRoadmap",
            "generatePreparationRoadmap",
            "analyzeLearningGaps",
            "assessLearningGaps",
            "buildLearningRoadmap",
            "createLearningRoadmap",
            "generateLearningGapAnalysis"
        ],
        "Learning gap analysis"
    );

    return analyze(
        skillAnalysis,
        profile,
        difficultyAnalysis
    );
}

function validateSection(section, name) {
    if (
        !section ||
        typeof section !== "object" ||
        Array.isArray(section)
    ) {
        throw createAnalysisError(
            `${name} returned an invalid analysis section`,
            "INVALID_ANALYSIS_SECTION"
        );
    }

    return section;
}

function collectLimitations(...sections) {
    const limitations = [];

    for (const section of sections) {
        if (Array.isArray(section?.limitations)) {
            limitations.push(
                ...section.limitations.filter(
                    item =>
                        typeof item === "string" &&
                        item.trim()
                )
            );
        }
    }

    return [...new Set(limitations)];
}

function buildProfileSummary(profile, skillAnalysis) {
    return {
        listedSkills:
            skillAnalysis.profile?.listedSkills ?? [],

        experienceLevel:
            skillAnalysis.profile?.experienceLevel ??
            profile.experience ??
            profile.experienceLevel ??
            null,

        preferredDifficulty:
            profile.preferred_difficulty ??
            profile.preferredDifficulty ??
            null,

        weeklyHours:
            profile.weekly_hours ??
            profile.weeklyHours ??
            null,

        alreadyContributed:
            profile.already_contributed ??
            profile.alreadyContributed ??
            null
    };
}

function buildIssueSummary(evidence) {
    const issue = evidence.issue ?? {};

    return {
        number: issue.number ?? null,
        title: issue.title ?? null,
        state: issue.state ?? null,

        url:
            issue.issueUrl ??
            issue.htmlUrl ??
            issue.html_url ??
            issue.url ??
            null,

        labels: Array.isArray(issue.labels)
            ? issue.labels
            : []
    };
}

function buildRepositorySummary(evidence) {
    const repository = evidence.repository ?? {};

    return {
        name: repository.name ?? null,

        fullName:
            repository.fullName ??
            repository.full_name ??
            null,

        language: repository.language ?? null,

        defaultBranch:
            repository.defaultBranch ??
            repository.default_branch ??
            null,

        archived:
            repository.archived ??
            repository.isArchived ??
            null,

        url:
            repository.htmlUrl ??
            repository.html_url ??
            repository.url ??
            null
    };
}

async function buildIntelliAnalysisReport(
    evidence,
    profile,
    options = {}
) {
    validateSection(evidence, "GitHub evidence");
    validateSection(profile, "Developer profile");

    if (evidence.issue?.state === "closed") {
        throw createAnalysisError(
            "This issue is closed and is no longer available for contribution.",
            "ISSUE_CLOSED",
            409
        );
    }

    const skillAnalyzer =
        options.skillAnalyzer ??
        assessPersonalizedSkills;

    const difficultyAnalyzer =
        options.difficultyAnalyzer ??
        defaultDifficultyAnalyzer;

    const fileAnalyzer =
        options.fileAnalyzer ??
        identifyRelevantFiles;

    const learningAnalyzer =
        options.learningAnalyzer ??
        defaultLearningAnalyzer;

    const recommendationAnalyzer =
        options.recommendationAnalyzer ??
        generateAnalysisRecommendation;

    const skillAnalysis = validateSection(
        await skillAnalyzer(evidence, profile),
        "Personalized skill analysis"
    );

    const difficultyAnalysis = validateSection(
        await difficultyAnalyzer(
            evidence,
            profile,
            skillAnalysis
        ),
        "Difficulty analysis"
    );

    const relevantFiles = validateSection(
        await fileAnalyzer(evidence),
        "Relevant file analysis"
    );

    const learningRoadmap = validateSection(
        await learningAnalyzer(
            skillAnalysis,
            profile,
            difficultyAnalysis
        ),
        "Learning roadmap"
    );

    const finalAnalysis = validateSection(
        await recommendationAnalyzer({
            evidence,
            profile,
            skillAnalysis,
            difficultyAnalysis,
            relevantFiles,
            learningRoadmap
        }),
        "Final recommendation"
    );

    const originalRecommendation = validateSection(
        finalAnalysis.recommendation,
        "Suitability recommendation"
    );

    const insufficientEvidence =
        originalRecommendation.status === "insufficient-evidence" ||
        skillAnalysis.assessmentStatus === "insufficient-evidence" ||
        difficultyAnalysis.evidenceAssessment?.status === "insufficient";

    const hasConfirmedBlockers =
        Array.isArray(
            originalRecommendation.availability?.blockers
        ) &&
        originalRecommendation.availability.blockers.length > 0;

    const recommendation =
        insufficientEvidence && !hasConfirmedBlockers
            ? {
                ...originalRecommendation,
                status: "insufficient-evidence",
                label: "Further assessment needed",
                explanation:
                    "More technical evidence is needed to determine whether this issue suits your current skills."
            }
            : originalRecommendation;

    const suggestedApproach = validateSection(
        finalAnalysis.suggestedApproach,
        "Suggested contribution approach"
    );

    const limitations = collectLimitations(
        evidence,
        evidence.evidence,
        skillAnalysis,
        difficultyAnalysis,
        relevantFiles,
        learningRoadmap,
        recommendation,
        suggestedApproach
    );

    return {
        reportVersion: REPORT_VERSION,
        analysisMethod: ANALYSIS_METHOD,

        assessmentStatus:
            recommendation.status === "insufficient-evidence"
                ? "insufficient-evidence"
                : "available",

        issue: buildIssueSummary(evidence),

        repository: buildRepositorySummary(evidence),

        profile: buildProfileSummary(
            profile,
            skillAnalysis
        ),

        skillAnalysis,
        difficultyAnalysis,
        relevantFiles,
        learningRoadmap,
        suggestedApproach,
        recommendation,

        workspace: buildContributionWorkspace({
            evidence,
            profile,
            skillAnalysis,
            difficultyAnalysis,
            relevantFiles,
            learningRoadmap,
            suggestedApproach,
            recommendation
        }),

        evidence: {
            repositoryTreeAvailable:
                evidence.repositoryTree?.available ??
                null,

            repositoryTreeTruncated:
                evidence.repositoryTree?.truncated ??
                null,

            cacheStatus:
                evidence.cacheStatus ?? null
        },

        limitations: [
            ...new Set([
                ...limitations,
                "Intelli Analysis uses deterministic rules and available GitHub evidence; it is not generated by an AI language model."
            ])
        ]
    };
}

async function analyzeIntelliIssue(
    userId,
    owner,
    repo,
    issueNumber,
    options = {}
) {
    const normalizedUserId = validateUserId(userId);

    validateAnalysisLocation(
        owner,
        repo,
        issueNumber
    );

    const loadProfile =
        options.loadProfile ?? getProfile;

    const loadEvidence =
        options.loadEvidence ?? getAnalysisEvidence;

    const profile = await loadProfile(
        normalizedUserId
    );

    if (!profile) {
        throw createAnalysisError(
            "Developer profile not found",
            "PROFILE_NOT_FOUND",
            404
        );
    }

    const evidence = await loadEvidence(
        owner,
        repo,
        issueNumber,
        {
            ...options.evidenceOptions,
            useCache: false
        }
    );

    return buildIntelliAnalysisReport(
        evidence,
        profile,
        options
    );
}

export {
    ANALYSIS_METHOD,
    REPORT_VERSION,
    validateUserId,
    collectLimitations,
    buildIntelliAnalysisReport,
    analyzeIntelliIssue
};
