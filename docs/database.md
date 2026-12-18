# OpenScout — Database Design

## 1. Overview

OpenScout uses PostgreSQL hosted through Supabase to provide persistent storage for developer profiles, tracked contributions and cached GitHub issue information.

The relational database design supports personalized recommendations, contribution management and continuity across browser sessions.

The Express backend communicates with PostgreSQL using the node-postgres database driver.

## 2. Database Technology

| Component | Technology |
|---|---|
| Database engine | PostgreSQL |
| Database hosting | Supabase |
| Database driver | node-postgres |
| Backend integration | Node.js and Express |
| Query approach | Parameterized SQL |
| Connection configuration | Backend environment variables |

## 3. Logical Data Model

The database supports three principal functional areas:

- Developer profile storage.
- Contribution tracking.
- GitHub issue caching.

Developer profiles contain personalization information.

Tracked contributions associate selected GitHub issues with developer profiles.

Cached issue information supports reuse of previously retrieved GitHub data.

## 4. Entity Relationships

```mermaid
erDiagram
    PROFILES ||--o{ TRACKED_ISSUES : tracks

    PROFILES {
        uuid id PK
        uuid user_id
        array languages
        string experience
        array interests
        string preferred_difficulty
        number weekly_hours
        boolean already_contributed
        timestamp created_at
        timestamp updated_at
    }

    TRACKED_ISSUES {
        uuid id PK
        uuid profile_id FK
        bigint github_issue_id
        string repository_full_name
        integer issue_number
        string issue_title
        string issue_url
        string status
        timestamp created_at
        timestamp updated_at
    }
```

This diagram represents the logical application data model. The deployed PostgreSQL schema is authoritative for exact column types, defaults, constraints and foreign key definitions.

The issue cache is represented separately at the service level because its complete physical table definition is not included in the checked-in migration.

## 5. Developer Profiles

The profiles table stores developer information used throughout the personalized application experience.

| Field | Purpose |
|---|---|
| id | Internal profile identifier |
| user_id | Browser-generated client identifier |
| languages | Selected programming languages |
| experience | Developer experience level |
| interests | Development interests |
| preferred_difficulty | Preferred issue difficulty |
| weekly_hours | Weekly contribution availability |
| already_contributed | Previous contribution experience |
| created_at | Profile creation timestamp |
| updated_at | Most recent profile update |

Profile information is used by the recommendation, scoring and Intelli Analysis services.

The frontend can retrieve and update a saved profile without requiring the user to repeat onboarding in the same browser.

## 6. Tracked Contributions

The tracked_issues table stores GitHub issues selected by developers for contribution tracking.

| Field | Purpose |
|---|---|
| id | Internal tracked contribution identifier |
| profile_id | Associated developer profile |
| github_issue_id | GitHub issue identity |
| repository_full_name | Repository owner and name |
| issue_number | Repository-specific issue number |
| issue_title | GitHub issue title |
| issue_url | Original GitHub issue URL |
| status | Current contribution progress |
| created_at | Tracking creation timestamp |
| updated_at | Most recent contribution update |

The application preserves GitHub issue identifiers without unsafe numeric precision loss.

A developer profile can track multiple issues.

The same GitHub issue may be tracked by different developer profiles, while duplicate tracking within a single profile is prevented.

## 7. Contribution Status Model

The database migration defines a check constraint restricting contribution status values to:

| Stored value | Meaning |
|---|---|
| interested | Issue selected for possible contribution |
| in_progress | Developer is working on the issue |
| submitted | Developer has marked the contribution as submitted |
| merged | Developer has marked the contribution as merged |

These values represent user-managed progress.

They do not prove that a pull request has actually been submitted or merged on GitHub.

## 8. GitHub Issue Caching

The issue cache service supports persistent reuse of previously retrieved issue information.

Caching helps reduce unnecessary GitHub requests and improves resilience against external API latency.

Cached information should not be interpreted as permanently current.

GitHub issue state, repository activity, labels and other metadata can change after retrieval.

The cache implementation is maintained in:

```
backend/src/services/issueCacheService.js
```

## 9. Database Migration

The repository includes the following migration:

```
backend/migrations/001_contribution_tracker.sql
```

The migration is additive and designed to be repeatable.

It executes within a PostgreSQL transaction and preserves existing tables and records.

### Status Constraint

The migration adds the following constraint when it does not already exist:

```
tracked_issues_status_check
```

This restricts contribution status values to the four supported states.

### Timestamp Function

The migration creates the following function when necessary:

```
public.set_tracked_issues_updated_at()
```

The function assigns the current database timestamp to updated_at whenever a tracked issue is updated.

### Update Trigger

The following trigger invokes the timestamp function before row updates:

```
trg_tracked_issues_updated_at
```

This ensures that contribution update timestamps are maintained at the database level.

### Database Index

The migration creates the following index:

```
idx_tracked_issues_profile_updated_at
```

The index uses:

```sql
(profile_id, updated_at DESC)
```

This supports efficient profile-based retrieval ordered by most recently updated contributions.

## 10. Migration Execution

The contribution tracker migration can be applied through an appropriately authorized PostgreSQL connection or the Supabase SQL Editor.

The existing profiles and tracked_issues tables must be available before applying this migration.

The migration does not create the complete database schema from an empty database.

Before applying migrations to an existing deployment, developers should verify the target database and maintain appropriate backups.

The hosted application has demonstrated successful profile and contribution persistence.

Individual hosted migration execution logs were not independently reviewed during the deployment checkpoint.

## 11. Database Operations

### Profile Operations

- Create a developer profile.
- Retrieve a profile using the client identifier.
- Update developer preferences.

### Contribution Operations

- Resolve the associated developer profile.
- Create a tracked contribution.
- Retrieve profile-scoped tracked contributions.
- Update contribution status.
- Remove tracked contributions.
- Calculate contribution counts.

Database operations are performed through backend services rather than direct browser access to PostgreSQL.

## 12. Data Integrity

The application uses several mechanisms to maintain data consistency:

- Input validation.
- UUID validation.
- GitHub issue identifier validation.
- Duplicate contribution prevention.
- Profile-scoped database operations.
- Supported status restrictions.
- Automatic update timestamps.
- Parameterized SQL queries.

Contribution integration tests verify record creation, retrieval, updates, deletion, duplicate prevention and profile-scoped behavior.

## 13. Database Security

Database connection information is supplied through the backend DATABASE_URL environment variable.

Database credentials must never be included in frontend source code or committed environment files.

The production backend uses secure database connection configuration.

The repository includes a Supabase CA certificate for database connection configuration.

A public CA certificate is not equivalent to a private authentication key.

Parameterized queries reduce SQL injection risks.

However, browser-generated UUID identification does not provide secure authentication. Additional authorization controls are required before unrestricted multi-user production use.

## 14. Database Testing

The contribution API integration suite uses temporary test data and a database transaction.

Test changes are rolled back after execution.

The final Day 10 sequential backend regression passed all 790 tests, including contribution integration tests.

A dedicated test database is recommended to provide stronger separation between development, testing and deployed application data.

## 15. Limitations and Future Improvements

- Complete baseline schema migrations are not currently included in the repository.
- The existing migration requires previously created tables.
- Secure account-based ownership remains a future requirement.
- Database connectivity can affect application availability.
- Cached GitHub data may become stale.
- Backup, recovery and retention policies require further production planning.
- A dedicated isolated test database would improve testing safety.

## 16. Conclusion

OpenScout uses PostgreSQL to provide persistent developer profiles, contribution tracking and issue caching.

The relational data model, validated operations, status constraints and update timestamps support reliable contribution management.

The database design is suitable for the current portfolio demonstration, with additional schema management and security improvements required for broader production use.