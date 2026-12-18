# OpenScout — REST API Documentation

## 1. Overview

The OpenScout backend exposes a versioned REST API for developer profile management, GitHub issue discovery, personalized recommendations, contribution scoring, Intelli Analysis and contribution tracking.

The API is implemented using Node.js and Express.

## 2. Base URLs

Local development:

```
http://localhost:5000/api/v1
```

Production:

```
https://openscout-backend-hph9.onrender.com/api/v1
```

JSON is used for request and response data.

Requests containing JSON bodies should include:

```
Content-Type: application/json
```

## 3. Client Identification

OpenScout uses a browser-generated UUID to associate requests with saved developer profiles.

The identifier is supplied through the userId field in the appropriate request body or query parameters.

This identifier is not an authentication token.

The application must not be treated as a secure multi-user platform until proper authentication and authorization are implemented.

## 4. Endpoint Reference

All paths below are relative to the API base URL.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Verify API and database availability |
| GET | /profile | Retrieve developer profile |
| POST | /profile | Create developer profile |
| PUT | /profile | Update developer profile |
| GET | /recommendations | Retrieve personalized recommendations |
| GET | /explore | Search and filter GitHub issues |
| GET | /issues/search | Search GitHub issues |
| POST | /issues/fit-score | Calculate contribution suitability |
| POST | /issues/rank | Rank contribution opportunities |
| GET | /issues/:owner/:repo/:issueNumber | Retrieve issue details |
| POST | /issues/:owner/:repo/:number/analysis | Generate Intelli Analysis |
| GET | /contributions | Retrieve tracked contributions and counts |
| POST | /contributions | Track a GitHub issue |
| PATCH | /contributions/:id | Update contribution status |
| DELETE | /contributions/:id | Remove tracked contribution |

## 5. Health Endpoint

### GET /health

Checks whether the backend can communicate with PostgreSQL.

Example successful response:

```json
{
  "status": "ok",
  "database": "connected"
}
```

HTTP 200 indicates a successful database connectivity check.

HTTP 503 indicates database unavailability.

This endpoint does not verify every application feature or external GitHub service.

## 6. Developer Profile API

### GET /profile

Retrieves the developer profile associated with a supplied userId.

Example:

```
GET /profile?userId=550e8400-e29b-41d4-a716-446655440000
```

A successful response contains a profile object.

A missing profile returns HTTP 404 and allows the frontend to initiate onboarding.

### POST /profile

Creates a developer profile.

Example request:

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "languages": ["JavaScript", "Python"],
  "experience": "Beginner",
  "interests": ["Frontend", "Open Source"],
  "preferred_difficulty": "Beginner",
  "weekly_hours": 5,
  "already_contributed": false
}
```

Successful creation returns HTTP 201 with the saved profile.

### PUT /profile

Updates an existing developer profile.

The userId is supplied as a query parameter. Updated profile fields are supplied in the JSON request body.

Successful updates return HTTP 200 with the saved profile.

### Profile Fields

| Field | Purpose |
|---|---|
| userId | Browser-generated client identifier |
| languages | Selected programming languages |
| experience | Developer experience level |
| interests | Development interests |
| preferred_difficulty | Preferred contribution difficulty |
| weekly_hours | Weekly contribution availability |
| already_contributed | Previous open-source contribution experience |

## 7. Recommendation API

### GET /recommendations

Retrieves personalized GitHub issue recommendations using the saved developer profile.

Example:

```
GET /recommendations?userId=550e8400-e29b-41d4-a716-446655440000&page=1&limit=10
```

The recommendation service retrieves profile information, constructs a GitHub search query, evaluates available issue evidence and ranks contribution opportunities.

Pagination is validated by the backend.

The response may include issue information, scoring results, suitability explanations and pagination metadata.

## 8. Issue Discovery API

### GET /explore

Provides filtered GitHub issue discovery.

The frontend supports searching and filtering issues using available search criteria, including programming language, keywords, labels and sorting.

The filtered search controller and frontend search service define the supported query parameters and validation behavior.

### GET /issues/search

Provides GitHub issue search functionality through the issue controller.

Search results depend on external GitHub API availability and the supplied search criteria.

## 9. Contribution Scoring API

### POST /issues/fit-score

Calculates a personalized Contribution Fit Score using issue evidence and developer profile information.

The scoring system considers technical compatibility, difficulty, accessibility, repository health, freshness and evidence availability.

### POST /issues/rank

Ranks contribution opportunities using the scoring pipeline.

Valid fit scores are prioritized over unavailable scores. Evidence coverage and stable issue identifiers are used to resolve ranking ties.

See [Contribution Scoring](scoring.md) for algorithm details.

## 10. Issue Details API

### GET /issues/:owner/:repo/:issueNumber

Retrieves detailed information about a specific GitHub issue.

Path parameters:

| Parameter | Description |
|---|---|
| owner | GitHub repository owner |
| repo | GitHub repository name |
| issueNumber | GitHub issue number |

The endpoint supports the internal issue details experience.

Issue and repository information may be retrieved from GitHub or available cached data.

## 11. Intelli Analysis API

### POST /issues/:owner/:repo/:number/analysis

Generates a personalized technical contribution report.

Example path:

```
POST /issues/example/project/42/analysis
```

Example request body:

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000"
}
```

The backend retrieves the saved developer profile and available GitHub evidence.

The generated report includes:

- Issue and repository information.
- Personalized skill assessment.
- Difficulty and technical challenge assessment.
- Relevant repository files.
- Learning and preparation guidance.
- Contribution readiness assessment.
- Effort estimates when supported by evidence.
- Structured contribution approach.
- Evidence limitations.

The backend validates repository coordinates, issue numbers and request data.

The client cannot supply a replacement developer profile or arbitrary analysis options.

The report is generated using deterministic analysis services rather than generative AI.

## 12. Contribution Tracker API

### GET /contributions

Retrieves tracked contributions and associated dashboard counts for the supplied userId.

Example:

```
GET /contributions?userId=550e8400-e29b-41d4-a716-446655440000
```

### POST /contributions

Creates a tracked contribution associated with the developer profile.

Example request:

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "github_issue_id": "123456789",
  "repository_full_name": "example/project",
  "issue_number": 42,
  "issue_title": "Improve documentation",
  "issue_url": "https://github.com/example/project/issues/42"
}
```

The example repository and issue identifiers are illustrative.

The backend validates issue identity, repository coordinates, GitHub URL and profile association.

Duplicate tracking of the same issue within a profile is prevented.

### PATCH /contributions/:id

Updates the status of an existing tracked contribution.

The id identifies the contribution record rather than the GitHub issue number.

The request supplies the client identifier and desired status according to the contribution controller contract.

Supported status values:

| API value | Display label |
|---|---|
| interested | Interested |
| in_progress | In Progress |
| submitted | Submitted |
| merged | Merged |

### DELETE /contributions/:id

Removes a tracked contribution associated with the supplied client identifier.

Update and deletion operations are scoped to the resolved developer profile.

Contribution status values are manually managed and are not independently verified against GitHub pull requests.

## 13. HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request or malformed input |
| 404 | Resource or route not found |
| 409 | Resource conflict or incompatible operation |
| 413 | Request body exceeds the permitted size |
| 429 | Request rate limit exceeded |
| 500 | Unexpected server error |
| 502 | Invalid upstream service response |
| 503 | Service or database unavailable |
| 504 | Upstream request timeout |

Specific status codes and response structures depend on the endpoint and error condition.

## 14. Error Handling

The backend uses centralized error handling and contribution-specific error middleware.

Validation and upstream service failures are converted into appropriate HTTP responses.

Structured error responses may include an error code, message and error identifier.

Internal stack traces and secret configuration values should not be exposed to clients.

## 15. Rate Limits

| Scope | Limit |
|---|---|
| Global API | 300 requests per 15 minutes |
| Intelli Analysis | 20 requests per 15 minutes |
| JSON request body | 1 MB |

The current rate limiting implementation is process-local and does not provide distributed enforcement across multiple backend instances.

## 16. CORS Configuration

Allowed frontend origins are configured through CORS_ALLOWED_ORIGINS or CLIENT_ORIGIN.

Production configuration restricts browser cross-origin access to configured origins.

CORS is a browser security mechanism and is not a substitute for authentication or authorization.

## 17. API Limitations

- GitHub rate limits and latency may affect requests.
- External issue information may change after retrieval.
- Cached data may not reflect the latest GitHub state.
- Contribution suitability is an estimate.
- Client identifiers do not provide secure authentication.
- Contribution statuses are not automatically verified against GitHub.
- Free-tier hosting may introduce cold-start delays.

## 18. Implementation References

The authoritative API implementation is available in:

- backend/src/app.js
- backend/src/routes/
- backend/src/controllers/
- backend/src/services/
- backend/src/utils/contributionValidation.js
- frontend/src/services/

This document provides the registered endpoint inventory and representative request examples. Controller validation and service implementation remain authoritative for complete field-level contracts.