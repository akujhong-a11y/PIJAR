# Changelog

## Unreleased — Phase 08E Client gallery and original downloads

- Separated clearing the current selection, cancelling an individual ZIP and confirmed album-wide ZIP cancellation. Accepted ZIP requests reset the selection. Rejected requests preserve it. Added owner-scoped ZIP recovery across sessions and idempotent retry after a lost creation response. Verified the lifecycle and activated the final build locally.

- Added owner- and album-scoped ZIP cancellation to **Batalkan semua** with confirmation feedback, rejection of previous delivery links, race-safe worker transitions and cleanup of temporary archives. Original photo downloads remain available by permission. The hotfix passed backend and browser regression and is active on the local stack.

- Replaced the participant overview with the authorized **Acara saya** directory, event album navigation and a private, keyboard- and touch-friendly thumbnail viewer. Successful invitation redemption opens the authorized event.
- Added default-off permission for originals, organizer controls for individual and page selections, and an EXIF/GPS warning before granting access.
- Added session-bound original delivery and expiring ZIP parts with progress, bounded worker processing, retry and permission rechecks at delivery. Revoking a photo also invalidates an archive prepared under its prior permission.
- Verified migration, isolation, file fidelity, browser delivery, seven responsive widths and the local runtime. Phase 08E implementation and automated acceptance **PASS**.

## Unreleased — Phase 08D Admin and Superadmin workspaces

- Unified the authorized workspace navigation, breadcrumb, role and account controls. Added a bounded Admin overview from real catalog, photo and import responses and clarified Superadmin health and permission presentation.
- Prioritized albums and invitations in event detail. Added destructive confirmation dialogs and an enlarged authorized thumbnail view. Kept direct uploads, ZIP, Drive and Picker flows with clearer selection, availability and progress feedback.
- Verified backend, browser, secret scanning and main runtime regressions. Phase 08D **PASS**; Client redesign in 08E stays **NOT RUN**.

## Unreleased — Phase 08C public and authentication redesign

- Reworked the public landing around a panoramic editorial photo, actual organizer and attendee workflows, photo privacy and functional navigation.
- Updated login, profile, status, invitation and recovery screens using the Phase 08B design system. Kept the existing role redirects, session and invitation contracts.
- Added regressions for public states at seven widths, malformed and unavailable invitations, service recovery, and image layout reservation. Recorded the approved 08C scope and separate 08D gate in ADR 0014.
- Matched the landing image sizes to the responsive shell and verified that the 390 px view requests a 384 px candidate at DPR 1. Refreshed the local web service. Phase 08C **PASS**.

## Unreleased — Phase 08B design system and UI foundation

- Centralized the ivory, bronze and charcoal palette, locally bundled editorial/interface typography, component spacing, contrast, focus, semantic feedback and reduced-motion tokens.
- Refined the landing and sign-in presentation and adopted shared controls in catalog, upload and Drive surfaces. Added a synthetic development component preview and confirmed the production not-found response.
- Verified browser and backend regressions and refreshed only the local web service. Phase 08B **PASS**. Phase 08C remains **NOT RUN**.

## Unreleased — Phase 08A UI/UX audit and design direction

- Audited 14 web pages and their embedded workflows. Added a design and implementation plan covering typography, tokens, role-specific navigation, responsive layouts and regression gates. Phase 08A planning is complete. Phase 08 implementation is **NOT RUN**.
- Reconciled the phase status and documentation with the local Phase 07 and 08A checkpoint `64d6c84`.

## Unreleased — Phase 07 Google Drive integration

- Closed Phase 07 as **CLOSED/PASS** on 2026-12-27 WIB after recording the owner's live Drive PASS, corroborating public and authorized imports in PostgreSQL, and reusing regression evidence for the unchanged build.
- Fixed bulk deselection and consent, added review and Picker cancellation, preserved the draft during destination pagination, and verified the event–album association. Connection feedback now follows the current Drive grant.
- Fixed same-tab invitation replacement and synchronized photo sharing controls with the confirmed API response. Added browser request deadlines for catalog, photos and indexing. Recorded the Phase 00–07 functional audit.
- Added a scoped organizer workflow for Drive links and Picker, with preview, partial selection, per-file progress, retry and import history.
- Added separate Drive OAuth with session-bound state, PKCE and encrypted per-organization grants. The Drive worker applies bounded reads and reuses the private photo pipeline and event-scoped deduplication.
- Added disposable PostgreSQL and Drive HTTP fixture coverage. Live Google Drive evidence is recorded separately.
- Added Google Drive as a third source directly in Admin album uploads. The album reuses the Phase 07 preview and status UI and shows setup instructions when the required credentials are missing.
- Kept the Drive link editable before setup, distinguished disabled controls from active requests, and bounded Drive requests and Picker waits.
- Added private before-import Drive thumbnails, an enlarged photo dialog, and paginated review with bulk selection, a live count and total size, loading placeholders and a fallback.
- Completed the local Drive environment template and generated the missing Fernet key locally. Rotated exposed local PostgreSQL, Redis, MinIO and S3 credentials. The separate Google sign-in secret still needs rotation in Google Cloud.

## Unreleased — Dependency-based roadmap adjustment

- Preserved all 18 canonical phases and their acceptance criteria. Recorded which work can advance while artifact approval remains blocked and recommended Phase 07 Drive Integration as the next scope for explicit approval.

## Unreleased — Phase 05B alternative model resolution

- Compared Intel OMZ, NXP/fal and Qualcomm alternatives using published artifact metadata and separate checkpoint and training-data evidence. Recorded the conditional Intel CPU path and the official licensed fallback. Phase 05B remains blocked.

## Unreleased — Phase 05B artifact gate

- Reused Phase 05A automated evidence and recorded the pending owner walkthrough, exact checkpoint rights and artifact approval. Main Docker readiness passed. Phase 05B remains blocked before model download and integration.

## Unreleased — Phase 05A model-agnostic infrastructure

- Added detector and embedder contracts, an approval-gated artifact validator, versioned PostgreSQL jobs and variable-dimension pgvector storage.
- Added consent, independent review, expiration, withdrawal and scoped deletion. Admin albums display real job status and model availability.
- Verified infrastructure with generated photos and providers on disposable PostgreSQL and isolated Docker images. Phase 05 remains open pending commercial rights and approval for actual artifacts.

## Unreleased — Phase 05 model and runtime review

- Rotated the exposed local PostgreSQL administrator credential, separated test credentials, and added safe pytest traceback defaults and report redaction.
- Clarified commercial clearance, exact checkpoint provenance and CPU-first technical fit for SCRFD-1G and SFace.

- Verified Phase 04 checkpoint `a294016`, reviewed published model license and provenance records, and ran CPU and CUDA resource probes without trained weights.
- Recorded candidate metadata and approval gaps. Indexing remains blocked until pretrained artifacts are cleared and approved.
- Recorded the Phase 05 final acceptance audit as **BLOCKED**. Verified the unchanged approved Phase 04 runtime and documented the indexing criteria that remain untested.

## Unreleased — Phase 04 Photo Upload Pipeline

- Added scoped JPEG/PNG and ZIP upload, private original storage, metadata, thumbnails and event-wide deduplication.
- Added a PostgreSQL-backed queue, real Celery processing with bounded retry, staged object reconciliation and job status in Admin albums.
- Added explicit photo sharing and protected previews in participant albums. Thumbnail delivery rechecks photo visibility and the current event grant.
- Applied migration `0004_photo_ingestion` to the main local stack after isolated testing and activated matching API, web and worker images.
- Closed Phase 04 as **CLOSED/PASS** on 2026-12-27 WIB. Recorded the owner's manual results, repeated the required regressions, verified a complete JPEG/PNG ZIP in the isolated Celery worker and confirmed private storage on the main stack.

## Unreleased — Phase 03 Event & Album Management

- Added scoped event and album management for active organization admins, protected participant event pages, and invitation links and QR codes.
- Added reversible Alembic revision `0003_event_and_album` with tenant foreign keys, event grants, invitation limits and scoped API permissions.
- Added invitation redemption and revocation checks, management audit entries, and isolated API and browser coverage.
- Activated Phase 03 on the authorized local runtime with the forward migration and new API and web containers. Verified the catalog routes and preserved Google OAuth settings, roles and memberships.
- Closed Phase 03 as **CLOSED/PASS** on 2026-12-27 WIB. Recorded the owner's manual report separately from the automated suites, confirmed the active runtime and database, and completed the credential and sensitive-data audit.

## Unreleased — Phase 02 Authentication & RBAC

- Added a reversible PostgreSQL identity migration for accounts, sessions, roles, permissions, tenant memberships and audit records.
- Added Google authorization code with state, nonce and PKCE, server-side token validation, opaque revocable sessions and scoped portal checks.
- Added auditable local SUPERADMIN bootstrap and organization membership administration. Added guarded login, profile, portal and access-denied pages.
- The local build, PostgreSQL migration, 13 backend tests, 8 Playwright tests and 7 Phase 01 regression tests passed. Live Google sign-in and the owner bootstrap were verified locally. Phase 02 acceptance is PARTIAL pending the requested live CLIENT check and the SUPERADMIN logout and re-login sequence.
- Verified local ADMIN provisioning for an existing Google-linked account and organization. PostgreSQL confirmed the scoped grant, session revocation and audit events. A fresh Google session opened `/admin` and was denied `/superadmin`. The isolated API and Playwright portal checks also passed.
- Clarified account profiles by displaying global role, active portal access, organization role and membership status separately. The updated browser regression covers active and disabled memberships, portal denial and mobile accessibility.
- Bound Google sign-in to the configured public origin, enabled explicit account selection, and added clearer OAuth restart messages and fixed audit reasons. Refined the login, access-denied and authenticated pages, with distinct role workspaces and an account menu.
- Re-ran the acceptance suites on 2026-12-27 WIB. The build, 8 Playwright tests, 14 backend tests, 7 Phase 01 regression tests and credential audit passed. Phase 02 remains PARTIAL pending the requested live CLIENT and SUPERADMIN checks.
- Fixed a reproduced Google sign-in rejection caused by a subsecond ID token issuance-time lead. The verifier retries once after a short wait with the same claim checks and a single authorization code exchange.
- Added post-login redirects based on current account and organization grants. Valid return paths are honored only when the authenticated account can open them.
- Made the navbar session-aware. The logo uses the current authorized portal for signed-in users, and the **Masuk** link appears for guests.

### Phase 02H UI/UX refinement

- Refined the landing and sign-in layouts with the existing editorial photograph, session-aware actions, and clearer pending, disabled, and error states.
- Added section navigation for the superadmin and organizer workspaces, clarified membership and account details, and kept the participant workspace focused on participant access.
- Moved the focused skip link above the header so it cannot cover the page heading on a narrow screen.
- Closed Phase 02H with acceptance PASS on the production build, five viewport checks, 10 browser tests, one targeted sign-in presentation test, and 18 backend regressions. The manual walkthrough with real Google accounts on the refined UI remains NOT RUN.
- Added a SUPERADMIN console with API readiness and readable platform access, an ADMIN workspace centered on active organization memberships, and a CLIENT home with horizontal navigation and an editorial empty state.
- Reused the account menu and kept personal account information on the profile. Documented planned destinations in the page inventory.
- Verified the dashboard layouts in five viewports. The build, 10 browser tests, one synthetic sign-in test and 18 backend regression tests passed. Saved six role screenshots at mobile and desktop widths.

### Phase 02I final acceptance audit

- Re-ran the Phase 00 starter checkpoint validator and the Phase 01 and Phase 02 suites. Verified current web builds, portal behavior and responsive accessibility on the isolated browser stack.
- Added Git ignore coverage for PostgreSQL password files and common database dump files. Rechecked the working tree, reachable Git history and local runtime for sensitive data.
- Correlated live Google audit entries for the organizer and owner. The preceding audit left acceptance blocked pending the remaining account walkthrough evidence.
- Closed Phase 02 as PASS on 2026-12-27 WIB with 22/22 audit criteria. Recorded 21/21 owner-reported manual checks separately from the automated suites and Google fixtures. Confirmed the designated campus Google-linked CLIENT in the main database and matched all six approved dashboard screenshots. Phase 03 awaits explicit approval.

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
