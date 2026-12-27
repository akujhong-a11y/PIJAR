# PIJAR — Validation Evidence

## Phase 00 — Historical validation evidence

Date: 2026-12-26 (WIB). Workspace: `D:\pijar`. Environment: Windows build `10.0.26300.10251`, Windows PowerShell `5.1.26100.10248`. Git baseline: `master` before its first commit.

### Local environment

| Check and command | Result | Evidence |
|---|---|---|
| `git --version` | PASS | `2.54.0.windows.1`, exit 0. |
| `node --version` | PASS | `v24.14.1`, exit 0. |
| `python --version` | PASS | `3.13.7`, exit 0. |
| `docker --version` | PASS | `29.10.2`, build `57d3ebd`, exit 0. |
| `docker compose version` and `docker-compose --version` | PASS | Both reported `v5.8.1`, exit 0. |
| `docker context show`, `docker version`, `docker info --format '{{.OSType}}/{{.Architecture}} {{.ServerVersion}}'` | PASS | Context `desktop-linux`. Docker Desktop `4.103.0`, Linux server `29.10.2`; `docker info` returned `linux/x86_64 29.10.2`. |
| `wsl --version`, `wsl --status`, `wsl --list --verbose` | PASS | WSL `3.0.5.0`, kernel `6.18.58.1-1`, default version `2`, distribution `docker-desktop` listed as `Stopped` at query time. All commands returned exit 0. |
| Flutter and Android Studio | NOT RUN | Tool checks deferred to Phase 14. |

### Repository and acceptance verification

| Check | Result | Evidence |
|---|---|---|
| Working tree and index | PASS | `git status --short --branch` reported `No commits yet on master`. `git rev-parse --show-toplevel` returned `D:/pijar`. `git status --porcelain=v1 --untracked-files=all` initially listed 97 untracked starter files. `git ls-files --stage` printed no entries. `git log -1 --oneline` returned exit 128 for the unborn branch. |
| Structural validator before and after documentation edits | PASS | `python scripts/validate_foundation.py` returned exit 0 and reported 38 required files, 53 placeholders and 18 consistent phase gates, including the finalization rerun. It also checked relative Markdown link destinations, an empty model manifest, dataset paths and credential fields. The manual review covered `VALIDATION.md` and all Markdown files under `docs/`. |
| Scope and local tooling files | PASS | `rg --files --hidden --no-ignore -g '!.git/**'` and `git status --porcelain=v1 --untracked-files=all --ignored` corroborated the inventory. Five pre-existing files under `.github/modernize/.runtime/agent-hooks/` are ignored by local hook configuration and were left untouched. |
| Private-path ignore rules and starter allowlist | PASS | `git check-ignore` reported all 10 sample private paths, exit 0. It reported no paths for the five expected trackable files, exit 1. No sample files were created. Commands are recorded below. |
| Starter ZIP acceptance criterion | PASS | External evidence accepted per user direction. On 2026-12-26, the user relayed the starter author's report that ZIP integrity testing, re-extraction, file comparison and structural validation were completed before handoff. See [ADR 0006](docs/adr/0006-phase-00-audit-clarifications.md). |
| Direct starter ZIP testing by Codex | NOT RUN | The original ZIP was unavailable in the workspace. `rg --files --hidden --no-ignore -g '!.git/**' -g '*.zip'` returned exit 1 with no output during the initial audit. The external evidence is a report of the checks performed. Original commands, logs and checksums were not supplied. |
| Design token contrast | PASS | Local Python calculation from the documented sRGB values reproduced the ratios in [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md). Runtime accessibility checks are NOT RUN. |
| Runtime, AI evaluation, OAuth/Drive, security integration and deployment | NOT RUN | Scope and planned evidence are listed in [ROADMAP.md](docs/ROADMAP.md). The validator only evaluates static artifacts. |

```powershell
git check-ignore -- .env .env.local google_client_secret.json datasets/raw/sample.jpg datasets/processed/sample.csv datasets/evaluation/sample.csv models/sample.onnx uploads/sample.jpg storage/sample.bin backups/sample.dump
git check-ignore -- .env.example datasets/raw/.gitkeep datasets/processed/.gitkeep datasets/evaluation/.gitkeep models/manifest.json
```

Phase 00 acceptance is **PASS**. The [progress record](PROGRESS.md) documents closure and the separate approval gate for Phase 01.

## Phase 02 — Final acceptance audit

Date: 2026-12-27 WIB. Local working tree on `main` at base `9834bbe`. Acceptance is **PARTIAL**.

| Validation | Status | Evidence |
|---|---|---|
| Production build and automated web, backend and infrastructure checks | PASS | Web build, lint, typecheck and format passed. Playwright passed 8 tests. Phase 02 Pytest passed 14 tests and Phase 01 regression passed 7 tests. The backend suite ran Alembic upgrade, downgrade and upgrade on its disposable database. The development database reported `0002_identity_and_rbac` and pgvector `0.8.3`. |
| UI visual, accessibility and failure states | PASS | Reviewed six desktop views. A separate Chrome probe checked the six pages at 768 and 1440 px with 12 axe scans and no horizontal overflow. The Playwright suite checked 320 px. A simulated submit exercised the pending sign-in state, and a stopped isolated API exercised the login and profile error states. |
| Google OAuth readiness | PASS | Live HTTP probes confirmed the configured web origin and callback, canonical host redirect, Google authorization redirect and S256 parameters, expected loopback cookie flags, and a safe restart when the browser has no matching flow. OAuth exchange and session controls were tested with signed fixtures. |
| Live account acceptance | PARTIAL | The owner and organizer have active Google links and retained their intended grants. An earlier live organizer session opened `/admin` and was denied `/superadmin`. The requested client account was absent and no owner logout and re-login sequence was recorded at the audit checkpoint. |
| Credential and asset exposure checks | PASS | Seven configured values were checked against 188 Git-visible files. Eleven public or unauthenticated HTTP responses and 60 minutes of API and web logs were scanned for applicable secrets and a synthetic callback marker. No matches were found. The only Git-visible image is the synthetic editorial asset documented in [apps/web/README.md](apps/web/README.md). |

Exact commands, results and recovery steps are in the [Phase 02 progress record](PROGRESS.md).

## Phase 02I — Final acceptance audit

Historical checkpoint. The decision is superseded by the [closure audit](#phase-02i--closure-audit).

Date 2026-12-27 WIB. Working tree on `main` at `a09d479`, Windows PowerShell, Node 24.14.1, Python 3.13.7, Docker Engine 29.10.2 and Docker Compose 5.8.1. This audit supersedes the acceptance status above. The Master Blueprint's web-first, backend permission and organization boundaries match the approved Phase 02 scope. Event and photo grants, Drive import and mobile sign-in remain assigned to later phases.

| # | Acceptance criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Live Google OAuth | BLOCKED | The configured API and PostgreSQL audit confirmed real organizer and owner sign-ins. The complete browser walkthrough for the named roles is still open. |
| 2 | Account persistence | PASS | The live owner and organizer both have one Google link and recurring successful logins. The signed fixture preserves the same account ID on re-login and rejects a second subject with the same email. |
| 3 | Global SUPERADMIN | PASS | Primary database shows the active linked SUPERADMIN, its role audit, and a live logout followed by a new Google login. The fixture opens `/superadmin` with explicit platform grants. Live browser confirmation of the portal is tracked under criterion 1. |
| 4 | Organization ADMIN membership | PASS | Primary database shows global CLIENT and one active ADMIN grant in the specified active organization. Previous live evidence covers `/admin` and denial of `/superadmin`. The same scope is covered by current fixtures. |
| 5 | Default CLIENT | BLOCKED | Current new-user fixtures open `/client` and reject `/admin` and `/superadmin`. The designated campus account is absent from the primary database, so its live portal walkthrough remains open. |
| 6 | Tenant isolation | PASS | The disposable database tests grant two organizations to different accounts and deny cross-tenant UUID reads. Disabling a membership or organization removes the grant. |
| 7 | Server-side RBAC | PASS | FastAPI checks current grants and recent authentication for sensitive writes. Fixture checks deny elevation, verify permissions and confirm restricted database grants. |
| 8 | Role-based redirect | PASS | Signed callbacks exercise default `/superadmin`, `/admin` and `/client`, and verify that an allowed `next` still needs the account's current grants. |
| 9 | Authenticated navigation | PASS | Playwright verifies the correct logo destination for three roles, guest navigation and hidden sign-in links for active sessions. |
| 10 | Session persistence | PASS | Playwright retains the same test session after portal navigation, visiting public routes and refresh. |
| 11 | Session expiration and revocation | PASS | The backend suite verifies expiry, rotation, all-session revocation, and revocation on elevation or account disable. |
| 12 | Logout | PASS | The backend and browser tests verify intentional POST logout, cookie deletion, server revocation and the return to sign-in. Primary audit also records the owner's live logout at 11:27:24 WIB. |
| 13 | CSRF protection | PASS | Cookie-authenticated writes require one exact configured `Origin`. The fixture rejects missing or foreign origins and accepts the authorized origin. |
| 14 | OAuth state, nonce and PKCE | PASS | Signed fixtures verify state, replay denial, nonce, signature and identity claims, and the S256 challenge/verifier at code exchange. |
| 15 | Open redirect protection | PASS | Backend and frontend enforce the exact internal destination allowlist. Browser and signed callback tests reject external targets. |
| 16 | Unauthorized access handling | PASS | Guests go to login. API returns 401 for missing or invalid sessions and 403 for insufficient grants. Browser tests check the denial page. |
| 17 | Audit logging | PASS | Current backend tests verify login, deny, privilege and revocation events. Primary read-only queries confirmed privilege and login entries for the owner and organizer. |
| 18 | Responsive UI and accessibility | PASS | Playwright checks the public pages, login, access-denied page, role portals and profiles at 320, 390, 768, 1024 and 1440 px. Checks cover horizontal overflow, axe rules and keyboard focus/navigation. |
| 19 | Phase 00 and Phase 01 regressions | PASS | Phase 00 validator passed on the exported `fdd7427` checkpoint. The current Phase 01 suite passed 7 tests and its disposable PostgreSQL restart check preserved the synthetic row. |
| 20 | Credentials and sensitive data | PASS | Zero matches across 188 Git-visible paths, 187 historical blobs, 44 API/web log lines and six HTTP responses in the defined checks. `.env`, local PostgreSQL password files and common dump formats pass the ignore probes after the fix. The tracked editorial WebP matches its documented checksum. |

### Evidence sources

- **Automated** — Frontend lint, typecheck, formatting and production builds passed. The host backend suite passed 3 tests. Phase 01 tested actual PostgreSQL/pgvector, Redis, Celery, MinIO and the running API. The existing local services were started for the audit. The primary API and web container IDs and image IDs stayed the same.
- **Fixtures** — Phase 02 Pytest passed 18 tests in 8.54 s, including disposable `pijar_phase02_test` migration upgrade, downgrade and upgrade. Playwright on the separate HTTP origin at port 3102 passed 10 tests in 1.7 min, plus one targeted test in 1.4 min with synthetic provider configuration. An isolated no-flow callback returned 303 and its synthetic query marker was absent from 35 isolated log lines. The signed and browser fixtures use synthetic identities.
- **Live** — The primary DB recorded Google sign-in for ADMIN at 11:24:27 WIB. The SUPERADMIN signed in at 11:24:49, logged out at 11:27:24 and signed in again at 11:27:49 WIB. The final read-only snapshot at 11:30 WIB still showed the active global SUPERADMIN and scoped ADMIN, with the designated CLIENT absent. The owner previously reported manual tests for all roles after the authenticated-navigation fix. That owner-supplied report does not identify the designated campus account or confirm the browser result for this live SUPERADMIN sequence. Direct completion of a Google account chooser by Codex was **NOT RUN**.

**Phase 02 acceptance BLOCKED** pending the full live role walkthrough. [PROGRESS.md](PROGRESS.md#phase-02i-final-acceptance-audit) records commands and follow-up. Phase 03 is **NOT RUN**.

## Phase 02I — Closure audit

2026-12-27 WIB. Base `a09d479` on `main` with the Phase 02 working tree. Primary Next.js build `KmkS68z_0oGCmUkv6KIpI` on `http://localhost:3100`. The isolated web and main web had identical build IDs and matching SHA-256 fingerprints for the compiled server, static bundle and public assets. The primary API matched all 23 Python and Alembic artifacts reviewed against source. The audit used the existing local runtime and the approved Phase 02 boundary in the [Master Blueprint](docs/MASTER_BLUEPRINT.md) and [Roadmap](docs/ROADMAP.md).

| # | Mandatory criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Docker Engine and service readiness | PASS | Engine 29.10.2, Compose 5.8.1 and both Compose configurations verified. Web, API, PostgreSQL, Redis, Celery worker and MinIO were healthy. The web status showed connected and FastAPI readiness returned HTTP 200. |
| 2 | Google OAuth configuration | PASS | Main API reported Google enabled, origin `http://localhost:3100` and callback `http://localhost:3100/api/auth/google/callback`. Login returned HTTP 200. |
| 3 | Live Google OAuth | PASS | The owner reported 21/21 manual runtime checks with the three designated Google accounts on the current local build. Read-only audit entries corroborate successful Google login for all three accounts. Codex did not operate the provider chooser or complete the callback. |
| 4 | Account persistence | PASS | All three designated accounts are active with one persisted Google link each. The designated campus account was present on the final read-only query. Signed fixtures verify stable account identity on repeat sign-in and deny an email collision. |
| 5 | Global SUPERADMIN role | PASS | The primary database shows the owner as active global SUPERADMIN and records the privilege event. The owner reported live portal access and the fixture checks `/superadmin` and current platform grants. |
| 6 | Organization ADMIN membership | PASS | The primary database shows global CLIENT and one active scoped ADMIN membership in Organisasi Uji A. The owner reported the live Admin check. Browser and API fixtures confirm Admin access and privileged-route denial. |
| 7 | Default CLIENT access | PASS | The designated campus account is active with global CLIENT, one Google link and no ADMIN grant. The owner reported the live CLIENT check. Fixtures open `/client` and deny both privileged portals for the CLIENT role. |
| 8 | Server-side RBAC | PASS | FastAPI checks current permissions and recent sign-in for sensitive writes. Fixtures verify denial of unauthorized role changes and the application's restricted database grants. |
| 9 | Tenant isolation | PASS | The two-tenant fixtures deny cross-organization UUID access and remove organization privileges after membership or organization disable. |
| 10 | Role-based redirect | PASS | Signed callbacks verify the default `/superadmin`, `/admin` and `/client` destinations and allowed internal `next` handling using runtime grants. |
| 11 | Authenticated logo navigation | PASS | Playwright verifies the authorized home destination for each role, visitor navigation and the absence of a sign-in link in an authenticated navbar. |
| 12 | Session persistence, expiration and revocation | PASS | The browser retains its session across navigation and refresh. Backend fixtures verify expiry, login rotation, explicit revocation and revocation on privilege change or account disable. |
| 13 | Logout | PASS | Browser and backend checks verify intentional logout, cookie clearing, revocation and return to login. Primary audit also shows the owner and organizer logging out and signing in again. |
| 14 | OAuth state, nonce and PKCE | PASS | Signed OAuth fixtures exercise one-time state and replay denial, nonce verification, provider signature and claims, and the S256 challenge and verifier in the code exchange. |
| 15 | CSRF protection | PASS | The backend checks the exact configured origin for cookie-authenticated writes. Fixtures deny absent and foreign origins and allow the configured origin. |
| 16 | Open redirect protection | PASS | Backend and web allow only exact internal destinations. Both layers reject external targets, and the callback also checks the account's actual grant. |
| 17 | Unauthorized access handling | PASS | API and browser tests confirm guest rejection, login redirects for invalid or absent sessions, and denial pages for insufficient permissions. The owner's report covers live portal checks. |
| 18 | Audit logging | PASS | Primary audit shows successful logins for all three accounts plus the owner and organizer privilege events. Fixtures verify deny, revoke and privilege events. The application database role cannot read or delete audit records. |
| 19 | Distinct role-based dashboard layouts | PASS | Browser checks distinguish the platform sidebar, organization sidebar and participant horizontal navigation. All six dashboard screenshots match the preceding accepted references. |
| 20 | Responsive layout and accessibility | PASS | Playwright verified laptop and mobile layouts at 320, 390, 768, 1024 and 1440 px. Keyboard focus, horizontal overflow and the configured axe rules passed. |
| 21 | Credential security | PASS | Exact-match and pattern checks found zero applicable matches across 193 Git-visible paths, 187 reachable historical blobs, 518 sampled API and web log lines, and six local HTTP responses. Ignore probes and the editorial asset checksum passed. |
| 22 | Phase 00 and Phase 01 regression | PASS | The starter validator passed on a local export of `fdd7427`. The Phase 01 regression passed seven tests and the disposable PostgreSQL persistence check passed across a restart. |

### Evidence attribution

- **Automated** — Docker Compose configuration, production build, lint, typecheck, formatting, three host unit tests, seven Phase 01 tests, disposable database persistence, the original Phase 00 checkpoint validator, live HTTP readiness, Git and credential scans.
- **Fixtures** — 18 Phase 02 backend tests against `pijar_phase02_test`, 10 Playwright tests against the isolated origin `http://localhost:3102`, and one targeted Playwright case with synthetic provider configuration. These checks covered OAuth protocol and UI behavior with artificial accounts and signed responses.
- **Owner-reported live testing** — 21/21 checks for ZF, Akujhong and the designated campus account on `http://localhost:3100`, reaffirmed during the audit. The read-only database independently confirmed account records, roles and successful Google logins. The most recent login observed for the campus account was 12:14:31 WIB. Live browser progression is attributed to the owner. Codex direct Google OAuth completion is **NOT RUN**.

**Phase 02 CLOSED/PASS — 22/22 mandatory criteria.** No remaining Phase 02 blocker. Phase 03 is ready for separate owner approval and remains **NOT RUN**. See [commands and checkpoint record](PROGRESS.md#phase-02i-closure-audit).

## Phase 03 — Event and Album Management

2026-12-27 WIB. Baseline `9dd99b0` on `main` and `origin/main`. The [closure progress record](PROGRESS.md#phase-03-closure-audit) lists the commands and artifacts.

| Criterion | Status | Evidence |
|---|---|---|
| Event and album management | PASS | Isolated PostgreSQL integration verified scoped creation, reads, updates and deletion. Playwright completed the ADMIN forms and participant album view. The owner reported exercising event and album management. |
| Event lifecycle and publication | PASS | API tests exercised draft, published and archived states, rejected an invalid state, and denied participants access to archived events. Browser fixtures published an event. The owner reported exercising publication. |
| Invitation and participant access | PASS | Disposable API tests covered expiry, revocation, use limits under concurrent redemption and idempotent retry. Slugs confer no access. Playwright verified QR rendering, redemption and loss of reads after revocation. The owner reported exercising invitations and Client access. |
| Migration and persistence | PASS | `0003_event_and_album` downgraded and upgraded in the disposable database while preserving Phase 02 identity and membership. The main database reports the expected revision, retained catalog and audit rows, and the three composite tenant foreign keys. The disposable PostgreSQL restart test preserved a synthetic record. |
| Server-side RBAC and tenant isolation | PASS | API tests cover active scoped ADMIN writes, cross-tenant rejection, invalid or missing sessions, Client read-only access and no automatic catalog grant for SUPERADMIN. Cookie writes require the expected origin. The owner reported access restriction checks. |
| Admin and Client integration | PASS | Same-image Playwright verified the Admin catalog, generated invitation and Client event and album view. The owner reported testing the corresponding flows on the local stack. |
| Input validation and error handling | PASS | API tests cover empty fields, invalid slugs and status, duplicate slugs, invalid invitation limits and generic unavailable-resource responses. Browser tests cover empty and revoked-access states. |
| Responsive UI and accessibility | PASS | Playwright checked catalog views at 320, 768 and 1440 px for overflow and axe violations. The regression suite covered the existing responsive layouts and keyboard navigation. |
| Phase 01 and 02 regression | PASS | Seven Phase 01 tests plus disposable persistence, 21 combined backend tests and 11 Playwright tests passed. Lint, typecheck and Prettier passed. Phase 02 OAuth fixtures are separate from the live sign-in evidence. |
| Latest local Docker runtime | PASS | Six main services healthy. API readiness and web-to-API status returned 200. Guest catalog reads returned 401. Main web and API matched the production build from runtime synchronization and the independently inspected browser test images. |
| Credential and sensitive-data security | PASS | Zero applicable findings in 216 Git-visible files, 227 reachable historical blobs, seven HTTP responses and 423 sampled API and web log lines. Git ignore probes cover local secrets, database backups, personal images and private datasets. The test suite verified invitation digest storage and omission of raw tokens from audit records and listing responses. |

**Manual evidence reported by the owner.** The owner confirmed completing the walkthrough for events, albums, publication, invitations, Client access and access restrictions. The read-only database audit corroborated catalog writes, redemption and revocation. Codex direct live Google sign-in was **NOT RUN**.

**Phase 03 CLOSED/PASS.** All 11 mandatory audit areas passed. No product changes or manual retest were required for closure. At Phase 03 closure, Phase 04 was **NOT RUN** pending explicit approval.

## Phase 04 — Photo Upload Pipeline

2026-12-27 WIB. Baseline `dd3ebcf` on `main` and `origin/main`. The [closure progress record](PROGRESS.md#phase-04-closure-audit) lists commands, results and artifacts.

| Criterion | Status | Evidence |
|---|---|---|
| ZIP and multiple photos | PASS | API integration and isolated Celery verified JPEG/PNG ingestion. A complete two-image ZIP produced two ready photos and thumbnails. |
| Event and album integration | PASS | Upload and preview flowed through scoped albums. Composite foreign keys bind each batch and photo to its tenant, event and album. |
| File validation and upload security | PASS | Signature/MIME mismatch, request limits, unsupported entries and corrupt image cases rejected safely. |
| ZIP Slip, ZIP Bomb and path traversal | PASS | Size, entry count, path and high expansion ratio checks passed on disposable fixtures. Worker reads ZIP entries without filesystem extraction. |
| Private MinIO storage | PASS | Metadata matched originals and thumbnails for all five ready photos on the main stack. All ten anonymous HEAD attempts returned 403. |
| PostgreSQL metadata persistence | PASS | Disposable migration upgrade/downgrade and PostgreSQL restart passed. Main revision `0004_photo_ingestion` contains batch and photo metadata with no mismatched album scope. |
| Redis and Celery | PASS | The actual worker ran the Phase 01 diagnostic and processed the isolated ZIP and Playwright upload. |
| Thumbnail generation | PASS | JPEG and PNG inputs yielded bounded JPEG thumbnails. Earlier same-image probes verified EXIF orientation and metadata removal. |
| Processing status and error handling | PASS | Isolated tests verified persisted counts, completion and partial results. A main ZIP batch recorded two ready photos and two `invalid_image` rejections. |
| Retry and duplicate handling | PASS | A simulated temporary storage failure exercised idempotent retry. A repeated ZIP in a different album of the same event preserved the original placement and counted both photos as duplicates. |
| Server-side RBAC and tenant isolation | PASS | Two-tenant tests denied foreign writes and reads. Guest photo and upload API requests returned 401 on the main stack. |
| Client access authorization | PASS | Integration and Playwright verified ready-photo visibility, active event grants, and denial after visibility or invitation revocation. |
| Responsive UI and accessibility | PASS | Playwright and axe covered 320, 768 and 1440 px for Admin upload and Client preview. Existing keyboard and portal checks passed. |
| Phase 01–03 regressions | PASS | 24 backend tests, seven Phase 01 tests, disposable persistence and 11 Playwright tests passed. Lint, typecheck, formatting and the production build passed. |
| Latest local Docker runtime | PASS | API, web, PostgreSQL, Redis, Celery worker and MinIO healthy. Main runtime used the exact browser-tested images and API and worker source hashes matched the workspace. |
| Credentials and private datasets | PASS | Zero applicable matches in 228 Git-visible files, 275 reachable Git blobs, seven HTTP responses and 293 API/web log lines. Git ignore probes covered local secrets, private images, datasets and backups. |

**Owner-reported manual evidence.** The owner confirmed that all Phase 04 manual Photo Upload & Processing checks succeeded. The main database and read-only MinIO probes corroborated persisted uploads and private object metadata. Codex direct live Google sign-in was **NOT RUN**.

**Phase 04 CLOSED/PASS.** All 16 mandatory audit areas passed. The application was unchanged during closure. Phase 05 remains **NOT RUN** pending explicit approval.

## Phase 05 — Artifact and runtime gate

2026-12-27 WIB. Clean Phase 04 checkpoint `a294016`. [Commands and resource measurements](PROGRESS.md#phase-05-model-and-runtime-gate)

| Check | Status | Evidence |
|---|---|---|
| Phase 04 checkpoint and main local stack | PASS | Phase 04 CLOSED/PASS at `a294016`. Six primary services healthy and revision `0004_photo_ingestion` active. |
| Official code and weight review | PASS | Code, weight terms and published provenance recorded separately. [Candidate review](docs/MODEL_LICENSES.md#phase-05-candidate-review) |
| Approved detector and embedder | BLOCKED | Public InsightFace weights are noncommercial research only. Alternatives have rights or provenance gaps. No owner artifact approval is recorded. |
| CPU runtime and CUDA device access | PASS | Synthetic tensor graph completed within the disposable 512 MiB container. CUDA driver initialization and a 16 MiB device allocation passed. |
| Actual model inference and indexing performance | NOT RUN | No approved weights and no CUDA inference libraries in the tested worker image. |
| Phase 05 migration, worker job persistence, retry, privacy and isolation | NOT RUN | Indexing implementation awaits artifact clearance. |
| Phase 01–04 regression | PASS | Fresh 24-test backend suite and seven Phase 01 tests. Eleven prior same-image Playwright passes remain applicable. |

**Phase 05 status BLOCKED.** No indexing build was activated. Phase 06 remains **NOT RUN**.

## Phase 05 — PostgreSQL security remediation

| Check | Status | Evidence |
|---|---|---|
| Exposed PostgreSQL administrator password | PASS | Previous TCP password rejected on main and persistent test databases after recreation. New separate passwords accepted. Main app password and privileges were unchanged. |
| Volumes, data and health | PASS | Both named volumes unchanged. Data counts and schema matched before and after rotation. Six services healthy. HTTP readiness and web status returned 200. |
| Test credential isolation and output redaction | PASS | Isolated auth database booted with separate credentials. Setup, collection, traceback and captured stdout checks redacted synthetic values. Two targeted Phase 01 database/connectivity tests and one targeted Phase 02 database test passed. |
| Git and service logs | PASS | No queried credential or SCRAM verifier matches in 230 Git-visible files, 316 reachable blobs or 2,011 sampled service log lines. The earlier traceback output is recorded as the exposure. |
| Phase 05 actual indexing | BLOCKED | Exact artifact rights and approval are pending. No model or face data was loaded. |

[Commands and evidence](PROGRESS.md#phase-05-postgresql-security-and-commercial-model-follow-up) [Local rotation runbook](SECURITY.md#postgresql-credential-rotation)

## Phase 05 — Final acceptance audit

Historical pre-05A snapshot. The Phase 05A matrix below records subsequent infrastructure verification.

2026-12-27 WIB. Phase 04 checkpoint `a294016` remains the latest approved application build. This matrix supersedes the Phase 05 preflight status for closure and reuses the prior baseline evidence. [Current audit commands and observations](PROGRESS.md#phase-05-final-acceptance-audit)

| Acceptance criterion | Status | Evidence |
|---|---|---|
| Exact model licenses and artifact approval | BLOCKED | Commercial provenance and rights for the exact candidate detector and embedder are unresolved. The manifest lists zero approved artifacts. [Commercial artifact decision](docs/MODEL_LICENSES.md#commercial-artifact-decision) |
| Local model integrity and checksum | BLOCKED | The manifest contains publisher SHA-256 metadata. No approved binaries are available for local byte verification. |
| Single-face and multi-face detection and quality gating | NOT RUN | No detector implementation or inference evidence was found for this checkpoint. |
| Embedding, versioning and indexing persistence | NOT RUN | No embedding/indexing pipeline or schema is available. |
| PostgreSQL and pgvector foundation | PASS | Read-only query verified revision `0004_photo_ingestion`, pgvector 0.8.3, and a synthetic `vector(128)` cast. |
| Background indexing worker, retry and idempotency | NOT RUN | Existing Celery Photo Upload and diagnostic tasks provide baseline evidence. No indexing task or tests are available. |
| Damaged and duplicate photos in indexing | NOT RUN | Existing Photo Upload validation and deduplication were already verified. Indexing-specific handling has no evidence. |
| Organization and event isolation in indexing | NOT RUN | Phase 02–04 scope checks remain valid for existing features. No indexing path is available for cross-scope tests. |
| Biometric processing consent | NOT RUN | No biometric consent workflow or evidence of consent-gated vector writes is present. |
| Biometric data deletion and consent revocation | NOT RUN | No indexing data lifecycle is available to validate. |
| CPU, RAM and VRAM baseline | PASS | Reused the prior one-thread synthetic ONNX CPU run and the CUDA device buffer probe with the same worker image. |
| CPU, RAM and VRAM for actual face indexing | NOT RUN | No model workload ran, and no real-model resource measurements are available. |
| Latest approved Docker runtime and baseline data | PASS | Six healthy services on the same Phase 04 images. Web status and API readiness returned 200. Five ready photo rows were visible. |
| Phase 05 indexing runtime | BLOCKED | No Phase 05 build is available. OpenAPI and active worker checks show no indexing interface or ONNX Runtime installation. |
| Authentication, RBAC, Event, Album and Photo Upload regression | PASS | Reused 24 backend tests, seven Phase 01 tests, and 11 Playwright tests for the unchanged application. |
| Manual Phase 05 acceptance | NOT RUN | No manual execution evidence was available for the indexing build under audit. |

**Phase 05 acceptance BLOCKED.** Exact artifact clearance and explicit approval remain prerequisites. Phase 06 stays **NOT RUN**.

## Phase 05A — Model-agnostic infrastructure

2026-12-27 WIB, Windows PowerShell and Docker Desktop. Used disposable `postgres-auth-test`, the existing test MinIO namespace and a separate port 3102 Docker browser profile. Images `pijar-phase05a-api:local` and `pijar-phase05a-web:local` served the final check.

| Criterion | Status | Evidence |
|---|---|---|
| Provider contracts, artifact validation and fail-closed runtime | PASS | Generated artifact bytes exercised approval, exact size, checksum and path enforcement. Missing runtime provider returned 503 after resource authorization. No approved artifacts are present. |
| pgvector, migration and model versioning | PASS | Disposable downgrade to `0004_photo_ingestion` and upgrade to `0005_indexing_infrastructure`. Verified two versions and dimensions on the same authorized photo, and no vector read privilege for the app role. |
| Queue, worker, retry, idempotency and failure outcomes | PASS | Same version requests reused jobs. A transient provider failure retried successfully. Generated inputs covered zero and ambiguous detections, two reviewed crops, corrupted files and invalid vectors. The isolated Celery worker registered the task and completed eight disabled-model ticks in the final log sample. |
| RBAC, tenant and event isolation, consent, deletion and audit | PASS | Guest, other-tenant and unauthorized role checks, exact origin, separate participant review, consent expiry, mid-job withdrawal, invitation revocation, sanitized audit and derived-data deletion verified. |
| Admin status UI, client exclusion and regression | PASS | Lint, typecheck, formatting and production build passed. Playwright checked keyboard expansion, model availability, no queue operation when disabled, role boundaries, responsive layout and accessibility. |
| Main and isolated Docker | PASS | Main web returned 200 and API readiness returned `ok`. Main API, web, worker, PostgreSQL, Redis and MinIO were healthy at the Phase 04 checkpoint. Isolated API, web and worker passed startup checks. |
| PostgreSQL incident remediation | PASS | Reused the verified old-credential rejection and preserved-data evidence. No repeat rotation. [Prior rotation evidence](#phase-05--postgresql-security-remediation) |
| Scope, Git and credential check | PASS | The scan found no sampled secret matches or disallowed private paths in the Git-visible tree. Both Compose configurations validated. Roadmap keeps phases 00 through 17. |
| Real indexing, approved weights, manual acceptance and benchmark | BLOCKED | No licensed and explicitly approved artifacts have been registered. These checks belong to 05B/05C/05D. |

| Actual command | Result |
|---|---|
| `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py` | PASS, 35 in 11.88 s. |
| `docker compose --profile test run --rm --no-deps -T phase01-tests python -m pytest -q --tb=line -p no:cacheprovider integration/test_phase01.py` | PASS, 4 in 6.36 s. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format` in `apps/web` | PASS. |
| `docker build --target runtime -t pijar-phase05a-api:local -f services/api/Dockerfile .` and `docker build -t pijar-phase05a-web:local apps/web` | PASS. The web image ran the Next.js production build. |
| `docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-web auth-browser-api auth-browser-worker` with the Phase 05A image overrides, then `npm.cmd test -- --output "$env:TEMP/pijar-phase05a-playwright-final"` with both browser URLs on port 3102 | PASS, 11 in 36.7 s. Role tests use isolated sessions. |
| `python scripts/validate_foundation.py` | PASS on a temporary `git archive` of the Phase 00 checkpoint `fdd7427`, 18 phase gates. The preparatory run on the active tree failed because the starter-only validator sees Phase 01+ source and installed local dependencies. |
| `git -c core.autocrlf=false diff --check` | PASS. |

**Phase 05A PASS. Phase 05 remains OPEN.** Actual artifact integration is blocked. Manual acceptance and real-model benchmarks have not run.

## Phase 05B — Artifact gate

2026-12-27 WIB. Checked the working tree and local runtime after Phase 05A. Reused prior automated evidence and model review. Reviewed only the open requirements for commercial and dataset rights, owner approval and local artifact integrity.

| Check | Status | Evidence |
|---|---|---|
| Phase 05A infrastructure | PASS | Reused 35 backend tests, 4 Phase 01 integration tests, 11 Playwright tests and isolated Docker evidence. No repeated suites in this session. |
| Phase 05A manual owner verification | NOT RUN | The isolated walkthrough is documented. No owner result was available to verify. |
| Exact checkpoint provenance and commercial rights | BLOCKED | Open Images subset and terms for Metrika, export-to-checkpoint mapping and training rights for SFace FP32, and additional derivation and quantization evidence for optional INT8. [Licensing decision](docs/MODEL_LICENSES.md#commercial-artifact-decision) |
| Exact artifact selection and explicit approval | BLOCKED | `models/manifest.json` has `approval_status: pending` and zero approved releases. Published digests remain candidate metadata. Local byte verification depends on approval and download. |
| Real-model automated testing, manual inference and CPU/RAM/VRAM benchmark | NOT RUN | No 05B implementation or model run. |
| Main Docker runtime and database | PASS | `docker compose config --quiet` and `docker compose ps` passed. Six services healthy. `Invoke-WebRequest` to `http://localhost:3100` returned 200 and `Invoke-RestMethod` to `http://localhost:8100/health/ready` returned `ok`. A read-only Alembic version query via `docker compose exec -T postgres` returned `0004_photo_ingestion`. Main runtime activation of 05B is blocked. |

**Phase 05B BLOCKED. Phase 05 remains OPEN.** Resume after the outstanding rights and artifact-specific approvals are recorded.

## Phase 05B — Alternative model resolution

2026-12-27 WIB. Inspected three combinations through publisher model cards, license statements, release manifests and metadata-only API responses. Intel OMZ is the closest CPU match. The candidate pipeline still lacks documented training provenance and downstream rights for each exact file. The other combinations also lack sufficient rights evidence. [Source matrix](docs/MODEL_LICENSES.md#phase-05b-alternative-model-resolution)

| Check | Status |
|---|---|
| Alternative comparison and documented CPU compatibility | PASS for documentation review. Target hardware inference remains untested. |
| Commercial-rights and training-provenance gate | BLOCKED for all three combinations. |
| Artifact approval and local checksum | BLOCKED. The manifest is pending with zero approved releases. Public digests were read as metadata. |
| Main Docker health | PASS. `docker compose ps` showed six healthy services. |
| Real inference, model benchmarks and integration | NOT RUN. No model binaries or training data were downloaded. |

## Dependency-based roadmap adjustment

2026-12-27 WIB. Reviewed canonical phases 07–17 against the existing architecture, Phase 04 ingestion implementation and recorded acceptance evidence. The recommendation is Phase 07 after explicit approval. Its public/authorized Drive access, import job behavior and isolated security checks remain to be tested.

| Item | Status | Evidence |
|---|---|---|
| Phase 05A infrastructure | PASS | Reused 35 backend, 4 Phase 01 integration and 11 Playwright passes plus isolated scheduled worker evidence. |
| Phase 05A owner walkthrough | NOT RUN | No owner result is available to verify. |
| Phase 05B artifact approval | BLOCKED | Reused the existing verdict. No new rights evidence or artifact approval. |
| Phase 06 and 07 implementation | NOT RUN | Planning only. No tests were rerun and no runtime changes were made. |
| Canonical roadmap preservation | PASS | Verified all 18 phase headings and the unchanged canonical section. Verified the working-tree diff and unchanged non-documentation file fingerprints. |

[Roadmap adjustment](docs/ROADMAP.md#urutan-implementasi-berdasarkan-dependensi)

## Phase 07 — Google Drive integration

2026-12-27 WIB, Windows and Docker Desktop. Main build serves port 3100. Browser fixtures serve an isolated build on port 3102. Google HTTP and Picker responses used fixtures during automation. No Google Cloud Drive credentials or permitted live files are configured for this run.

| Acceptance criterion | Status | Evidence |
|---|---|---|
| Drive OAuth separation, state, PKCE, encrypted authorization and revoked/expired grants | PASS with fixtures | Verified state bound to the authenticated session and album, replay rejection, scoped encrypted refresh, invalid-grant handling, disconnect and no subsequent media reads. |
| Public link parsing, pagination, file selection and unauthorized source handling | PASS with fixtures | Tested supported URLs, file and folder metadata, two pages, subset selection, omitted unsupported content and revoked media access. Verified idempotent selections and rejection of redirects and untrusted link targets. |
| Durable Celery import, per-file status, bounded backoff, retry and duplicate handling | PASS | Fixture-backed worker integration with PostgreSQL and MinIO verified partial success, retry, quota backoff and event-scoped duplicate behavior. Actual Celery registration and 13 successful scheduled ticks were observed on the main build. |
| Signature validation, private storage, thumbnails, RBAC and tenant isolation | PASS | Verified invalid media rejection, participant/default-private behavior, cross-tenant denial and worker recheck after organization membership suspension. Existing storage remained private. |
| Organizer UI, keyboard, progress and responsive accessibility | PASS with fixtures | Playwright checked the protected portal, keyboard selection, photo review, permission confirmation, status and progress. No horizontal overflow or axe violations at 320, 768 and 1440 px for the Drive form under test. |
| Docker build, additive migration, readiness and persistence | PASS | Applied `0006_drive_import` locally after disposable migration verification. All six main services healthy. Web HTTP 200, API ready, protected route redirects guest sign-in, eight Drive API paths published. Existing four users, one membership, one event, one album, five photos and both named data volumes were preserved. |
| Live Google public link, OAuth/Picker, and provider revocation | BLOCKED | Main runtime lacks the Drive OAuth and API key setup. Complete [Google setup](docs/GOOGLE_INTEGRATION.md#phase-07-google-cloud-setup) and the [live walkthrough](docs/TESTING.md#live-google-drive-walkthrough). |
| Manual owner acceptance | NOT RUN | Awaiting the owner walkthrough. |

| Actual command or check | Result |
|---|---|
| `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py` | PASS, 51 in 16.39 s. |
| `docker compose --profile test run --rm --no-deps -T phase01-tests python -m pytest -q --tb=line -p no:cacheprovider integration/test_phase01.py` | PASS, 4 in 6.12 s after local activation. |
| `python scripts/validate_foundation.py` on temporary archive of `fdd7427` | PASS, 38 documents, 53 placeholders and 18 canonical phases. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, Docker production build | PASS. |
| `npm.cmd test -- --workers 1 --output "$env:TEMP/pijar-phase07-full-final"` with isolated browser URLs on port 3102 | PASS, 12 in 2.4 min. The Drive test reuses isolated PIJAR sessions and stubs the Drive UI responses. |
| `docker compose exec -T worker celery -A worker.celery_app inspect --timeout=3 --destination=pijar-worker@localhost registered` | PASS, includes `pijar.drive.drain`, existing photo task and fail-closed indexing task. |
| `docker compose config --quiet` and `git -c core.autocrlf=false diff --check` | PASS. Scan found no match for eight configured secret values in 258 Git-visible files. |
| Read-only authenticated and anonymous MinIO HEAD checks | PASS. Five existing photo metadata records, ten private originals/thumbnails confirmed, and ten HTTP 403 responses for the same objects without credentials. |

**Phase 07 PARTIAL.** Automated and local runtime results are separate from the live Google acceptance gate. Phase 05 stays OPEN, Phase 05B stays BLOCKED and Phase 06 and 08 stay NOT RUN.

## Phase 07 — Admin album Drive entry point

2026-12-27 WIB. The previously active web build served the Drive workspace and the event detail. Source review found only JPEG/PNG and ZIP in the album's source selector. The fix mounts the existing Drive UI for the current album ID. The connection endpoint reports availability based on the credentials required by each action.

| Verification | Result |
|---|---|
| `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests/test_drive.py integration/test_phase02.py integration/test_phase04.py integration/test_phase07.py` | PASS, 34 in 12.70 s. |
| `npm.cmd test -- tests/catalog.spec.ts tests/drive.spec.ts --workers 1 --output "$env:TEMP/pijar-phase07-ui-fix-browser"` on port 3102 | PASS, 2 in 28.9 s. Checked all three methods, ZIP input, real JPEG upload, disabled Drive controls with actual unconfigured backend, same-album preview and progress using a browser HTTP fixture, and participant access rules. |
| Lint, typecheck, formatting, and web/API Docker builds | PASS. |
| Local recreation of `api` and `web` | PASS. Web HTTP 200, API readiness OK, protected album route HTTP 307 for a guest, and test/live image hashes identical. Schema `0006_drive_import`, counts and PostgreSQL/MinIO mounts verified after the switch. |
| Runtime screenshot | Captured on port 3102 with the identical web/API images used on port 3100. Uses a synthetic album, real authorization and the backend's unconfigured state. Local file `D:/pijar-artifacts/phase07-ui-fix/admin-album-google-drive.png`. |
| Live Google Drive import | BLOCKED. Main API key, OAuth client and Picker are still unconfigured. |

## Phase 07 — Drive configuration and credential remediation

2026-12-27 WIB, Windows Docker Desktop, Compose 5.8.1. Previous exposure was reported by the owner. Fresh local credential probes used stdin and redacted result summaries. Google tests below use fixture identities or check the start of the OAuth request only.

| Check | Status and evidence |
|---|---|
| PostgreSQL rotation | PASS. Five fresh non-loopback password-authenticated cluster/role probes accepted the replacements and rejected the previous passwords. Main and persistent test volume names matched before and after recreation. |
| Redis and Celery | PASS. Redis accepted the replacement and rejected the previous password. Captured and restored seven keys while API and worker were stopped. Worker reported healthy after recreation. |
| MinIO and S3 | PASS. Rotated the root password, provisioned a newly named restricted application identity and disabled the old identity. The two prior pairs returned HTTP 403. The 57 bucket object keys, sizes and ETags matched before and after rotation. |
| Database and storage persistence | PASS. Alembic job exited 0 at `0006_drive_import`, pgvector `0.8.3`. Main counts matched for four users, one membership, one event, one album, five photos and 32 sessions. There were zero Drive imports, Drive grants and indexing jobs during the rotation. Named volumes were retained. |
| Secret handling | PASS. Git ignored `.env` and tracked only the template. Credential fields in the template were blank. Exact-value scans before and after found zero matches among 258 Git-visible files, 316 reachable blobs and sampled main logs. The scan covers configured secret values in this incident. |
| Drive environment | PASS. All seven names present. Local Fernet key was generated and validated as 32 decoded bytes, the explicit callback matched the application origin and existing Google login configuration matched before and after. The initializer was verified on fresh and existing temporary files, including idempotence. |
| Google sign-in secret | BLOCKED. Replacement and prior-secret disablement require the owner in Google Auth Platform. Follow with fresh sign-in for Superadmin, Admin and Client. [Rotation procedure](SECURITY.md#google-sign-in-secret-rotation) |
| Actual Drive OAuth, Picker and imports | BLOCKED. Google-issued credentials and owner walkthrough remain pending. [Cloud setup](docs/GOOGLE_INTEGRATION.md#phase-07-google-cloud-setup) |

| Command | Result |
|---|---|
| `docker compose --profile test config --quiet` | PASS. Drive runtime settings injected only into API and worker, with Picker settings on API. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `docker compose build web` | PASS. Next.js production build completed. |
| `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=no -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py` | PASS, 51 in 16.61 s after isolating the live Drive environment from test runners. The initial run failed one HTTPS authentication fixture because it inherited the HTTP Drive callback from `.env`. The Google provider calls use fixtures. |
| `docker compose --profile test run --rm --no-deps -T phase01-tests python -m pytest -q --tb=no -p no:cacheprovider integration/test_phase01.py` | PASS, 4 in 5.35 s. |
| `npm.cmd test -- auth.spec.ts drive.spec.ts catalog.spec.ts --workers 1 --output "$env:TEMP/pijar-phase07-env-fix-playwright"` on port 3102 | PASS, 5 in 1.2 min. Covered fixture sessions for Superadmin, Admin, Client and guest, logout, catalog authorization, paste with unconfigured Drive, hover without loading, failure recovery and pending preview, and a partial import via a Drive HTTP fixture. The Drive preview passed responsive checks and axe on 320, 768 and 1440 px. |
| `npm.cmd test -- drive.spec.ts --workers 1 --output "$env:TEMP/pijar-phase07-drive-timeout"` on port 3102 | PASS, 1 in 36.9 s. A deliberately stalled browser fixture reached the 28-second request deadline, showed the timeout message, then succeeded on retry. |
| `docker compose ps`, `docker inspect` and local HTTP smoke | PASS. All six main services healthy. Web image `097db69b3120` matches `pijar-web:latest`. Login, web status and API readiness returned 200. Google login start returned 303. Guest Admin Drive returned 307. |
| `git -c core.autocrlf=false diff --check` | PASS. |

**Phase 07 PARTIAL.** Live Drive setup and verification are pending. Live Google sign-in for the three roles following secret rotation is **NOT RUN**.

## Phase 07 — Drive preview UX

2026-12-27 WIB. The update keeps the existing photo import job, Drive permission and consent workflow. No migration is needed.

| Check | Status and evidence |
|---|---|
| Backend Drive preview and regressions | PASS. `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=no -p no:cacheprovider tests/test_drive.py integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase07.py` passed 38 tests in 13.55 s on a fresh disposable PostgreSQL instance. The new case checks resized JPEG, private headers, public and OAuth fixture access, denial for other users and tenants, expiry, disconnect, fallback for invalid content, and no photo persistence before import. An earlier run left one synthetic import queued. The case now drains it and was rerun with a fresh test database. |
| Browser preview and regressions | PASS. `npm.cmd test -- auth.spec.ts catalog.spec.ts drive.spec.ts --workers 1 --output "$env:TEMP/pijar-phase07-drive-preview"` on port 3102 passed 5 tests in 2.0 min. The Drive HTTP fixture exercised the loading skeleton, missing thumbnail, keyboard dialog and focus return, bulk selection and clearing, selected size, 28-second timeout and retry, and sending only the attested selection. Responsive layout and axe passed at 320, 768 and 1440 px. |
| Build and static checks | PASS. `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `docker compose --profile test build api web phase02-tests` and `git -c core.autocrlf=false diff --check`. |
| Main runtime | PASS. `docker compose up -d --no-deps --no-build --force-recreate --wait --wait-timeout 90 api web`. The deployed images match the build tags, web `fb5a346010e5` and API `eaac53266f03`. Health probes returned 200. The unauthenticated Next.js thumbnail endpoint returned 401. With an existing real Client session, Chrome showed that access to a real Admin draft image was denied. |
| Live Google Drive positive preview | NOT RUN. Both Google access modes are configured in the main runtime. The live browser check used an existing Client session. Positive public and private photo retrieval were exercised with isolated Google fixtures. |

Phase 07 remains **PARTIAL** pending the full live walkthrough.

## Master functional audit — Phases 00–07

2026-12-27 WIB. The matrix records **61** scenarios with **51 PASS**, **0 FAIL**, **2 BLOCKED** and **8 NOT RUN**. Automated evidence includes the original Phase 00 checkpoint audit, 52 backend tests, four Phase 01 integration tests, PostgreSQL persistence over a disposable database restart, and 12 Playwright cases on the final image. The changed Drive disconnect scenario and a separate guest browser check against `localhost:3100` passed. Static checks, build, Docker configuration and Git whitespace passed.

The PIJAR API and web use the audited image builds. All six primary services reported healthy. PostgreSQL reports `0006_drive_import` and pgvector `0.8.3`. Anonymous HEAD requests were denied for all 16 audited originals and thumbnails. Database and object-storage volumes remained mounted. Both Google Drive access modes are configured. Live account sign-in, Picker, Drive authorization/revocation and import walkthrough remain separate from fixture and existing database evidence. [Matrix, commands and manual checklist](docs/FUNCTIONAL_AUDIT.md)

## Phase 07 — Final acceptance and closure

2026-12-27 WIB. The owner replied **PASS** to the combined manual checklist for public file and folder imports, private Drive OAuth and Picker, and attempting access again after revoking permission or disconnecting. This is the user's aggregate result for `http://localhost:3100`. The test time and the specific revocation method were left unspecified. Direct provider interaction by Codex was **NOT RUN**.

| Mandatory criterion | Status | Evidence |
|---|---|---|
| Supported public file and folder imports | PASS | Owner-reported live PASS. The main database has two successful public-link batches and two ready files from them. Folder listing, pagination, validation and thumbnails are covered by the unchanged integration and browser fixtures. |
| Restricted access, separate OAuth fallback and revoked access | PASS | Owner-reported live PASS for private OAuth/Picker and access after revocation or disconnect. The main database has two successful Drive connections and two successful authorized batches, with one ready file and one duplicate. Fixture evidence verifies `drive.file`, state/PKCE, expired grants, resource keys, disconnect and rejection of further access. Current application audit rows contain no `drive.disconnected` event. |
| URL protection and operation bounds | PASS | Reused parser and outbound-request tests and the Drive integration suite for invalid links, redirect denial, allowlisted destinations, file validation, provider rate limits and bounded retries. |
| Tenant isolation, job state, retry and private album integration | PASS | Reused server-side RBAC, tenant/album scope, progress, partial failure, deduplication, retry, private-by-default and participant visibility tests. Read-only runtime evidence confirms four successful Drive batches and three ready Drive photos. |
| Scope and regressions | PASS | Local web `5b5339727036` and API/worker `f6ec884aaf98` match the audited builds. All six services were healthy. The source diff shows no application changes since `57b5299`. Reused 52 backend tests, four Phase 01 integration tests, 12 Playwright tests, and the existing secret scan and private storage evidence. |

Fresh verification used `git diff HEAD -- apps/web/src services infrastructure compose.yaml compose.auth-test.yaml`, `docker compose ps`, `docker inspect`, and read-only aggregates from PostgreSQL `0006_drive_import`. No rebuild or regression rerun was needed.

**Phase 07 CLOSED/PASS.** All five canonical criteria passed with the evidence above. Verification that the old Google **sign-in** secret was disabled in Cloud Console remains tracked separately. Phase 05A is **PASS**, Phase 05B **BLOCKED**, Phase 05 **OPEN**, Phase 06 **NOT RUN**, and Phase 08 **NOT RUN**. [Functional audit](docs/FUNCTIONAL_AUDIT.md#phase-07-final-acceptance)

## Phase 08A — Audit UI/UX dan rencana implementasi

2026-12-27 WIB. Phase 08A **PASS** for planning deliverables. Phase 08 product acceptance remains **NOT RUN**.

| Check | Status | Evidence |
| --- | --- | --- |
| Phase 07, Git and local runtime | PASS | Verified the Phase 07 closure evidence, `git status --short --branch`, `git show -s`, `git diff --name-only HEAD -- apps/web/src services infrastructure compose.yaml compose.auth-test.yaml`, `docker compose ps` and `docker inspect`. HEAD `57b5299`, empty application source diff, six healthy services, and matching web/API images `5b5339727036` / `f6ec884aaf98`. Closure is documented in the worktree. |
| Inventory, visual review and design proposal | PASS | `rg --files apps/web/src/app` and source review mapped 14 pages and six API proxies. Reviewed selected existing synthetic Playwright screenshots and calculated contrast ratios for the proposed palette using WCAG relative luminance. Evidence and future gates are listed in the audit and plan. |
| Documentation consistency | PASS | Verified that both documents match the route tree and resolve 21 local links and 50 implementation file/directory references. `git -c core.autocrlf=false diff --check` and an explicit whitespace check for the two new documents passed. |
| Fresh product tests | NOT RUN | No new lint, typecheck, format, build, Playwright, live Google, physical-device or screen-reader runs for this documentation phase. Existing automated and live-user evidence stays attributed to Phase 07. |

**Continuation check — PASS.** On 2026-12-27 WIB, `git status --short --branch` showed a clean local branch at `64d6c84`, ahead of its remote-tracking ref by one commit, before the documentation update. `git diff --name-only 57b5299..HEAD -- apps/web/src services infrastructure compose.yaml compose.auth-test.yaml` was empty. `docker compose ps` and `docker inspect` confirmed all six services healthy and the same accepted web, API and worker images. The existing planning evidence remains applicable.

[UI/UX audit](docs/PHASE08_UI_UX_AUDIT.md) · [Implementation plan](docs/PHASE08_IMPLEMENTATION_PLAN.md)

## Phase 08B — Design system and UI foundation

2026-12-27 WIB. **PASS** for the design foundation. Baseline `0dbba7a` was clean with Phase 08A **PASS** and Phase 07 **CLOSED/PASS**. The environment was Windows with Docker Engine 29.10.2, Docker Compose 5.8.1, Node 24.14.1, npm 11.11.0 and Python 3.13.7. Product acceptance for canonical Phase 08 is **NOT RUN**.

| Criterion | Status | Actual verification |
| --- | --- | --- |
| Design tokens, local fonts and contrast | PASS | The production CSS passes 14 contrast pair checks. Bundled Manrope and Fraunces notices specify SIL Open Font License 1.1. The local font imports build successfully. |
| Layout foundation and responsive reflow | PASS | Playwright verifies landing, login and access denied, plus role-portal/profile layouts with isolated sessions at 320, 360, 390, 768, 1024, 1440 and 1920 px. The preview checks the six requested widths. No unexpected overflow or axe violations on these browser cases. |
| Keyboard and interaction | PASS | Playwright checks skip-to-content, account navigation, native controls and focus, dialog Escape and focus restoration, and the enabled/disabled and pending states for sign-in and Drive. Reduced motion was enabled in the browser tests. |
| Isolated preview and production gate | PASS | Development `/design-system` renders synthetic fixtures. Both production Compose instances return HTTP 404. |
| Static checks and production build | PASS | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `npm.cmd run build`, `docker compose --parallel 1 build web`, `docker compose config --quiet`, `git -c core.autocrlf=false diff --check`. |
| Phase 00 baseline | PASS | Exported `fdd7427` using `git archive --format=zip -o <temp-zip> fdd7427`; extracted to temporary storage and ran `python scripts/validate_foundation.py`. Verified 38 required files, 53 placeholders and 18 phase gates. |
| Phase 01 integration | PASS | `docker compose --profile test run --rm --no-deps -T phase01-tests python -m pytest -q --tb=line -p no:cacheprovider integration/test_phase01.py` → **4 passed in 5.98s**. |
| Backend unit and Phase 02–07 integration | PASS | `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py` → **52 passed in 18.80s** on disposable PostgreSQL. Includes Phase 05A fail-closed and Drive HTTP fixtures. |
| Isolated production browser regression | PASS | With `PIJAR_WEB_TEST_URL=http://localhost:3102`, `PIJAR_AUTH_BROWSER_URL=http://localhost:3102`, `PIJAR_TEST_GOOGLE_UNCONFIGURED=1`, `npm.cmd test -- --workers 1 --output "$env:TEMP/pijar-phase08b-browser"` produced **14 passed, 2 failed**. The contrast test accepted only six-digit hex and the Drive test expected the former pending cursor. Updated those assertions for minified CSS and the shared `progress` cursor. Same-build `npm.cmd test -- design-system.spec.ts drive.spec.ts --workers 1 --output "$env:TEMP/pijar-phase08b-targeted"` produced **3 passed (41.0s)**, including both previously failing cases. All 16 unique cases passed across the two runs. |
| Development preview browser | PASS | `npm.cmd run dev -- --port 3113`; with `PIJAR_WEB_TEST_URL=http://127.0.0.1:3113` and `PIJAR_DESIGN_PREVIEW=1`, `npm.cmd test -- design-system.spec.ts --workers 1 --output "$env:TEMP/pijar-phase08b-preview"` → **2 passed**. |
| Local main runtime | PASS | `docker compose up -d --no-build --no-deps --wait --wait-timeout 90 web` recreated only web. All six services healthy. Web image `981ea6e8b653`, API and worker `f6ec884aaf98`. Read-only HTTP checks returned 200 for `/`, `/login`, `/api/status` and 404 for `/design-system`. With `PIJAR_WEB_TEST_URL=http://localhost:3100`, `npm.cmd test -- auth.spec.ts --grep 'guest access redirects\|login and access denied' --workers 1 --output "$env:TEMP/pijar-phase08b-main"` → **2 passed (14.3s)**. The pending Google UI was tested with form submission intercepted. |
| Live Google account switch and Drive/Picker, physical device and screen reader | NOT RUN | 08B uses the previous live-user acceptance record as a baseline. Fresh browser fixtures and keyboard/axe tests have separate evidence. Use the manual checklist for provider and device checks. |

Screenshots at 390 and 1440 px are in `D:\pijar-artifacts\phase08b` for the landing, login, preview and three portal layouts. Portal screenshots use isolated fixture accounts. No screenshots are stored in the repository.

Code paths changed under `apps/web/`:

- Routes and shared layout: `src/app/layout.tsx`, `src/app/(public)/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/profile/loading.tsx`, `src/app/design-system/page.tsx`, `src/app/design-system/preview.tsx`.
- Tokens and primitives: `src/styles/globals.css`, `src/components/button.tsx`, `src/components/input.tsx`, `src/components/feedback.tsx`, `src/components/dialog.tsx`.
- Existing surfaces using shared components: `src/features/auth/account-menu.tsx`, `src/features/auth/google-button.tsx`, `src/features/auth/workspace-topbar.tsx`, `src/features/auth/workspace-view.tsx`, `src/features/catalog/catalog-controls.tsx`, `src/features/catalog/catalog-pages.tsx`, `src/features/drive/drive-album.tsx`, `src/features/drive/drive-preview-image.tsx`, `src/features/photos/photo-upload.tsx`, `src/features/status/connection-status.tsx`.
- Tests: `tests/auth.spec.ts`, `tests/foundation.spec.ts`, `tests/drive.spec.ts`, `tests/design-system.spec.ts`.

Documentation changed in `README.md`, `PROMPT.md`, `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `VALIDATION.md`, `docs/DESIGN_SYSTEM.md`, `docs/PHASE08_IMPLEMENTATION_PLAN.md`, `docs/ROADMAP.md`, `docs/TESTING.md` and `docs/UI_UX_GUIDELINES.md`. The final consistency check verified 13 Phase 08B links and the widths of all 12 screenshots.

Phase 00–04 and 07 remain **CLOSED/PASS**. Phase 05A **PASS**, 05B **BLOCKED**, 05 **OPEN**, 06 **NOT RUN**, and 08A **PASS**. Phase 08C **NOT RUN** and awaits explicit approval. [Design tokens and preview](docs/DESIGN_SYSTEM.md#phase-08b--ui-foundation) · [Manual checklist](docs/TESTING.md#manual-checklist-for-08b)

## Phase 08C — Public and authentication redesign

2026-12-28 WIB. Phase 08C **PASS**. Phase 08B **PASS** confirmed against clean checkpoint `46a755a`. The six main Docker services were healthy before changes. The owner approved the public/auth scope and workspace redesign moved to a later approval gate. [ADR 0014](docs/adr/0014-phase-08c-public-and-auth-order.md)

| Criterion | Status | Actual evidence |
| --- | --- | --- |
| Public and account presentation | PASS | Reviewed the editorial landing, both role instructions, privacy and footer, sign-in, session recovery, profile, denied page, invitation entry, status and 404. Uses the 08B ivory, charcoal and bronze palette with local Manrope/Fraunces. The login panel comes before the portrait crop on small screens. |
| Source and privacy of the photograph | PASS | `Get-FileHash -Algorithm SHA256 apps/web/public/pijar-event.webp` matched `79b2aa86bbe1a936e528dc99a7ecd329234f1bbdb2816c243a1e7642adb4bb67`. The 216,806-byte original is the documented synthetic public illustration. [Source and usage terms](apps/web/README.md) |
| Static checks and build | PASS | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `npm.cmd run build` and `docker compose --parallel 1 build web` passed. Final lint, typecheck and format also passed after the copy/focus adjustment. |
| Backend unit and integration | PASS | `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests/test_foundation.py integration/test_phase02.py integration/test_phase03.py` → **21 passed in 8.92s**. This covered the targeted health, OAuth/session/RBAC, event/album and invitation expiry/revocation cases using fixtures and disposable PostgreSQL. |
| Browser regression | PASS | With `PIJAR_WEB_TEST_URL=http://localhost:3102`, `PIJAR_AUTH_BROWSER_URL=http://localhost:3102` and `PIJAR_TEST_GOOGLE_UNCONFIGURED=1`, `npm.cmd test -- --workers 1 --output "$env:TEMP/pijar-phase08c-browser"` → **19 passed in 5.4m**. This covered Phase 08B contrast/preview gating, the seven requested widths, axe checks, keyboard navigation, auth/role/session, catalog/photo/visibility, Drive fixture, malformed and revoked invitations, and simulated service outage/retry. |
| Final public retest | PASS | Rebuilt web after adjusting login copy and adding keyboard focus for the landing anchors. On the final isolated build, `npm.cmd test -- auth.spec.ts foundation.spec.ts public-states.spec.ts --grep 'landing layout\|login and access denied\|editorial photo' --workers 1 --output "$env:TEMP/pijar-phase08c-final-public"` → **9 passed in 1.6m**, including keyboard activation of Cara kerja. |
| Docker health and main runtime | PASS | `docker compose config --quiet`; `docker compose up -d --no-build --no-deps --wait --wait-timeout 90 web`. All six services healthy. Final web `a1b801f52184`, API/worker `f6ec884aaf98`. Read-only HTTP probes on port 3100 returned 200 for `/`, `/login`, `/invite`, `/access-denied`, `/status` and `/api/status`. The unknown path and the development preview returned 404. With `PIJAR_WEB_TEST_URL=http://localhost:3100`, `npm.cmd test -- auth.spec.ts --grep 'guest access redirects\|login and access denied' --workers 1 --output "$env:TEMP/pijar-phase08c-main"` passed **2 cases in 1.1m** before the landing image-only optimization. Configured sign-in pending was verified with intercepted form submission. The final web image passed HTTP health, public, login and preview probes again. |
| Performance safeguards and final image retest | PASS | Fixed the responsive `sizes` expression after observing a larger-than-needed mobile candidate. `npm.cmd test -- foundation.spec.ts public-states.spec.ts --grep 'landing layout\|editorial photo' --workers 1 --output "$env:TEMP/pijar-phase08c-photo"` → **8 passed in 40.8s** against the final isolated image. At 390 px and DPR 1, the delayed image kept its reserved box and selected the 384 px candidate. Local fonts are retained. No package or lockfile changes. |
| Reused backend/foundation evidence | PASS | Phase 00 structural validator, Phase 01 integration and Phase 04–07 backend checks retain the Phase 08B evidence. The service source and Compose configuration were unchanged. The 08C browser run refreshed the relevant end-to-end coverage. [Baseline](#phase-08b--design-system-and-ui-foundation) |
| Live Google OAuth/Drive, physical-device and screen-reader walkthrough | NOT RUN | Provider interactions in the acceptance runs used recorded historical evidence, HTTP fixtures or intercepted browser submissions. No fresh live Google account sign-in or Picker was performed for 08C. No dedicated physical-device or actual screen-reader session was performed. [Manual checklist](docs/TESTING.md#manual-checklist-for-08c) |
| Forced root-render error and isolated profile-loading screen | NOT RUN | Reviewed and built both components. The browser suite exercised OAuth errors, service outage recovery and delayed photo loading without forcing a root render failure or holding the profile request. |

Presentation code changed under `apps/web/`:

- Public, account and state routes: `src/app/(public)/page.tsx`, `src/app/(public)/status/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/access-denied/page.tsx`, `src/app/(auth)/profile/page.tsx`, `src/app/(auth)/profile/loading.tsx`, `src/app/invite/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/layout.tsx`.
- Shared state and supporting views: `src/components/public-state.tsx`, `src/features/auth/portal-page.tsx`, `src/features/auth/workspace-view.tsx`, `src/features/catalog/invitation-entry.tsx`, `src/features/status/connection-status.tsx`, `src/styles/globals.css`.
- Tests: `tests/foundation.spec.ts`, `tests/catalog.spec.ts`, and `tests/public-states.spec.ts`.

Documentation changed in `README.md`, `PROMPT.md`, `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `VALIDATION.md`, `docs/DESIGN_SYSTEM.md`, `docs/PHASE08_IMPLEMENTATION_PLAN.md`, `docs/ROADMAP.md`, `docs/TESTING.md`, `docs/UI_UX_GUIDELINES.md`, `docs/adr/README.md` and `docs/adr/0014-phase-08c-public-and-auth-order.md`.

Before and after screenshots are stored at `D:\pijar-artifacts\phase08c\before` and `D:\pijar-artifacts\phase08c\after`. Each directory contains 390 px and 1440 px views of the landing, login, expired-session message, denied page, invitation entry, service status, 404 and a profile seeded with an isolated synthetic account. The landing screenshots were refreshed after the final mobile asset optimization.

The single local Chrome samples at DPR 1 are in `before-image-metrics.json` and `after-image-metrics.json` beside the screenshot directories. The 390 px hero used 22,416 image bytes before and after 08C. An intermediate rendition used 48,654 bytes at that width before the `sizes` correction. At 1440 px the decoded hero payload grew from 62,096 to 179,828 bytes for the wider panorama. The local measured load-shift sum for the landing was 0.083 → 0.0003 at 390 px and 0.0011 → 0.0003 at 1440 px. These samples describe the local browser observations and do not substitute for field performance data.

Phase 00–04 and Phase 07 remain **CLOSED/PASS**. Phase 05A **PASS**, 05B **BLOCKED**, 05 **OPEN**, 06 **NOT RUN**, and 08A/08B **PASS**. Phase 08D and canonical Phase 08 acceptance are **NOT RUN**. Suggested checkpoint after review is `feat(web): redesign PIJAR public and authentication pages`.

## Phase 08D — Admin and Superadmin workspaces

2026-12-28 WIB. Phase 08D **PASS**. Verified Phase 08C **PASS** and clean Git checkpoint `512fa9b`. Compose 5.8.1 and Engine 29.10.2 reported a healthy six-service baseline. PostgreSQL readiness, authenticated Redis PING, MinIO's readiness check and FastAPI `/health/ready` passed. [Workspace decision](docs/adr/0015-phase-08d-admin-workspace-boundary.md)

| Criterion | Status | Actual evidence |
| --- | --- | --- |
| Existing workspace and authorized actions | PASS | One shared shell across five workspace pages, with current route/section, breadcrumb, role and account menu. The Admin event list reads existing managed data and pagination. Dashboard detail loads only for an explicitly selected event and album. Photo, upload and import details use existing scoped APIs. Superadmin uses actual readiness and platform grants. [Page and function inventory](docs/UI_UX_GUIDELINES.md#admin-and-superadmin-in-phase-08d) |
| Phase 00 structural regression | PASS | `git archive --format=zip -o <temporary zip> fdd7427`, followed by `python scripts/validate_foundation.py` in the extracted tree. 38 required files, 53 placeholders and 18 phase gates. |
| Phase 01 integration | PASS | `docker compose --profile test run --rm --no-deps -T phase01-tests python -m pytest -q --tb=line -p no:cacheprovider integration/test_phase01.py` → **4 passed in 5.96s**. |
| Backend unit and integration | PASS | `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py` → **52 passed in 18.94s**. Exercised test PostgreSQL, API guards, tenant and event isolation, upload persistence, private MinIO, ZIP processing, invitations, the model gate and Drive fixtures. |
| Static verification and production build | PASS | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format`, `npm.cmd run build`, `docker compose --parallel 1 build web`, `docker compose config --quiet`, `git -c core.autocrlf=false diff --check`. No dependency, authorization, API, schema or Compose changes. |
| Browser regression, reflow, accessibility and Phase 08B/08C | PASS | The isolated full run, `npm.cmd test -- --workers 1 --output "$env:TEMP/pijar-phase08d-browser"`, gave **17 passed and 2 failed**. The Admin assertion expected the previous capitalization. The public state test sampled width immediately after a cross-breakpoint resize; four standalone measurements at 320 px showed no persistent overflow. Updated the membership assertion, started each public route at its narrow width and used a bounded reflow assertion. With the same web image and isolated credentials, `npm.cmd test -- auth.spec.ts catalog.spec.ts public-states.spec.ts --grep 'isolated cookie sessions\|organizer processes private photos\|public invitation, status' --workers 1 --output "$env:TEMP/pijar-phase08d-targeted"` gave **3 passed in 1.1m**. All 19 unique browser scenarios passed across these runs. The tests covered 320, 360, 390, 768, 1024, 1440 and 1920 px, keyboard, axe, Phase 08B contrast, Phase 08C public states, confirmation focus/cancel, API-backed Admin snapshot, event filters, photo and invitation isolation, and Drive fixtures. |
| Local production image and health | PASS | `docker compose up -d --no-build --no-deps --wait --wait-timeout 90 web` refreshed only web. Image `bcf5d7c7e5f2`, API and worker `f6ec884aaf98`, six healthy services. `/`, `/login` and `/api/status` returned 200. `/admin`, `/admin/events`, `/admin/import/drive` and `/superadmin` returned 307 for guests. `npm.cmd test -- auth.spec.ts --grep 'guest access redirects\|login and access denied' --workers 1 --output "$env:TEMP/pijar-phase08d-main"` passed two local smoke cases with Google form submission intercepted. |
| Secret scan and documentation integrity | PASS | `git ls-files` and `git check-ignore` confirmed `.env` is ignored and untracked. Compared 13 configured local values and three key-format patterns against 274 Git-visible files. Zero matches. Verified 21 phase documentation links and the dimensions of all 24 screenshots. |
| Live Google OAuth, live Drive authorization/Picker and physical-device or screen-reader sessions | NOT RUN | OAuth error/redirect and session regression, private source handling and Picker interactions were verified with existing isolated credentials or browser/API fixtures. Live Phase 07 evidence is historical and separately attributed. [Manual checklist](docs/TESTING.md#manual-checklist-for-08d) |

Findings addressed in the workspace: destructive actions were inline without a modal focus boundary; Drive configuration copy contained deployment variables; event work started with settings before tasks; the album thumbnail lacked an enlarged authorized preview. The redesigned workspace provides native confirmations, user-facing source availability, task-first detail navigation and an authenticated thumbnail dialog. No backend bug required a scope expansion. The platform directory, individual photo deletion and cancellation of jobs already submitted require API or browser contracts outside 08D.

### Artifacts and resource snapshot

- `D:\pijar-artifacts\phase08d\before` has 10 screenshots at 390 and 1440 px. The unchanged baseline Admin, Superadmin, event and photo views are from the Phase 08C browser evidence. The Drive baseline was captured on the checkpoint web image using a fresh isolated account.
- `D:\pijar-artifacts\phase08d\after` has 14 screenshots at 390 and 1440 px from the validated Phase 08D image, including a populated Admin overview and a Drive review with synthetic files. No production sessions or photos were used.
- After the isolated stack was stopped, `docker stats --no-stream` reported web 98.66/768 MiB, API 134.9/512 MiB, PostgreSQL 67.45/512 MiB, Redis 10.24/192 MiB, MinIO 151.4/512 MiB and worker 302.3/512 MiB. This is an idle snapshot, with no change to resource limits or worker concurrency. The primary database and storage remained mounted.

### Files changed

All code paths below are relative to `apps/web/`.

- Shell and dashboard: `src/app/admin/import/drive/page.tsx`, `src/features/auth/admin-overview.tsx`, `src/features/auth/admin-workspace.tsx`, `src/features/auth/superadmin-dashboard.tsx`, `src/features/auth/workspace-shell.tsx`, `src/features/auth/workspace-section-nav.tsx`. Replaced `src/features/auth/workspace-topbar.tsx` with the shared shell.
- Catalog and access: `src/features/catalog/catalog-pages.tsx`, `src/features/catalog/event-directory.tsx`, `src/features/catalog/event-details.tsx`, `src/features/catalog/event-fields.tsx`, `src/features/catalog/event-status.tsx`, `src/features/catalog/catalog-controls.tsx`, `src/features/catalog/album-directory.tsx`, `src/features/catalog/invitation-panel.tsx`.
- Media and import: `src/components/button.tsx`, `src/components/scoped-photo-preview.tsx` (from `src/features/drive/drive-preview-image.tsx`), `src/features/photos/photo-upload.tsx`, `src/features/photos/photo-album.tsx`, `src/features/drive/drive-album.tsx`, `src/features/drive/drive-workspace.tsx`.
- Regression: `tests/auth.spec.ts`, `tests/catalog.spec.ts`, `tests/drive.spec.ts`, `tests/public-states.spec.ts`.
- Documentation: root `README.md`, `PROMPT.md`, `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `VALIDATION.md`; `docs/DESIGN_SYSTEM.md`, `docs/GOOGLE_INTEGRATION.md`, `docs/PHASE08_IMPLEMENTATION_PLAN.md`, `docs/ROADMAP.md`, `docs/TESTING.md`, `docs/UI_UX_GUIDELINES.md`, `docs/adr/README.md`, `docs/adr/0015-phase-08d-admin-workspace-boundary.md`.

Recommended checkpoint is `feat(web): redesign PIJAR Admin and Superadmin workspaces`. Phases 00–04 and 07 remain **CLOSED/PASS**; Phase 05A **PASS**, 05B **BLOCKED**, 05 **OPEN**, 06 **NOT RUN**, and 08A–08D **PASS**. Phase 08E and canonical Phase 08 acceptance are **NOT RUN**.


## Phase 08E — Client gallery and original downloads

2026-12-28 WIB. **Implementation and automated acceptance PASS.** Windows PowerShell, Docker Engine 29.10.2, Compose 5.8.1, Chrome and a single Playwright worker. Baseline `abf5d69` was clean and 08D was accepted. The owner approved the presentation, migration and download contract in [ADR 0016](docs/adr/0016-phase-08e-client-gallery-and-download-gate.md). The auth-browser profile used port 3102 with synthetic users and private synthetic photos. Main runtime verification used port 3100 and read-only database counts. No real photos or account credentials were used in the test evidence.

| Criterion | Status | Evidence |
| --- | --- | --- |
| Database and rollback | PASS | Disposable PostgreSQL downgrade to `0006_drive_import` and reupgrade preserved a preexisting photo ID, checksum and object reference. Existing and new photos start with download permission off. |
| Participant and tenant isolation | PASS | Actual database-backed sessions for two different Clients in two organizations, each with its own published event and invitation grant. Each listing contains only its own event. Cross-event and cross-album reads fail. Client access to Admin and Superadmin APIs fails, anonymous delivery fails, and a private thumbnail is excluded. |
| Per-photo and bulk original permissions | PASS | Scoped API allows Admin grant/revoke, rejects mixed-album IDs, foreign tenant, Client writes and invalid origin, and requires acknowledgment and participant visibility. Audit metadata records the revocation. |
| Original fidelity and authenticated delivery | PASS | Authorized original returned the exact source bytes. Verified attachment headers, no-store, denied anonymous and foreign-owner requests, and authenticated HEAD. |
| ZIP selection, whole album and resource limits | PASS | Configured two-photo cap split the test album into two parts. ZIP contents matched originals byte-for-byte. Unit cases checked entry and ZIP header limits. Real API and MinIO used with synthetic fixture photos. |
| ZIP retry, expiry and revocation | PASS | An unavailable object produced a failed job. Restoring it and retrying completed the archive. Revocation blocked prepared ZIP and original requests, including after a photo was re-granted. Invite revocation before preparation failed the queued job. Expiry denied delivery and worker cleanup removed the object and job. |
| Browser portal, viewer and download | PASS | All 19 isolated cases passed across the full first run and the corrected catalog retest. The catalog used real PIJAR API, storage and Celery. Verified invitation redirect, individual and bulk Admin grants, EXIF/GPS notice, keyboard and touch navigation, two originals, selected ZIP, all-album ZIP, clear selection and revocation after packaging. |
| Responsive layout and accessibility | PASS | Reflow and automated Axe WCAG A/AA checks at 320, 360, 390, 768, 1024, 1440 and 1920 px. Verified keyboard focus, Escape, arrow keys, an emulated touch swipe, contrast tokens and the suite's reduced-motion setting. |
| Lint, typecheck, formatting and production build | PASS | Host ESLint, Next route type generation plus TypeScript, and Prettier. Docker production Next build passed and produced the running image. |
| Phase 00 and Phase 01 | PASS | Phase 00 validator executed on `fdd7427` extracted with `git archive` (38 files, 53 placeholders, 18 phases). Regression command passed 26 Phase 01/backend cases. |
| Auth, RBAC, catalog, upload, 05A and Drive | PASS | Full backend regression passed 55 tests. Google implementations use simulated provider responses in regression, and isolated browser sessions use fixtures. Phase 05B remains BLOCKED, Phase 05 OPEN and Phase 06 NOT RUN. |
| Main runtime | PASS | `docker compose run --rm --no-deps -T migrate` advanced `0006_drive_import` to `0007_participant_downloads`. Recreated web (`a5af0cdec964d`), API and worker (`a257ce34b83a`). All six services stayed healthy after stopping the isolated test stack. Four accounts, one membership, one event, one album and nine photos were unchanged. All existing originals had download permission off. Web status and API readiness returned 200. Anonymous download returned 401. Google configuration reported enabled for `http://localhost:3100`. Both main-browser smoke tests passed. |
| Git diff and credential scan | PASS | `git diff --check` exited 0. The scan compared 13 configured values and credential patterns against 286 Git-visible files and 750 sampled log lines, with zero matches. The environment file is ignored, and no new or changed private artifact types or template secrets were found. |
| Live Google and physical-device manual testing | NOT RUN | The live Google login/Drive flows and browser save behavior on a physical device require the manual walkthrough. Existing acceptance evidence for previous phases remains in place. |
| Canonical Phase 08, AI search and 08F | NOT RUN | Canonical result flows depend on Phase 06. 08F requires separate approval. |

### Commands

- `npm.cmd run format`, `npm.cmd run lint`, `npm.cmd run typecheck` in `apps/web`. `docker compose build web` runs the production `npm run build` in the image. `docker compose config --quiet` validates startup configuration.
- `docker compose --profile test run --rm --no-deps -T phase01-tests`.
- `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py integration/test_phase08e.py`.
- `docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --wait --force-recreate --no-deps auth-browser-api auth-browser-worker auth-browser-web`. With `PIJAR_WEB_TEST_URL` and `PIJAR_AUTH_BROWSER_URL` set to `http://localhost:3102`, and `PIJAR_TEST_GOOGLE_UNCONFIGURED=1`, run `npm.cmd test -- --workers 1`. Affected suite rerun with `npm.cmd test -- tests/catalog.spec.ts --workers 1`.
- With `PIJAR_WEB_TEST_URL=http://localhost:3100`, ran `npm.cmd test -- tests/auth.spec.ts tests/foundation.spec.ts --grep 'guest access redirects|actual backend readiness' --workers 1`. Both main-browser smoke cases passed.
- `docker compose up -d --no-deps --wait api worker web`, `docker compose ps`, read-only `psql` on aggregate database counts and HTTP status probes. `git -c core.safecrlf=false diff --check` and an in-memory credential comparison over Git-visible files and recent API, web and worker logs.

### Changes

- Client presentation in `apps/web/src/features/client/` (`client-shell.tsx`, `client-event-list.tsx`, `client-event-detail.tsx`, `client-gallery.tsx`, `client-photo-viewer.tsx`, `client-downloads.tsx`). Existing participant/auth entry, catalog page assembly, invitation entry, and cursor controls were updated. The public invitation entry is `apps/web/src/app/invite/page.tsx`.
- Admin permission controls and typed photo/download response handling are in `apps/web/src/features/photos/photo-album.tsx` and `photo-http.ts`. The protected proxy is `apps/web/src/app/api/photos/[...segments]/route.ts`.
- API and worker are in `services/api/app/api/downloads.py`, `services/api/app/services/photo_downloads.py` and `services/ai-worker/worker/celery_app.py`. Updated the existing photo endpoint, ORM and schemas, catalog scope helper, settings, storage and HTTP registration. Migration is `services/api/alembic/versions/0007_participant_downloads.py`. Limits are reflected in `compose.yaml` and `.env.example`.
- Browser evidence extends `apps/web/tests/auth.spec.ts` and `catalog.spec.ts`. Added `tests/integration/test_phase08e.py` and `services/api/tests/test_photo_downloads.py`.
- Documentation: `README.md`, `PROMPT.md`, `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `SECURITY.md`, `VALIDATION.md`, `docs/ROADMAP.md`, `docs/API_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/DESIGN_SYSTEM.md`, `docs/UI_UX_GUIDELINES.md`, `docs/FUNCTIONAL_AUDIT.md`, `docs/PHASE08_IMPLEMENTATION_PLAN.md`, `docs/PRIVACY.md`, `docs/THREAT_MODEL.md`, `docs/TESTING.md` and the ADR index and ADR 0016.
- The first API run found missing PostgreSQL application-role grants for new permission columns and jobs. The migration now grants scoped writes consistent with existing migration patterns. Re-ran the affected suite and all backend regressions.
- The first two browser attempts revealed test timing and locator errors. The corrected test waits for both shared photos before bulk actions and scopes save links to the intended ZIP section. The final catalog retest passed on the same production build.

### Screenshots and remaining verification

- `D:\pijar-artifacts\phase08e\before` contains eight 390 px and 1440 px baseline captures of Client home, event, photo preview and invitation from Phase 08C/08D.
- `D:\pijar-artifacts\phase08e\after` contains 14 captures at those desktop/mobile widths from the fixture browser. They show Client home, event, populated event list, gallery, photo viewer, invitation and downloads.
- Browser controls report native transfer status. Device-specific save behavior and live Google flows await a walkthrough. Current request history is shown while the Client album view remains open. The server enforces the job's lifetime and authorization independently.

Suggested checkpoint is `feat(client): redesign PIJAR gallery and add authorized downloads`. Phase 08F remains gated on approval. Keep the canonical acceptance criteria and Phase 06 dependency on result navigation.

[Manual checklist](docs/TESTING.md#manual-checklist-for-08e) · [Client pages and behavior](docs/UI_UX_GUIDELINES.md#client-in-phase-08e)

## Phase 08E hotfix — Reset ZIP on cancel all

2026-12-28 WIB. **Hotfix implementation and automated acceptance PASS.** The owner reported the ZIP reset behavior during manual testing and explicitly approved the addendum to ADR 0016. Source and OpenAPI review confirmed that the old handler cleared selection only and the API had no cancellation operation. The new endpoint reuses the `0007_participant_downloads` schema.

| Area | Status | Evidence |
| --- | --- | --- |
| API and worker | PASS | Full backend unit and integration regression passed 56 tests. The hotfix cases used real PostgreSQL and MinIO with synthetic data. They cancelled queued, running and ready ZIPs, tested repeat cancellation, held a worker during an archive write, checked denial and cleanup, and created a new ZIP. |
| Scope and audit | PASS | Original bytes, existing permissions, other owners' ZIPs and ZIPs for other albums remained accessible by their grants. Anonymous, foreign-album and wrong-origin operations were rejected. Cancelled job audit records remained after cleanup. |
| Playwright hotfix and regressions | PASS | One targeted catalog scenario and 18 regression scenarios passed in the isolated Docker stack. Verified zero selection, disabled ZIP preparation, older hidden ZIPs, a simulated network interruption, pending preparation and server confirmation, rejection of old links and a new ZIP without reload. Original download links remained available. |
| Foundation and Phase 01 regression | PASS | Phase 00 validator passed on archived `fdd7427`. The Phase 01 test service passed 26 cases. |
| Formatting, lint, typecheck and production build | PASS | Prettier, ESLint and Next/TypeScript checks passed. The production web image built successfully. |
| Main rollout, Docker and Git checks | PASS | Activated the tested web image `f7779075fe76` and API/worker image `ba29186430d9`. All six services were healthy and two smoke tests passed on port 3100. Web status and API readiness returned 200. The new OpenAPI route was present and an anonymous POST through Next.js returned 401. The installed revision remained `0007_participant_downloads`. Before and after deployment the counts were four users, one membership, one event, one album, nine photos and nine allowed originals. Compose configuration and `git diff --check` passed. |
| Post-hotfix live walkthrough | NOT RUN | The authenticated cancel flow ran in the isolated browser with synthetic photos and fixtures. The prior user report identified the issue before the hotfix. |

The browser separates the network-failure simulation from real cancellation calls to the API. Successful cancellation is announced only after the 204 response. The backend race test held the worker at the archive write, cancelled the album, released the worker and confirmed that the resulting private object was removed. The separate expiry sweep retained the audit events.

### Commands

- `docker compose --profile test build api phase02-tests` and `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py integration/test_phase08e.py`.
- `docker compose --profile test run --rm --no-deps -T phase01-tests`. For Phase 00, extracted `git archive fdd7427` and ran `python scripts/validate_foundation.py`.
- From `apps/web`, ran `npm.cmd run format`, `npm.cmd run lint`, and `npm.cmd run typecheck`. The production Next.js build ran through `docker compose build web`.
- With `PIJAR_WEB_TEST_URL` and `PIJAR_AUTH_BROWSER_URL` set to `http://localhost:3102` and `PIJAR_TEST_GOOGLE_UNCONFIGURED=1`, ran `npm.cmd test -- tests/catalog.spec.ts --workers 1` and `npm.cmd test -- --grep-invert 'organizer processes private photos' --workers 1`.
- Activated the runtime with `docker compose up -d --no-deps --wait --wait-timeout 120 api worker web` after checking for running jobs. With `PIJAR_WEB_TEST_URL=http://localhost:3100`, ran `npm.cmd test -- tests/auth.spec.ts tests/foundation.spec.ts --grep 'guest access redirects|actual backend readiness' --workers 1`. Verified read-only aggregate counts, the installed revision, Compose health and the API/proxy endpoints.

[Manual checklist](docs/TESTING.md#manual-checklist-for-08e)


## Phase 08E final download lifecycle hotfix

2026-12-28 WIB. **PASS for automated hotfix acceptance.** The existing gallery kept checkboxes selected after admission and combined clearing the selection with cancelling all ZIPs. ZIP cards lived only in the mounted view and the API offered album-wide cancellation only. The owner explicitly approved the individual cancellation endpoint, the account-scoped ZIP list, and optional creation idempotency. The new behavior uses the existing PostgreSQL schema.

| Requested scenarios | Status | Evidence |
| --- | --- | --- |
| 1–9 · selection and independent archives | PASS | Real PostgreSQL and MinIO integration queued independently selected ZIPs of 9, 3 and 1 JPEG/PNG originals before draining and compared every archived file to its original. The browser verified single and multiple selection, select all, clearing and re-enabled checkboxes after admission. |
| 10–13 · individual ZIP cancellation | PASS | API integration cancelled individual queued, running and ready ZIPs and verified that another account's ZIP and the owner's single original were still available. |
| 14–19 · album cancellation, reset, old links, new ZIP, originals and revocation | PASS | Final browser checks covered selection-only clearing, dismissing and confirming bulk cancellation, zero selection, legacy ZIP links, preparing a new ZIP, original delivery and rejection after Admin revocation. |
| 20 · foreign job access | PASS | Another owner sharing the same album could neither cancel nor inspect the participant's job. A foreign administrator could not list the album's ZIPs. |
| 21–23 · refresh, login and restart recovery | PASS | The account retrieved the same ZIP under a new authenticated fixture session after logout. The isolated browser restarted API and Celery, verified that the archive stayed available and recovered allowed ZIPs after refresh. Live Google sign-in was not executed. |
| 24 · cancellation versus worker completion | PASS | The API integration held an individual archive write, cancelled that ZIP and released the worker. The cancelled object was removed and the job could not be delivered. Album-wide race coverage also passed. |
| 25–26 · API failure, retry and double submit | PASS | The browser interrupted a real 202 response before delivery to the UI and confirmed that retry recovered the same job ID. Checkboxes remained selected after the interruption and a simulated double click sent one request. The API also rejected a conflicting selection and replay after cancellation and cleanup. |
| 27–30 · responsive, Drive, uploads and prior regressions | PASS | All 19 isolated Playwright cases passed on final application images, including seven viewports, Axe, keyboard use, gallery controls, and the Drive fixture. Final backend tests covered actual JPEG, PNG and ZIP ingestion, auth, RBAC, catalog, 05A and Drive. Phase 00 validation and 26 Phase 01 tests passed. |
| Main Docker runtime and scope | PASS | Six services healthy. Two Playwright smoke tests passed on `localhost:3100`. Web status and API readiness returned 200. The new routes and idempotency header appeared in OpenAPI. Anonymous requests to the list and individual cancel routes returned 401 through Next.js. The main revision remained `0007_participant_downloads`. Read-only counts before and after matched for users, memberships, events, albums, photos and allowed originals (4, 1, 1, 1, 9 and 9). |
| Live Google and physical-device walkthrough | NOT RUN | Fixture accounts, the isolated producer/worker, responsive browser viewports and real local services provided automated evidence. |

The final backend regression passed 58 tests with the isolated browser worker stopped. The initial TypeScript run rejected the browser test's generic element type. The test now verifies that it resolved an HTML button before simulating a double click. Typecheck, lint, formatting and the production build passed on the new API and web sources. The local security scan checked 286 Git-visible files against 13 configured values and credential patterns, with zero matches. `.env` remains ignored.

The final Playwright screenshots use synthetic photos and are at `D:\pijar-artifacts\phase08e\lifecycle\final\client-zip-lifecycle-1440.png` and `client-zip-lifecycle-390.png`.

### Commands and files

- `docker compose --profile test build api phase02-tests` and `docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py integration/test_phase08e.py`. `docker compose --profile test run --rm --no-deps -T phase01-tests` covers Phase 01. The Phase 00 validator ran with `python scripts/validate_foundation.py` on an extraction of `git archive fdd7427`.
- From `apps/web`, ran `npm.cmd run lint`, `npm.cmd run typecheck` and `npm.cmd run format`. `docker compose build web` executed the production Next.js build. With the isolated web and auth browser URLs set to `http://localhost:3102` and the Google unconfigured fixture flag enabled, ran `npm.cmd test -- tests/catalog.spec.ts --workers 1` and `npm.cmd test -- --grep-invert 'organizer processes private photos' --workers 1`.
- Activated local images with `docker compose up -d --no-deps --wait --wait-timeout 120 api worker web`. The web image is `e26c7214515e` and the API/worker image is `73f7240702b2`. Compose structure and Git diff checks passed. With `PIJAR_WEB_TEST_URL=http://localhost:3100`, ran `npm.cmd test -- tests/auth.spec.ts tests/foundation.spec.ts --grep 'guest access redirects|actual backend readiness' --workers 1`.
- Backend changes are in `services/api/app/api/downloads.py` and `services/api/app/schemas/photos.py`. The frontend uses `apps/web/src/features/client/client-gallery.tsx`, `client-downloads.tsx`, `client-event-detail.tsx`, the catalog page, the photo HTTP client and the protected Next.js photo proxy. Regression coverage is in `tests/integration/test_phase08e.py` and `apps/web/tests/catalog.spec.ts`.

[Approved ADR 0016 addendum](docs/adr/0016-phase-08e-client-gallery-and-download-gate.md#addendum--independent-zip-lifecycle)
