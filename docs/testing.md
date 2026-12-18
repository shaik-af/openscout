# OpenScout — Testing and Quality Assurance

## 1. Overview

OpenScout uses a layered testing strategy to verify application functionality, personalized recommendation logic, contribution scoring, API behavior, database persistence, frontend interactions and security controls.

The testing approach combines automated unit tests, integration tests, frontend component tests, API regression tests and manual application verification.

## 2. Testing Technologies

| Area | Technology |
|---|---|
| Backend testing | Node.js built-in Test Runner |
| Backend dependency mocking | Node.js module mocking |
| Frontend testing | Vitest |
| Component testing | React Testing Library |
| Frontend static analysis | ESLint |
| Production build validation | Vite |
| Dependency security auditing | npm audit |
| End-to-end verification | Manual browser testing |

## 3. Backend Testing

Backend tests verify application services, business logic, validation, external API integration and database operations.

### Contribution Fit Score

Tests cover:

- Technical skill extraction and normalization.
- Exact and partial skill matching.
- Difficulty estimation.
- Difficulty preference matching.
- Issue freshness.
- Repository health.
- Contribution accessibility.
- Weighted score calculation.
- Missing evidence handling.
- Evidence coverage and confidence classification.
- Recommendation ranking and tie-breaking.
- Personalized suitability explanations.

### Intelli Analysis

Tests verify:

- GitHub issue and repository evidence retrieval.
- Personalized skill assessment.
- Technical difficulty analysis.
- Repository file verification.
- Learning and preparation guidance.
- Effort estimation.
- Contribution readiness assessment.
- Structured contribution approaches.
- Deterministic report generation.
- Insufficient evidence handling.
- Closed issue and archived repository handling.
- Upstream API and database error propagation.

Intelli Analysis uses deterministic, evidence-based analysis rather than a trained machine learning model or generative AI system.

### Recommendation Services

Recommendation tests verify:

- Saved developer profile retrieval.
- Personalized GitHub search query generation.
- Pagination validation.
- Ranked recommendation results.
- Empty search results.
- Missing profile handling.
- Cache metadata preservation.
- Recommendation suitability explanations.

### Contribution Tracker

Contribution tracker tests cover:

- Creating and retrieving tracked issues.
- Duplicate contribution prevention.
- Profile-scoped database operations.
- Contribution status updates.
- Contribution removal.
- Dashboard count calculations.
- Invalid identifier rejection.
- Invalid payload rejection.
- Cross-profile update and deletion restrictions.
- Parameterized database queries.

The supported contribution statuses are:

- interested
- in_progress
- submitted
- merged

These statuses represent manually managed progress and do not imply independent GitHub verification.

### GitHub Integration

GitHub integration tests cover:

- Valid and malformed external API responses.
- GitHub rate-limit errors.
- Request timeout handling.
- External service unavailability.
- Cached search results.
- Pagination-specific cache entries.
- Repository evidence normalization.
- Missing and incomplete repository metadata.

## 4. Frontend Testing

Frontend tests verify user interface behavior, application state, API integration and personalized report rendering.

The final regression suite contains the following test files:

| Test file | Tests |
|---|---:|
| IssueDetailsPage.test.jsx | 37 |
| ContributionProvider.test.jsx | 22 |
| MyContributionsPage.test.jsx | 44 |
| IntelliAnalysisReport.test.jsx | 28 |
| IntelliAnalysisWorkspace.test.jsx | 18 |
| IntelliAnalysisButton.test.jsx | 20 |
| DiscoverPage.test.jsx | 15 |
| contributionApi.test.js | 19 |
| SearchPanel.test.jsx | 15 |
| intelliAnalysisService.test.js | 42 |
| IssueCard.test.jsx | 12 |
| apiRegression.test.js | 6 |
| clientId.test.js | 5 |
| smoke.test.js | 1 |
| **Total** | **284** |

Frontend testing includes search and filtering, issue details, contribution tracking, dashboard statistics, analysis report rendering, loading states, API failures and client identifier behavior.

## 5. Integration Testing

Integration tests verify communication between application components and the PostgreSQL database.

Contribution API integration testing covers the complete lifecycle of creating, retrieving, updating and deleting tracked contributions.

The contribution integration suite uses a database transaction and rolls back its test changes after execution.

Sequential backend test execution is used because earlier parallel regression runs encountered database connection timeouts.

A separate dedicated test database is recommended for future development to provide stronger isolation from deployed application data.

## 6. Security Regression Testing

Security tests verify:

- Helmet security headers.
- Configured CORS origin handling.
- Rejection of unauthorized CORS origins.
- JSON request size restrictions.
- Client identifier validation.
- Dedicated Intelli Analysis rate limiting.
- Malformed request handling.
- Safe error responses without exposed stack traces.
- Profile-scoped contribution operations.

Dependency vulnerability checks are performed using npm audit.

These controls improve application security but do not replace production-grade authentication and authorization.

See [SECURITY.md](../SECURITY.md) for additional security considerations.

## 7. Running the Tests

Run the backend regression suite from the backend directory:

```powershell
npm ci
node --test --experimental-test-module-mocks --test-concurrency=1
npm audit
```

Run the frontend regression suite from the frontend directory:

```powershell
npm ci
npm test -- --run
npm run lint
npm run build
npm audit
```

The backend integration tests require an appropriately configured PostgreSQL connection.

## 8. Coverage Baseline

The following coverage measurements were recorded during the Day 8 testing checkpoint.

| Metric | Backend | Frontend |
|---|---:|---:|
| Line coverage | 85.09% | 93% |
| Branch coverage | 84.10% | 81.63% |
| Function coverage | 86.38% | 96.44% |

These figures represent the earlier coverage measurement and were not recalculated during the final Day 10 regression run.

Coverage measures the execution of tested code and does not guarantee the absence of defects.

## 9. Final Automated Regression Results

Verification date: December 18, 2026.

| Verification | Result |
|---|---|
| Backend automated tests | 790 passed |
| Backend failed tests | 0 |
| Backend skipped tests | 0 |
| Frontend test files | 14 passed |
| Frontend automated tests | 284 passed |
| Frontend failed tests | 0 |
| Total automated tests | 1,074 passed |
| Backend dependency audit | 0 reported vulnerabilities |
| Frontend dependency audit | 0 reported vulnerabilities |
| Frontend ESLint | Passed |
| Frontend production build | Passed |

The backend regression suite completed in approximately 85.95 seconds.

The frontend regression suite completed in approximately 36.54 seconds.

All automated tests passed successfully.

## 10. Manual End-to-End Verification

Manual browser verification complements automated testing by evaluating complete application workflows.

The final verification scope includes:

- New-user onboarding.
- Profile creation and persistence.
- Navigation visibility during onboarding.
- Personalized recommendations.
- Live GitHub issue discovery.
- Search filters and sorting.
- Internal issue details.
- Contribution Fit Score.
- Intelli Analysis.
- Personalized contribution reports.
- Contribution tracking.
- Contribution status management.
- Dashboard statistics.
- Profile editing.
- Returning-user persistence.
- Direct page navigation and refresh.
- Responsive layouts.
- Light and dark themes.
- Deployed application operation without local development servers.

Final Day 10 manual verification results are recorded separately in DAY10.md after completing the live application walkthrough.

The project does not currently claim a complete automated browser end-to-end testing suite.

## 11. Known Warnings and Limitations

### Frontend Bundle Size

The final Vite production build completed successfully.

The generated JavaScript bundle was approximately 510.25 kB before gzip compression and 153.90 kB after gzip compression.

Vite reported a warning because the JavaScript chunk exceeded its configured 500 kB warning threshold.

This is a non-blocking build warning. Code splitting remains a possible future optimization.

### Backend Test Concurrency

Earlier parallel integration test runs encountered PostgreSQL connection timeouts.

Sequential test execution successfully completed the entire regression suite. The underlying cause of the earlier connection timeout has not been conclusively established.

### Experimental Module Mocking

The backend test runner reports experimental module mocking and deprecation warnings.

These warnings did not prevent successful test execution.

### External Service Dependency

GitHub API latency, rate limits and temporary service unavailability may affect live application workflows.

Mocked external API tests verify application behavior under controlled conditions but cannot guarantee continuous external service availability.

### Authentication Limitations

Browser-generated client identifiers are used for profile continuity.

They do not provide secure user authentication. Production-grade authentication and authorization remain necessary before unrestricted use with sensitive user data.

## 12. Conclusion

The final automated regression checkpoint confirms that all 1,074 backend and frontend tests passed, frontend linting succeeded, the production build completed and dependency audits reported no known vulnerabilities.

The testing strategy provides evidence of application reliability across business logic, frontend behavior, API validation, database integration and security controls.

Manual deployment verification and documented limitations complement these automated results.