# Day 9 - OpenScout Deployment

## Objective

Deploy OpenScout to hosted infrastructure and verify all core
application workflows without local development servers.

## Live Deployment

- Frontend: https://openscout-eosin.vercel.app
- Backend: https://openscout-backend-hph9.onrender.com
- Frontend hosting: Vercel
- Backend hosting: Render
- Database: Hosted PostgreSQL
- Deployment branch: main

## Deployment Configuration

- Production backend configuration and secure database connection.
- Configurable frontend production API endpoint.
- Production CORS configuration.
- Vercel SPA routing configuration.
- Frontend and backend deployed successfully.

## Environment Variables

Backend:
- NODE_ENV
- CORS_ALLOWED_ORIGINS
- CLIENT_ORIGIN
- DATABASE_URL
- PORT
- GITHUB_TOKEN

Frontend:
- VITE_API_BASE_URL

Only variable names are documented. Secret values must remain
in hosting environment settings and must not be committed.

## Database and Migration

Migration file:
backend/migrations/001_contribution_tracker.sql

Hosted database functionality was verified through successful
profile creation, retrieval, editing, contribution tracking,
status updates and persistence after refresh.

The migration file is present in the repository. Individual
migration execution logs were not independently reviewed.

## Live Integration Testing

All core workflows passed manual deployment testing:

- New-user onboarding and profile creation.
- Profile retrieval and hosted database persistence.
- Personalized recommendations.
- Live GitHub search and filtering.
- Internal issue details and Contribution Fit Score.
- Intelli Analysis and personalized contribution reports.
- Contribution tracking and status updates.
- Dashboard statistics and contribution distribution.
- Profile editing and updated recommendations.
- Browser refresh and data persistence.
- Light and dark themes and theme persistence.
- Responsive layouts at 320px and 390px.
- Physical mobile device access.
- Browser console, network and deployment log inspection.
- Application operation with local development servers stopped.

## Deployment Verification

- Vercel production deployment: Ready.
- Render backend deployment: Live.
- Recommendations, search and contribution requests: HTTP 200.
- No blocking deployment defects identified during manual testing.
- Local development ports 5000 and 5173 were not listening.

## Hosting and Performance Limitations

- Render free-tier instances may sleep during inactivity.
- Cold starts may delay requests by 50 seconds or more.
- GitHub API latency and rate limits can affect responsiveness.
- Recommendations took approximately 12 seconds during testing.
- Search took approximately 4.34 seconds during testing.
- Hosting quotas and availability remain provider-dependent.
- Backend root requests may return HTTP 404 because no root
  application route is defined.

## Security Limitations

- Browser-generated UUID identification is not authentication.
- Production-grade authentication and authorization remain required.
- Users with another user's identifier may access or modify
  associated records.
- In-memory rate limiting is not distributed across instances.
- Secrets must remain in hosting environment settings.
- Deployment is suitable for a controlled demonstration,
  not unrestricted production use with sensitive user data.

See SECURITY.md for additional security considerations.

## Deployment Commits

- ff1d5dd: Prepare backend production configuration and
  secure database connection.
- 2f273c6: Configure frontend production API and SPA routing.

## Conclusion

OpenScout has been successfully deployed and its core workflows
have passed manual live integration testing independently of
local development servers.

Day 9 final documentation and deployment checkpoint are
recorded in Git history.

## Final Onboarding Navigation Fix

- Discover and My Contributions are hidden during onboarding.
- Logo, theme toggle and Profile remain available.
- Full navigation is restored after profile creation.
- ESLint and production build passed.
- Live deployment functionality verified by the developer.
- Fix committed and pushed: 4f3ed53.
- Navigation visibility is a UI restriction, not authentication or route protection.
