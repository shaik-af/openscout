# OpenScout — System Architecture

## 1. Introduction

OpenScout is a full-stack web application designed to help developers discover, evaluate and track suitable open-source contribution opportunities.

The application combines live GitHub issue discovery, developer profile personalization, explainable contribution scoring, structured technical analysis and persistent contribution management.

## 2. Architecture Overview

OpenScout follows a layered client-server architecture with separate frontend, backend, database and external API components.

```mermaid
flowchart TD
    U[Developer] --> F[React Frontend - Vercel]
    F -->|HTTPS REST API| B[Express Backend - Render]
    B --> M[Middleware and Validation]
    M --> R[API Routes and Controllers]
    R --> S[Business Logic and Services]
    S --> D[(Supabase PostgreSQL)]
    S --> G[GitHub REST API]
```

The frontend manages user interaction and presentation. The backend handles validation, business logic, scoring, external API communication and database access.

The database provides persistent storage, while GitHub supplies external issue and repository information.

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Frontend build tooling | Vite 8 |
| Client-side routing | React Router 7 |
| Styling | CSS |
| State management | React hooks and Context API |
| Markdown rendering | React Markdown and remark-gfm |
| Backend runtime | Node.js |
| Backend framework | Express 5 |
| Database | PostgreSQL |
| Database hosting | Supabase |
| Database driver | node-postgres |
| External data source | GitHub REST API |
| Security middleware | Helmet, CORS, express-rate-limit |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Version control | Git and GitHub |

## 4. Frontend Architecture

The frontend is organized into pages, reusable components, layouts, context providers, hooks and API services.

### Pages and Navigation

- DiscoverPage: Personalized recommendations and live issue discovery.
- IssueDetailsPage: Detailed issue information, Contribution Fit Score and Intelli Analysis.
- MyContributionsPage: Contribution tracking, progress management and dashboard statistics.
- App: Developer onboarding and profile management.
- NotFoundPage: Invalid route handling.

### Reusable Components

Reusable components include issue cards, search controls, contribution tracking buttons, loading skeletons and Intelli Analysis report components.

This separation reduces duplication and improves maintainability.

### Application State

ContributionProvider and ContributionContext manage shared contribution state across the application.

Custom hooks encapsulate contribution management and Intelli Analysis behavior.

Local component state manages forms, filters, loading states and user interactions.

### Client Identification

A browser-generated UUID is stored in localStorage to maintain profile continuity across browser sessions.

The identifier is used to associate application requests with a saved developer profile.

New users complete onboarding before normal navigation tabs become available. Returning users can access the personalized application experience.

This mechanism provides continuity but does not constitute secure authentication.

### API Communication

Frontend service modules encapsulate communication with the backend.

The API base URL is configurable through VITE_API_BASE_URL.

Production requests are directed to the deployed Express backend instead of relying on a local development server.

## 5. Backend Architecture

The backend follows a routes-controller-services architecture.

### Routes

Route modules define REST API endpoints and map incoming requests to controllers.

The backend exposes endpoints for:

- Developer profiles.
- Personalized recommendations.
- Filtered issue discovery.
- Issue details.
- Contribution Fit Score.
- Issue ranking.
- Intelli Analysis.
- Contribution tracking.
- Application health.

### Controllers

Controllers process incoming requests, validate inputs, invoke business logic and return HTTP responses.

Controllers separate HTTP-specific behavior from reusable application services.

### Services

Services contain the core application logic.

| Service group | Responsibility |
|---|---|
| Profile services | Developer profile persistence and retrieval |
| GitHub and issue services | External issue discovery and repository information |
| Recommendation services | Personalized search and issue ranking |
| Scoring services | Skill matching, difficulty, accessibility, freshness and repository health |
| Evidence services | Evidence collection, normalization and coverage |
| Intelli Analysis services | Personalized technical assessment and contribution guidance |
| Contribution services | Persistent issue tracking and progress management |
| Cache services | Reuse of previously retrieved issue information |

This separation allows individual algorithms and business operations to be tested independently.

### Database Access

The database connection module manages PostgreSQL connectivity through node-postgres.

Application services use parameterized queries to separate SQL statements from user-provided values.

Database credentials remain in backend environment configuration.

## 6. Personalized Recommendation Flow

```mermaid
sequenceDiagram
    participant U as Developer
    participant F as Frontend
    participant B as Backend
    participant D as PostgreSQL
    participant G as GitHub API

    U->>F: Open Discover
    F->>B: Request recommendations
    B->>D: Retrieve saved developer profile
    D-->>B: Developer preferences
    B->>G: Search relevant issues
    G-->>B: Issue information
    B->>B: Evaluate evidence and rank issues
    B-->>F: Personalized recommendations
    F-->>U: Display ranked opportunities
```

Recommendations are generated using saved developer preferences and available GitHub issue information.

The backend evaluates suitability using deterministic scoring services and returns ranked results with supporting explanations.

## 7. Contribution Fit Score Architecture

The Contribution Fit Score evaluates how suitable an issue may be for a developer.

Independent services assess:

- Technical skill compatibility.
- Difficulty preference compatibility.
- Contribution accessibility.
- Repository health.
- Issue freshness.
- Evidence availability.

The scoring pipeline combines available component scores and accounts for incomplete evidence.

The resulting score is an explainable suitability estimate rather than a guarantee of successful contribution.

See [Contribution Scoring](scoring.md).

## 8. Intelli Analysis Architecture

Intelli Analysis provides deeper, personalized investigation of a selected issue.

Its analysis pipeline combines:

1. Developer profile retrieval.
2. GitHub issue and repository evidence collection.
3. Technical skill assessment.
4. Difficulty and implementation challenge analysis.
5. Repository file verification.
6. Learning and preparation guidance.
7. Contribution readiness assessment.
8. Effort estimation and structured contribution planning.

The report distinguishes verified evidence from inferred investigation targets.

Insufficient evidence is disclosed rather than replaced with fabricated information.

Intelli Analysis is a deterministic, rule-based analysis system. It does not depend on a generative AI model or trained machine learning model.

## 9. Contribution Tracking Architecture

The contribution tracker associates GitHub issues with saved developer profiles.

Tracked issues support four progress states:

- Interested.
- In Progress.
- Submitted.
- Merged.

The frontend retrieves contribution records and dashboard counts through the backend API.

The backend validates identifiers, resolves the associated profile and performs profile-scoped database operations.

Contribution statuses are manually maintained by users and do not represent automatically verified GitHub activity.

## 10. Security Architecture

The backend implements several defensive controls:

- Helmet security headers.
- Configurable CORS origin allowlist.
- Global API rate limiting.
- Dedicated Intelli Analysis rate limiting.
- JSON request size restrictions.
- Input and identifier validation.
- Parameterized SQL queries.
- Centralized error handling.
- Backend-only database and GitHub credentials.

The global API limit is 300 requests per 15-minute window. Intelli Analysis has a dedicated limit of 20 requests per 15-minute window.

These controls reduce common risks but do not replace authentication and authorization.

See [Security Considerations](../SECURITY.md).

## 11. Deployment Architecture

| Component | Deployment |
|---|---|
| Frontend | https://openscout-eosin.vercel.app |
| Backend | https://openscout-backend-hph9.onrender.com |
| Database | Supabase PostgreSQL |
| Deployment branch | main |

The frontend is deployed as a React single-page application through Vercel.

The backend is deployed as a Node.js service through Render.

Vercel SPA routing supports direct navigation and browser refresh on internal application routes.

Production CORS configuration permits communication between the deployed frontend and backend.

The deployed application operates independently of local development servers.

See [Deployment Documentation](../DAY9.md).

## 12. Architectural Trade-offs

### Modular Monolith

The backend uses a modular monolithic architecture instead of independent microservices.

This reduces deployment complexity while maintaining separation between business logic modules.

### Deterministic Analysis

Rule-based scoring provides explainable and testable results without requiring paid AI services.

However, it cannot fully understand every possible issue description or repository context.

### External API Dependency

Live GitHub integration provides current issue information but introduces external latency, rate limits and availability constraints.

### Persistent Storage

PostgreSQL provides structured persistence and relational data management but requires reliable database connectivity.

### Free-tier Hosting

Free-tier infrastructure makes the project accessible as a portfolio demonstration but introduces resource limitations and potential cold starts.

## 13. Future Improvements

Potential future improvements include:

- Secure user authentication and authorization.
- Distributed rate limiting.
- Improved observability.
- More comprehensive automated browser testing.
- Improved caching and performance optimization.
- More extensive contribution evidence and scoring validation.

These are future improvements rather than claims about currently implemented functionality.

## 14. Conclusion

OpenScout demonstrates a layered full-stack architecture combining React, Express, PostgreSQL and external API integration.

The modular design supports maintainability, independent testing, explainable recommendations and persistent application workflows.