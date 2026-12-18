# OpenScout

**Discover the right open-source contribution for your skills.**

OpenScout is a full-stack open-source contribution discovery and intelligence platform that helps developers find, evaluate, prepare for and track meaningful GitHub contributions based on their technical skills, experience, interests and available time.

[Live Application](https://openscout-eosin.vercel.app) | [Backend Health](https://openscout-backend-hph9.onrender.com/api/v1/health)

## The Problem

Getting started with open-source contributions can be challenging. Developers often spend considerable time searching through GitHub repositories, evaluating unfamiliar issues, understanding project requirements and determining whether an issue matches their current abilities.

Traditional issue discovery relies heavily on keywords, labels and manual research. These approaches do not always provide enough context to determine whether a contribution is suitable for an individual developer.

OpenScout addresses this problem by combining personalized issue discovery, contribution suitability scoring, repository evidence analysis and contribution tracking within a single application.

## The Solution

OpenScout helps developers move from discovering an issue to understanding and preparing for a potential contribution.

Instead of displaying only a list of GitHub issues, OpenScout evaluates available issue information against a developer's profile, presents contribution suitability estimates, identifies preparation requirements and provides a structured contribution workspace.

## Core Features

### Personalized Developer Profile

Create and maintain a developer profile containing programming skills, experience level, development interests, preferred issue difficulty, weekly availability and previous contribution experience.

### Personalized Recommendations

Discover GitHub issues selected and ranked using developer preferences and available issue evidence.

### Live GitHub Issue Discovery

Search real GitHub issues using keywords, programming languages, difficulty estimates, labels and sorting preferences.

### Contribution Fit Score

Evaluate how closely an issue matches a developer's profile using a personalized scoring system that considers available evidence and communicates uncertainty.

### Intelli Analysis

Generate an on-demand personalized contribution report containing readiness assessments, estimated effort, preparation requirements, potential repository inspection targets and suggested contribution approaches.

### Contribution Tracker

Save issues and manually manage contribution progress across Interested, In Progress, Submitted and Merged stages.

### Persistent Developer Workspace

Maintain developer profiles and tracked contributions using PostgreSQL-backed persistence.

### Responsive Interface

Access OpenScout through desktop and mobile layouts with light and dark theme support.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, JavaScript, Vite |
| Routing | React Router |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Supabase |
| External Integration | GitHub REST API |
| Styling | CSS |
| Frontend Testing | Vitest, React Testing Library |
| Backend Testing | Node.js Test Runner |
| Security Middleware | Helmet, CORS, Express Rate Limit |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

## Architecture Overview

OpenScout follows a client-server architecture.

The React frontend communicates with the Express REST API. The backend handles application logic, developer profile management, GitHub API integration, recommendation generation, contribution scoring, Intelli Analysis and contribution persistence.

PostgreSQL provides persistent application storage. External GitHub requests are handled through the backend so that sensitive credentials are not exposed to the frontend.

## Application Workflow

1. Create a personalized developer profile.
2. Explore recommended GitHub issues.
3. Search and filter additional contribution opportunities.
4. Open an issue and review its Contribution Fit Score.
5. Generate Intelli Analysis when additional guidance is needed.
6. Track the selected contribution.
7. Update contribution progress.
8. Refine the developer profile as skills and preferences change.

## Deployment

- Frontend: https://openscout-eosin.vercel.app
- Backend: https://openscout-backend-hph9.onrender.com
- Database: Supabase PostgreSQL

The deployed application operates independently of local development servers.

## Technical Documentation

- [System Architecture](docs/architecture.md)
- [REST API Documentation](docs/api.md)
- [Database Design](docs/database.md)
- [Contribution Scoring](docs/scoring.md)
- [Testing and Quality Assurance](docs/testing.md)
- [Security Considerations](SECURITY.md)
- [Integration and Reliability Checkpoint](DAY8.md)
- [Deployment Documentation](DAY9.md)

## Limitations

- Contribution suitability scores are estimates based on available evidence.
- Difficulty and effort estimates are not guarantees.
- Repository inspection targets require developer verification.
- GitHub API availability, latency and rate limits can affect results.
- Free-tier hosting may introduce cold-start delays.
- Contribution statuses are manually managed.
- Browser-generated identifiers provide profile continuity but do not constitute secure authentication.
- Production-grade authentication and authorization are required before unrestricted use with sensitive user data.

## Project Purpose

OpenScout was developed as a full-stack software engineering portfolio project demonstrating frontend development, backend API design, relational database integration, external API consumption, personalized recommendation logic, testing, deployment and technical documentation.



## Quality Assurance

OpenScout has undergone automated regression testing, database integration testing, security regression testing and manual deployment verification.

| Verification | Result |
|---|---|
| Backend tests | 790 passed |
| Frontend tests | 284 passed |
| Total automated tests | 1,074 passed |
| ESLint | Passed |
| Production build | Passed |
| Dependency audits | 0 reported vulnerabilities |

See [Testing and Quality Assurance](docs/testing.md) for detailed results and known limitations.

## Application Screenshots

Application screenshots will be added in a future documentation update.

Explore the working application through the [Live Demo](https://openscout-eosin.vercel.app).

### Developer Onboarding

![Developer Onboarding](docs/screenshots/01-onboarding.png)

### Personalized Discover Experience

![Discover](docs/screenshots/02-discover.png)

### GitHub Issue Discovery

![Issue Search](docs/screenshots/03-search.png)

### Issue Details and Contribution Fit Score

![Issue Details](docs/screenshots/04-issue-details.png)

### Intelli Analysis

![Intelli Analysis](docs/screenshots/05-intelli-analysis.png)

### Contribution Dashboard

![My Contributions](docs/screenshots/06-contributions.png)

### Developer Profile

![Developer Profile](docs/screenshots/07-profile.png)

### Light Theme

![Light Theme](docs/screenshots/08-light-theme.png)

### Mobile Experience

![Mobile Experience](docs/screenshots/09-mobile.png)

## Copyright and Usage

Copyright © 2026 SHAIK AFRA RIDA. All rights reserved.

OpenScout is a proprietary software engineering portfolio project.

This repository is publicly accessible for technical review, recruitment evaluation and demonstration purposes.

Unauthorized reproduction, modification, redistribution and commercial use are prohibited, except where permitted by applicable law or the GitHub Terms of Service.

For permission to use or reproduce project materials, contact the copyright holder.

See [LICENSE](LICENSE) for details.