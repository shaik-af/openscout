# OpenScout — Contribution Scoring and Intelli Analysis

## 1. Introduction

OpenScout helps developers identify open-source issues that may be suitable for their current skills, experience and contribution preferences.

The application uses deterministic, explainable scoring and evidence-based technical analysis instead of relying exclusively on GitHub labels such as good first issue.

Two complementary systems support this objective:

- Contribution Fit Score.
- Intelli Analysis.

The Contribution Fit Score supports initial discovery and ranking. Intelli Analysis provides deeper investigation and personalized preparation guidance.

## 2. Design Objectives

The scoring system is designed to:

- Personalize recommendations.
- Evaluate multiple suitability factors.
- Explain recommendation decisions.
- Account for incomplete evidence.
- Avoid misleading difficulty classifications.
- Produce deterministic and testable results.
- Support informed developer decisions.

The system does not guarantee that a developer can successfully complete an issue.

## 3. Scoring Inputs

### Developer Profile

The saved developer profile contains:

- Programming languages.
- Experience level.
- Development interests.
- Preferred contribution difficulty.
- Weekly contribution availability.
- Previous contribution experience.

Different analysis services use relevant subsets of this information.

### GitHub Evidence

The scoring and analysis pipeline evaluates available information such as:

- Issue title and description.
- Issue labels.
- Issue creation and update timestamps.
- Assignment information.
- Repository metadata.
- Repository maintenance and activity indicators.
- Available contribution documentation.
- Repository file information during deeper analysis.

Missing information is handled explicitly rather than assumed to be negative evidence.

## 4. Contribution Fit Score Pipeline

```mermaid
flowchart TD
    A[Developer Profile] --> C[Scoring Pipeline]
    B[GitHub Issue Evidence] --> C
    C --> D[Skill Matching]
    C --> E[Difficulty Matching]
    C --> F[Contribution Accessibility]
    C --> G[Repository Health]
    C --> H[Issue Freshness]
    D --> I[Weighted Score]
    E --> I
    F --> I
    G --> I
    H --> I
    I --> J[Evidence Coverage Adjustment]
    J --> K[Contribution Fit Score]
    J --> L[Confidence Classification]
    K --> M[Ranking and Explanation]
    L --> M
```

The scoring pipeline evaluates independent components before combining them into a personalized suitability estimate.

## 5. Skill Matching

Skill extraction identifies relevant technologies from available issue information.

The matching service compares extracted skills with the developer's declared skills.

Exact matches receive full credit. Related skills can receive partial credit.

Matching is case-insensitive and repeated technology references are deduplicated.

The deeper personalized skill analysis distinguishes:

- Exact matches.
- Partial matches.
- Unlisted skills.
- Explicitly reported knowledge gaps.
- Conflicting or insufficient information.

An unlisted skill does not automatically prove that the developer lacks that skill.

## 6. Difficulty Estimation

Difficulty estimation evaluates technical complexity using issue evidence.

Relevant factors include:

- Implementation complexity.
- Multiple technologies.
- Cross-file changes.
- Testing requirements.
- Dependency challenges.
- Concurrency and architectural concerns.

A good first issue label does not automatically reduce the technical difficulty score.

The difficulty assessment is intended to reflect available implementation evidence rather than rely entirely on repository labels.

The deeper Intelli Analysis difficulty assessment can return insufficient evidence when an issue description is too vague.

## 7. Difficulty Preference Matching

Difficulty preference matching compares the estimated issue difficulty with the developer's preferred difficulty.

The tested matching scale is:

| Difference between difficulty levels | Matching score |
|---|---:|
| Exact match | 100 |
| One level apart | 70 |
| Two levels apart | 35 |
| Three levels apart | 10 |

The matching score is symmetric: equivalent distances above and below the preferred difficulty receive the same matching score.

Developer experience and preferred difficulty are separate concepts.

Intelli Analysis can provide additional guidance when the issue difficulty exceeds the developer's experience.

## 8. Contribution Accessibility

Contribution accessibility evaluates how approachable an issue may be for a potential contributor.

Relevant evidence includes:

- Helpful contribution labels.
- Existing issue assignments.
- Available repository documentation.

Helpful labels and contribution documentation can improve accessibility.

An existing assignment can reduce accessibility because the developer may need to coordinate with maintainers or other contributors.

Accessibility is an estimate and does not guarantee that maintainers will accept a contribution.

## 9. Repository Health

Repository health evaluates available maintenance and activity evidence.

The assessment considers whether a repository appears active and whether relevant maintenance information is available.

Archived repositories receive a negative health assessment.

Missing maintenance information reduces evidence coverage rather than automatically proving that the repository is unhealthy.

Repository popularity alone does not establish contribution suitability.

## 10. Issue Freshness

Issue freshness evaluates the recency of available issue timestamps.

Newer or recently updated issues can receive stronger freshness scores.

Older issues may receive lower freshness scores.

Missing, invalid or inconsistent timestamps are handled as incomplete evidence.

Freshness does not prove that an issue remains important or that maintainers will respond.

## 11. Weighted Score Calculation

The Contribution Fit Score combines independent component scores using a weighted aggregation.

The conceptual weighted calculation is:

```
Weighted score =
    Sum of available component scores multiplied by their weights
    -----------------------------------------------------------
              Sum of available component weights
```

The scoring implementation supports reweighting when individual components are unavailable.

A partial-evidence adjustment is applied according to the scoring implementation.

If no valid scoring components are available, the result is unavailable rather than a fabricated suitability score.

The exact component weights and adjustment constants are defined in the backend scoring services.

## 12. Evidence Coverage and Confidence

Evidence coverage measures how much of the information required for a meaningful assessment is available.

The system distinguishes between a numerical fit score and confidence in the supporting evidence.

A high score supported by incomplete evidence should be interpreted cautiously.

Confidence classification helps communicate the reliability of the available assessment.

Confidence is not a statistically calibrated probability of contribution success.

## 13. Recommendation Ranking

Issues are ranked according to their available Contribution Fit Scores.

The ranking implementation prioritizes:

1. Higher valid fit scores.
2. Higher evidence coverage when scores are equal.
3. Stable issue identifiers when further tie-breaking is necessary.

Issues without valid fit scores are ranked below issues with valid scores.

Recommendation explanations communicate suitability, relevant skill matches, challenges and evidence limitations.

Archived or disabled repositories can override otherwise favorable suitability assessments.

## 14. Intelli Analysis

Intelli Analysis provides a more detailed investigation of a selected contribution opportunity.

It is implemented as a deterministic, evidence-based analysis pipeline.

It is not a generative AI system, a trained machine learning model or an autonomous coding agent.

### Evidence Collection

The backend retrieves issue information, repository metadata and available repository tree information from GitHub.

Mandatory evidence failures are handled as errors.

Optional evidence failures are disclosed as limitations.

### Personalized Skill Assessment

The system identifies relevant technical requirements and compares them with the developer profile.

Exact matches, transferable skills, unlisted skills and confirmed knowledge gaps are distinguished.

### Technical Difficulty Assessment

The analysis evaluates implementation requirements and technical challenges using available issue evidence.

Sparse or vague issue information may result in insufficient evidence rather than an unjustified beginner classification.

### Relevant Repository Files

Repository paths explicitly mentioned in issue information are compared with available repository tree evidence.

The system distinguishes verified file references from inferred investigation targets.

It does not claim that an unverified file exists.

Verified file existence does not establish that the file must be modified.

### Learning and Preparation Guidance

The learning roadmap prioritizes essential preparation, recommended learning and optional review.

Guidance may include learning topics, practical exercises and readiness checks.

Unlisted skills are treated as requiring verification rather than automatically classified as confirmed weaknesses.

### Effort Estimation

Effort estimation considers available technical evidence, assessed difficulty and developer availability.

Estimates are withheld when evidence is insufficient.

Effort estimates are planning guidance rather than guaranteed completion times.

### Contribution Readiness

The final recommendation considers technical suitability, evidence availability and contribution blockers.

Closed issues, archived repositories and disabled repositories can prevent a positive recommendation.

Existing assignments may require coordination before implementation.

### Contribution Approach

The report provides structured guidance covering investigation, preparation, implementation and testing.

Blocked or insufficiently understood issues receive appropriate clarification guidance rather than unsupported implementation instructions.

## 15. Explainability

OpenScout emphasizes explainable results.

The application provides component scores, recommendation reasons, technical challenges, confidence information and evidence limitations.

This approach allows developers to understand why an issue was recommended instead of receiving an unexplained ranking.

## 16. Testing and Validation

Scoring tests verify:

- Skill extraction and matching.
- Difficulty estimation and matching.
- Issue freshness.
- Contribution accessibility.
- Repository health.
- Weighted score calculation.
- Missing component reweighting.
- Evidence coverage adjustment.
- Confidence classification.
- Stable ranking behavior.
- Personalized recommendation explanations.

Intelli Analysis tests verify evidence retrieval, personalized skill assessment, difficulty analysis, repository file verification, learning guidance and deterministic report generation.

See [Testing and Quality Assurance](testing.md).

## 17. Algorithm Limitations

- Issue descriptions may be incomplete or misleading.
- Repository metadata does not reveal every implementation requirement.
- Developer profiles rely on self-reported information.
- Rule-based extraction cannot understand every technical context.
- Repository file suggestions require developer investigation.
- Difficulty and effort estimates are not guarantees.
- Confidence classifications are not calibrated probabilities.
- Scoring effectiveness has not been established through a large real-world benchmark of completed contributions.

## 18. Implementation References

Core scoring services:

- contributionFitService.js
- fitScoreService.js
- skillExtractionService.js
- skillMatchingService.js
- difficultyService.js
- difficultyMatchingService.js
- contributionAccessibilityService.js
- repositoryHealthService.js
- issueFreshnessService.js
- evidenceCoverageService.js
- issueRankingService.js
- recommendationExplanationService.js

Intelli Analysis services:

- intelliAnalysisService.js
- analysisEvidenceService.js
- personalizedSkillService.js
- difficultyAnalysisService.js
- relevantFilesService.js
- learningGapService.js
- analysisRecommendationService.js
- contributionWorkspaceService.js

These services are located in backend/src/services/.

## 19. Conclusion

OpenScout combines personalized, multi-factor contribution scoring with deeper evidence-based technical analysis.

Its primary strengths are explainability, deterministic behavior, modular implementation and explicit handling of incomplete evidence.

The system supports developer decision-making without claiming to replace human judgment or guarantee successful open-source contributions.