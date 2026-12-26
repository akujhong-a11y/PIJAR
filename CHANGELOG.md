# Changelog

## Unreleased — Phase 02 Authentication & RBAC

- Added a reversible PostgreSQL identity migration for accounts, sessions, roles, permissions, tenant memberships and audit records.
- Added Google authorization code with state, nonce and PKCE, server-side token validation, opaque revocable sessions and scoped portal checks.
- Added auditable local SUPERADMIN bootstrap and organization membership administration. Added guarded login, profile, portal and access-denied pages.
- The local build, PostgreSQL migration, 13 backend tests, 8 Playwright tests and 7 Phase 01 regression tests passed. Live Google sign-in and the owner bootstrap were verified locally. Phase 02 acceptance is PARTIAL pending the requested live CLIENT check and the SUPERADMIN logout and re-login sequence.
- Verified local ADMIN provisioning for an existing Google-linked account and organization. PostgreSQL confirmed the scoped grant, session revocation and audit events. A fresh Google session opened `/admin` and was denied `/superadmin`. The isolated API and Playwright portal checks also passed.
- Clarified account profiles by displaying global role, active portal access, organization role and membership status separately. The updated browser regression covers active and disabled memberships, portal denial and mobile accessibility.
- Bound Google sign-in to the configured public origin, enabled explicit account selection, and added clearer OAuth restart messages and fixed audit reasons. Refined the login, access-denied and authenticated pages, with distinct role workspaces and an account menu.
- Re-ran the acceptance suites on 2026-12-27 WIB. The build, 8 Playwright tests, 14 backend tests, 7 Phase 01 regression tests and credential audit passed. Phase 02 remains PARTIAL pending the requested live CLIENT and SUPERADMIN checks.

## Unreleased — Phase 01 core infrastructure (2026-12-26)

- Added the local Next.js landing and diagnostics routes, design tokens, licensed fonts and a synthetic editorial image.
- Added FastAPI health and OpenAPI, scoped development credentials, pgvector migration, a Redis/Celery diagnostic worker, and private MinIO storage.
- Added development Compose, npm and Python locks, local credential initialization, and verification for web, API, migrations, jobs, object storage and persistence.
- Corrected keyboard skip-link placement after mobile accessibility testing. Verified responsive layout and live/offline API status on the production web image.
- Closed Phase 01 with acceptance PASS after the complete Compose build, health checks, real integration tests and credential audit. Phase 02 approval remains pending. See `PROGRESS.md` for evidence and ADR 0007 for runtime decisions.

## Unreleased — Phase 00 final acceptance audit (2026-12-26)

- Ran the Windows environment audit, structural validator and Git ignore checks. Docker client, engine and Compose responded.
- Aligned the planning documents on authorized candidate ranking, consent and revocation, event-scoped deduplication, phase boundaries and accessible palette use. Recorded proposed clarifications in ADR 0006.
- Finalized Phase 00 acceptance as PASS after receiving the starter author's report of pre-handoff ZIP integrity testing, re-extraction, file comparison and structural validation. Recorded the report as external evidence and direct Codex archive testing as NOT RUN. Phase 01 approval remains pending.

## Unreleased — Phase 00 starter (2026-12-26)
- Created project planning documents, ADRs, agent workflow, environment template and monorepo placeholders.
- Defined 18 phase gates, privacy/model licensing constraints and structural validation.
- No application, migrations, dependency installations, biometric dataset, credentials or deployment.
- At packaging, Phase 00 was PARTIAL pending the local audit and owner approval. The starter blueprint version is v1.0 and the product target is v1.0.0.
