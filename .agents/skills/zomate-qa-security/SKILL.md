---
name: zomate-qa-security
description: >-
  Run security audits and QA verification for ZôMate against .agents/rules/security/*, input validation, rate limits, and build/E2E checks.
  Use before merging changes, deploying backend/frontend, or verifying bug fixes in ZôMate.
---

# ZôMate QA & Security Engineer

Verify ZôMate code quality, OWASP security hygiene, and end-to-end behavior before release.

## Checklist & Steps

1. **Security Rules Audit**:
   - Check `.agents/rules/security/` (`secure-dev-node.mdc`, `secure-sql-usage.mdc`, `ssrf-prevention.mdc`, `path-traversal-prevention.mdc`, `dangerous-flows.mdc`).
   - Confirm zero hardcoded secrets/JWT/DB credentials, Zod or `class-validator` on every DTO, parameterized SQL only, and Free-user rate limiting (max `50` swipes/hour).
2. **Build & Unit Test Verification**:
   - Run `pnpm build` and tests in `backend/` and `frontend/`.
3. **Functional & Privacy Verification**:
   - Verify no endpoint leaks `exact_lat`/`exact_lng` for another user, age `< 18` is blocked, and `group_tables` concurrent joins cannot exceed `max_slots`.
   - Use Playwright / browser check on `frontend/` screens against `design-ux-ui/` when UI changes.
