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
