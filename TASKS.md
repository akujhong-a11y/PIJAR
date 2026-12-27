# PIJAR Tasks

Canonical acceptance details: docs/ROADMAP.md. Check only with verified evidence.

## Phase 00 — Project Foundation
- [x] Draft master blueprint and PRD
- [x] Draft architecture, database, API, AI, licensing and dataset docs
- [x] Draft design, auth, Google, privacy, threat model, testing and deployment docs
- [x] Create ADRs, root instructions, environment template and monorepo placeholders
- [x] Provide per-phase acceptance criteria and structural validator
- [x] Run environment audit on user PC with Codex
- [x] Review unresolved decisions and security/privacy gates at the documentation level
- [x] Perform and record the Phase 00 final acceptance audit
- [x] Record starter ZIP verification reported by the starter author as external acceptance evidence. Direct Codex ZIP testing is NOT RUN.
- [x] Close Phase 00 acceptance on the local audit and external packaging evidence.

## Phase 01 — Core Infrastructure
- [x] Obtain explicit owner approval to begin Phase 01.
- [x] Implement approved scope: Bootstrap Next.js, FastAPI, PostgreSQL/pgvector, Redis/Celery diagnostic task, MinIO and development Compose.
- [x] Verify Compose startup, clean builds, disposable migrations, database persistence, actual task execution, private storage, web/API integration, and frontend, backend and integration tests.
- [x] Record Phase 01 acceptance as PASS with actual evidence in `PROGRESS.md`.

## Phase 02 — Authentication & RBAC
- [x] Obtain explicit owner approval to begin Phase 02.
- [x] Implement Google OIDC, web sessions, organization membership, server-side permissions, audit and guarded portals.
- [x] Verify controlled OAuth callbacks, expiry and revocation, CSRF, the role matrix, two-tenant isolation, browsers and Phase 01 regression.
- [x] Record Phase 02 acceptance status and live OAuth evidence.
- [x] Verify linked-account Google sign-in and the authorized local SUPERADMIN bootstrap, including grants and audit events.
- [x] Record owner-reported SUPERADMIN portal access and corroborate live logout and Google re-login in the primary audit log.
- [x] Verify local ADMIN membership provisioning, organization-scoped grants, audit events and account isolation.
- [x] Verify the provisioned ADMIN can open `/admin` and is denied `/superadmin` after a live Google sign-in.
- [x] Distinguish global role, active portal access, organization role and membership status in the profile. Verify the display and portal access with isolated regression tests.
- [x] Verify the local OAuth origin and callback, improve flow recovery, and give the participant, organizer, and superadmin portals distinct layouts with shared account navigation.
- [x] Re-run the Phase 02 acceptance suites, Phase 01 regression and credential checks after the authentication and interface refinements.
- [x] Reproduce and correct the subsecond Google ID token issuance-time rejection in the local API.
- [x] Confirm a fresh live Google sign-in for the organizer with the corrected verifier.
- [x] Select the post-login portal from current RBAC grants and honor only authorized internal return paths.
- [x] Render session-aware logo navigation and verify session persistence across page changes, refresh, and intentional logout.
- [x] Verify the designated live CLIENT account in the primary database and record the owner's manual role checks. Verify both privileged-portal denials in the isolated browser regression.

### Phase 02H — UI/UX refinement

- [x] Obtain explicit Phase 02H approval and record the owner's report that the preceding authenticated navigation and all-role manual checks were complete.
- [x] Refine the public pages, login states, profile, account navigation, and each role workspace using the existing design system and assets.
- [x] Verify lint, typecheck, formatting and the production web build.
- [x] Verify the five viewports, keyboard navigation, accessibility, and authentication, redirect, RBAC and navigation regressions on the isolated stack.
- [x] Record Phase 02H acceptance as PASS, the saved validation evidence, and the separate manual Google walkthrough in `PROGRESS.md`.

#### Role-based dashboard refinement

- [x] Render separate platform, organization, and participant layouts from the existing server-authorized portal response.
- [x] Move personal details to the profile and document the future navigation destinations.
- [x] Verify the distinct layouts, keyboard access, responsive views and session regressions on the isolated stack. Capture all three portals at 390 px and 1440 px.
- [x] Synchronize the authorized local web runtime at `http://localhost:3100`, verify service readiness and preserve Google OAuth configuration. Match all six role screenshots on the identical web image in the isolated stack.

### Phase 02I — Final acceptance audit

- [x] Obtain explicit approval for the final acceptance audit and review the implementation against the Master Blueprint and Phase 02 architecture.
- [x] Run Phase 00 and Phase 01 regressions, current builds, lint, typecheck, formatting, and disposable PostgreSQL authentication and RBAC suites.
- [x] Run the isolated browser and accessibility checks, including the sign-in button's configured and unconfigured states.
- [x] Verify the local Google configuration and the registered SUPERADMIN and ADMIN organization grants using read-only checks.
- [x] Record the owner's 21/21 live report, corroborate the three accounts with read-only evidence and close Phase 02 as PASS against the full [22-criterion matrix](VALIDATION.md#phase-02i--closure-audit).

## Phase 03 — Event & Album Management
- [x] Obtain explicit owner approval to begin Phase 03 after Phase 02 acceptance. Verify the clean checkpoint `9dd99b0` on `main` and `origin/main`.
- [x] Implement event and album CRUD, invitation link and QR, redemption and participant access.
- [x] Verify CRUD, state validation, invitation expiry and revocation, and cross-tenant rejection. Run migration, browser, accessibility and regression suites.
- [x] Record implementation evidence and the open manual acceptance gate.
- [x] Activate Phase 03 on the authorized local runtime. Verify the forward migration, catalog routes, and preserved OAuth and membership configuration.
- [x] Record the owner's manual walkthrough and close Phase 03 as **CLOSED/PASS** on 2026-12-27 WIB. [Acceptance matrix](VALIDATION.md#phase-03--event-and-album-management)

## Phase 04 — Photo Upload Pipeline
- [x] Verify Phase 03 CLOSED/PASS and clean checkpoint `dd3ebcf` before implementation.
- [x] Implement JPEG/PNG and ZIP uploads, private MinIO storage, Celery processing, thumbnails, deduplication and scoped Admin/Client album integration.
- [x] Verify validation, upload limits, ZIP safety, migration and persistence, retry, tenant isolation and Phase 01–03 regressions.
- [x] Apply the forward migration and verify the latest API, web and worker images on the main local stack.
- [x] Record the owner's manual test report and close Phase 04 as **CLOSED/PASS** on 2026-12-27 WIB. Phase 05 requires explicit approval. [Acceptance matrix](VALIDATION.md#phase-04--photo-upload-pipeline)

## Phase 05 — AI Face Indexing
- [x] Verify the clean Phase 04 CLOSED/PASS checkpoint `a294016` and record the authorized Phase 05 preflight.
- [x] Audit code and weight terms and record CPU/GPU runtime probes and Phase 01–04 regression evidence.
- [x] Rotate the exposed local PostgreSQL administrator credential, isolate test credentials, and verify sanitized diagnostics and preserved data.
- [x] Recheck exact SCRFD-1G, SFace FP32 and SFace INT8 artifacts for commercial deployment. [Commercial artifact decision](docs/MODEL_LICENSES.md#commercial-artifact-decision)
- [x] Record the historical pre-05A closure gate. [Earlier audit matrix](VALIDATION.md#phase-05--final-acceptance-audit)
- [x] **05A PASS.** Providers, release checks, indexing migration and pgvector, Celery queue and retry, scoped consent and deletion, sanitized audit and Admin status. [Verification](VALIDATION.md#phase-05a--model-agnostic-infrastructure)
- [ ] Record the owner's isolated 05A walkthrough report. Automated evidence is already PASS. [Walkthrough](docs/TESTING.md#phase-05a-isolated-runtime-walkthrough)
- [x] Compare up to three additional CPU-first detector and embedder combinations. Record the published file metadata, weight terms, provenance gaps and the official commercial fallback. [Alternative review](docs/MODEL_LICENSES.md#phase-05b-alternative-model-resolution)
- [ ] **05B BLOCKED.** Obtain sufficient rights and checkpoint provenance for the selected pipeline. Intel OMZ is the preferred clarification route. Record explicit approval of exact files and any runtime, alignment or embedding architecture change before download. Verify file integrity, integrate CPU adapters and verify preprocessing, quality, dimensions and versioned reindexing. [Current gate](VALIDATION.md#phase-05b--alternative-model-resolution)
- [ ] **05C NOT RUN.** Verify the approved build and migration on the authorized local runtime. Use a consented test event for actual detection, embedding, resource measurements and manual checks.
- [ ] **05D NOT RUN.** Audit Phase 05 criteria, record actual model and manual evidence, and request explicit approval before Phase 06.

## Phase 06 — AI Face Search
- [ ] Implement approved scope: Selfie sementara, quality check, similarity ranking dalam event dan kontrak hasil kosong, satu, atau banyak kandidat untuk navigasi Phase 08.
- [ ] Verify: Uji known/unknown, lookalike, revoked access, dua tenant, latency dan privacy cleanup.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 07 — Google Drive Integration
- [x] Record the dependency-based schedule and confirm Drive uses the Phase 04 photo pipeline. [Roadmap adjustment](docs/ROADMAP.md#urutan-implementasi-berdasarkan-dependensi)
- [x] Record explicit implementation approval and verify the accepted Phase 04 checkpoint and existing working tree.
- [x] Implement public link import, separate Drive OAuth and Picker, preview/selection, scoped history, Celery import and private photo ingestion.
- [x] Verify fixture imports and affected backend regressions on disposable PostgreSQL. Activate the local build and verify migration, health and preserved data. [Validation](VALIDATION.md#phase-07--google-drive-integration)
- [x] Make Drive the third choice in the Admin album and verify the setup fallback, same-album selection, progress and direct-upload regression on the refreshed local build. [UI and runtime evidence](VALIDATION.md#phase-07--admin-album-drive-entry-point)
- [x] Rotate local PostgreSQL, Redis, MinIO and S3 credentials, verify rejection of the old credentials and preserve persisted data. [Remediation evidence](VALIDATION.md#phase-07--drive-configuration-and-credential-remediation)
- [x] Keep the Drive link editable without Cloud credentials and verify hover, request bounds and failure states on the updated web build. [Regression results](VALIDATION.md#phase-07--drive-configuration-and-credential-remediation)
- [x] Add session-scoped before-import thumbnails and responsive selection controls. Verify fixture coverage and the updated local access guard. [Drive preview UX evidence](VALIDATION.md#phase-07--drive-preview-ux)
- [x] Fix preview cancellation, selection/consent reset, destination validation and Drive connection status. Audit related authorization, photo sharing and invitation flows. [Functional audit](docs/FUNCTIONAL_AUDIT.md)
- [x] Run the Phase 00–07 master regression and verify the final local build. Keep fixture, live runtime and manual acceptance evidence separate. [Verification and manual checklist](docs/FUNCTIONAL_AUDIT.md#bukti-pengujian)
- [ ] Separate Google sign-in security follow-up. Replace the exposed secret on the existing Cloud client and verify fresh sign-in after disabling the previous secret. [Rotation procedure](SECURITY.md#google-sign-in-secret-rotation)
- [x] Record the owner's PASS for real Drive public and private sources, OAuth/Picker and access after revocation or disconnect. Attribute fixture results separately. [Closure evidence](VALIDATION.md#phase-07--final-acceptance-and-closure)
- [x] Record all five mandatory criteria as PASS and mark Phase 07 **CLOSED/PASS** on 2026-12-27 WIB.
- [x] Record explicit approval for 08B design foundation. Later subphases require separate approval.

## Phase 08 — Client Experience
- [x] Complete Phase 08A planning. Verify Phase 07 closure and the Git checkpoint, audit 14 current pages and their workflows, and record design direction, implementation gates and regression coverage. [Audit](docs/PHASE08_UI_UX_AUDIT.md) · [Plan](docs/PHASE08_IMPLEMENTATION_PLAN.md)
- [x] Implement 08B shared tokens, controls, layout foundations and development preview. [Design system](docs/DESIGN_SYSTEM.md#phase-08b--ui-foundation) · [Validation](VALIDATION.md#phase-08b--design-system-and-ui-foundation)
- [x] Verify 08B static checks, build, responsive and keyboard accessibility, Phase 00–07 regression and runtime. Record scope **PASS** and keep manual provider checks attributed separately. [Acceptance evidence](VALIDATION.md#phase-08b--design-system-and-ui-foundation)
- [x] Record the scope approved for 08C and defer workspace refinement to a proposal under 08D. [ADR 0014](docs/adr/0014-phase-08c-public-and-auth-order.md)
- [x] Implement public and account presentation for 08C with the approved editorial asset, status and recovery patterns. [Design system](docs/DESIGN_SYSTEM.md#phase-08c--editorial-public-and-account-pages)
- [x] Verify 08C regression, responsive behavior, accessibility checks and local runtime. Distinguish automated and fixture results from live Google testing. [Evidence](VALIDATION.md#phase-08c--public-and-authentication-redesign)
- [x] Record explicit approval for the Admin and Superadmin scope in 08D, with Client redesign deferred. [ADR 0015](docs/adr/0015-phase-08d-admin-workspace-boundary.md)
- [x] Deliver and validate the 08D workspace shell, scoped overview and event-to-album, photo, invitation and import workflows. [Evidence](VALIDATION.md#phase-08d--admin-and-superadmin-workspaces)
- [x] Obtain explicit owner approval for the Client presentation and the original-download migration and API. [ADR 0016](docs/adr/0016-phase-08e-client-gallery-and-download-gate.md)

### Phase 08E — Client gallery and originals

- [x] Deliver the authorized event directory, invitation continuation and responsive album viewer on the existing participant routes.
- [x] Add default-off individual and batch permissions, EXIF/GPS confirmation, original delivery and bounded private ZIP jobs.
- [x] Verify disposable migration rollback and reapplication, byte fidelity, two independent participants in two organizations, retry and revocation after preparation.
- [x] Verify browser, responsive and accessibility checks, update the local runtime and capture before/after desktop and mobile screenshots.
- [x] Obtain explicit approval for the album ZIP cancellation endpoint. [ADR 0016 addendum](docs/adr/0016-phase-08e-client-gallery-and-download-gate.md#addendum--reset-zip-downloads-on-cancel-all)
- [x] Implement and verify the **Batalkan semua** reset, including backend cancellation, worker coordination, storage cleanup and isolation. Activate the verified build on the local stack. [Hotfix evidence](VALIDATION.md#phase-08e-hotfix--reset-zip-on-cancel-all)
- [x] Verify independent ZIP selections, **Kosongkan pilihan** and confirmation for **Batalkan semua ZIP**.
- [x] Obtain explicit approval for the individual cancellation, job-list recovery and idempotent creation API addendum. [Decision](docs/adr/0016-phase-08e-client-gallery-and-download-gate.md#addendum--independent-zip-lifecycle)
- [x] Verify individual cancellation, account-scoped recovery, durable creation replay, security and regressions. Activate the verified lifecycle build at `localhost:3100`. [Lifecycle evidence](VALIDATION.md#phase-08e-final-download-lifecycle-hotfix)
- [ ] Record live Google and physical-device manual walkthroughs separately. [Manual checklist](docs/TESTING.md#manual-checklist-for-08e)
- [ ] Start Phase 08F only after explicit approval. Canonical Phase 08 acceptance still requires the Phase 06 result contract.
- [ ] Implement approved scope: Galeri hasil, detail, favorites, preview dan download.
- [ ] Verify: Playwright pada desktop/mobile, keyboard, expiry link, pencabutan akses setelah penerbitan link, akses foto terlarang, empty/loading/error.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 09 — Admin Dashboard
- [ ] Implement approved scope: Dashboard event, upload monitor, storage dan analytics.
- [ ] Verify: Uji dua tenant, real metrics, job states, retry, responsive UI.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 10 — Superadmin Dashboard
- [ ] Implement approved scope: Organisasi, akun, role, audit dan health.
- [ ] Verify: Uji permissions, suspend/revoke, redaksi log, system health, audit immutability policy.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 11 — Security Hardening
- [ ] Implement approved scope: Threat model, hardening dan verifikasi lintas layanan untuk retensi, deletion, abuse prevention dan security tests.
- [ ] Verify: Security integration tests, penetration checklist, restore/delete reconciliation.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 12 — Performance Optimization
- [ ] Implement approved scope: Image optimization, cache, indexing dan benchmarks.
- [ ] Verify: Load test 50 concurrent sebagai target awal, 10k embedding, LCP dan p95 latency.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 13 — Production Deployment
- [ ] Implement approved scope: Staging/production VPS, HTTPS, CI/CD, backup dan monitoring.
- [ ] Verify: Smoke test HTTPS, migration, restore drill, rollback, monitoring alerts.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 14 — Mobile Foundation
- [ ] Implement approved scope: Flutter, Android Studio, API client dan secure session design.
- [ ] Verify: flutter analyze/test, emulator dan physical-device smoke test.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 15 — Mobile Client Features
- [ ] Implement approved scope: Google login, event access, camera, pencarian dan galeri.
- [ ] Verify: Widget/integration tests, login real staging, camera, download dan unauthorized access.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 16 — Mobile Testing & Release
- [ ] Implement approved scope: Device matrix, release signing, APK/AAB dan privacy review.
- [ ] Verify: Uji device/emulator, release build, network interruption, regression dan install.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 17 — Final Acceptance Audit
- [ ] Implement approved scope: Audit end-to-end, docs, security, performance dan release v1.0.
- [ ] Verify: Full regression, deployment and recovery drill, final sign-off dan release checklist.
- [ ] Record evidence, acceptance status and explicit next-phase approval.
