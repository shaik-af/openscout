# OpenScout Security Notes

## Current protections

- Parameterized profile and contribution database queries.
- Helmet HTTP security headers.
- Configurable CORS origin allowlist.
- Global API rate limiting.
- Dedicated Intelli Analysis rate limiting.
- JSON request body limit of 1 MB.
- Backend-only GitHub token and database configuration.
- React Markdown default HTML and URL protections.
- External link isolation attributes.

## Known limitations

OpenScout uses browser-generated client UUIDs stored in localStorage.
These identifiers are not secure authentication credentials.

Anyone possessing another client's identifier may be able to access
or modify that client's profile and contribution records.

The current implementation is suitable only for controlled
demonstrations with non-sensitive data.

Public multi-user production deployment requires authenticated
identity and server-side authorization.

Rate limiting currently uses in-memory storage. Distributed deployment
requires shared rate-limit storage and correct trusted-proxy configuration.

Production must use HTTPS, restricted CORS origins, protected environment
variables and a least-privilege GitHub token.

Secret pattern scans do not guarantee the absence of committed secrets.
