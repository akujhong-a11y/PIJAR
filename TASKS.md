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
- [ ] Verify SUPERADMIN portal access after a live logout and Google re-login.
- [x] Verify local ADMIN membership provisioning, organization-scoped grants, audit events and account isolation.
- [x] Verify the provisioned ADMIN can open `/admin` and is denied `/superadmin` after a live Google sign-in.
- [x] Distinguish global role, active portal access, organization role and membership status in the profile. Verify the display and portal access with isolated regression tests.
- [x] Verify the local OAuth origin and callback, improve flow recovery, and give the participant, organizer, and superadmin portals distinct layouts with shared account navigation.
- [x] Re-run the Phase 02 acceptance suites, Phase 01 regression and credential checks after the authentication and interface refinements.
- [ ] Verify the requested live CLIENT account and confirm both privileged portals deny access.

## Phase 03 — Event & Album Management
- [ ] Obtain explicit owner approval to begin Phase 03 after Phase 02 acceptance.
- [ ] Implement approved scope: CRUD event/album, undangan dan event access.
- [ ] Verify: Integration test CRUD, validasi state, invitation dan cross-tenant.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 04 — Photo Upload Pipeline
- [ ] Implement approved scope: Multiple upload, ZIP, storage privat, thumbnail, deduplikasi dan jobs.
- [ ] Verify: Uji fixture lokal, batas ukuran, traversal, ZIP bomb, MIME palsu, retry idempotent.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 05 — AI Face Indexing
- [ ] Implement approved scope: Seleksi model berlisensi, deteksi, quality gate, embedding dan evaluasi.
- [ ] Verify: Uji dengan peserta berizin, no-face/multi-face, rerun, kegagalan parsial, evaluasi baseline.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 06 — AI Face Search
- [ ] Implement approved scope: Selfie sementara, quality check, similarity ranking dalam event dan kontrak hasil kosong, satu, atau banyak kandidat untuk navigasi Phase 08.
- [ ] Verify: Uji known/unknown, lookalike, revoked access, dua tenant, latency dan privacy cleanup.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 07 — Google Drive Integration
- [ ] Implement approved scope: Public link import, OAuth terpisah, Picker bila diperlukan.
- [ ] Verify: Uji public/private/revoked link, invalid URL, quota, SSRF, pagination, duplicate, partial failure.
- [ ] Record evidence, acceptance status and explicit next-phase approval.

## Phase 08 — Client Experience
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
