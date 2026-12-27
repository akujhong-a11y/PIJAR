# Testing and Evidence Strategy

## Layers
Phase 00: structural validation only, manual doc review and environment audit. Phase 01+: unit tests with Pytest and agreed web runner, integration against disposable DB/Redis/storage, migration and contract tests; Playwright web E2E; Flutter analyze/test and emulator/device later. Use synthetic files or consented data in isolated storage. Never put personal dataset in CI. Security tests for two tenants and unauthorized grants, invalid sessions, expired invites, revoked permissions, ZIP traversal/bomb, SSRF and upload limits. Performance tests on documented data/hardware and actual service paths.

## Phase 01 commands

Run the [local stack](DEPLOYMENT.md) first. From the repository root in PowerShell:

```powershell
docker compose --profile test config --quiet
docker compose --profile test build phase01-tests
docker compose --profile test run --rm phase01-tests
python scripts/test_db_persistence.py

Push-Location apps/web
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run format
npm.cmd test
Pop-Location
```

The test profile uses real PostgreSQL, Redis, Celery and MinIO. The reversible migration test uses the dedicated database `pijar_phase01_test` on `postgres-test`. The persistence test inserts a synthetic row, restarts only `postgres-test`, verifies the value and removes the fixture. Storage tests use uniquely named text objects and check anonymous denial. Set `PIJAR_BROWSER_CHANNEL=msedge` to use Edge and `PIJAR_WEB_TEST_URL` for a custom web port. Browser tests cover 320, 390 and 1440 px, keyboard focus, landing components, navigation, actual API connectivity and axe checks.

For backend unit tests on Windows without activating a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --require-hashes -r services/api/requirements-test.lock
Push-Location services/api
..\..\.venv\Scripts\python.exe -m pytest -q tests
Pop-Location
```

The runtime lock is generated from `services/api/requirements.in`; the test lock is constrained by the runtime lock. Review both when changing direct dependencies. Use `npm ci` for the web lock. Stop a host `next dev` process before `npm ci` on Windows because native modules can be held open.

The original `scripts/validate_foundation.py` checks the Phase 00 artifact shape and intentionally flags runtime files. The Phase 00 evidence in [VALIDATION.md](../VALIDATION.md) remains historical. Phase 01 uses the commands above.

## Phase 02 commands

Keep the regular local stack available. Use the `test` profile for the migration cycle and signed Google protocol fixtures. The auth test database is a disposable PostgreSQL service with its own tmpfs and an application login. The Phase 02 suite checks login, cookie rotation, invalid state/nonce/signature/issuer/audience/expiry, email collisions, logout, revoked sessions, CSRF, redirect allowlisting, permission and tenant denial, foreign keys and account persistence. The isolated Playwright test checks that profile labels distinguish the global role, portal access and active organization grants, including exclusion of a disabled membership and accessibility at 320 px. The main API has no fixture login endpoints.

```powershell
docker compose --profile test config --quiet
docker compose --profile test build phase01-tests phase02-tests
docker compose --profile test run --rm phase02-tests
docker compose up -d --build --wait --wait-timeout 180
docker compose --profile test run --rm phase01-tests
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --wait auth-browser-web

Push-Location apps/web
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1' # Use only when the development OAuth client is unconfigured.
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
Pop-Location

docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser stop auth-browser-web auth-browser-api
docker compose --profile test stop postgres-auth-test
```

Run the Phase 02 backend suite before the isolated browser services to initialize the schema and the synthetic owner. Browser tests send random fixture values through a private subprocess pipe. Only their digests enter the test database. The browser test stack uses the real API and web images at a separate loopback port. Keep these fixtures out of the normal database. With Google credentials configured, manually verify consent, account creation, returning sign-in and logout as described in [Google setup](GOOGLE_INTEGRATION.md). Report the live result independently from fixture results.

For the local live acceptance gate, match the authorized account and organization grants against read-only PostgreSQL results. For the owner, record the portal before and after logout and Google re-login. For the designated client, record the client portal and both privileged-portal denials. Correlate with `login.success`, `logout`, and `access.denied` in the audit table. Record outcomes and timestamps without copying session cookies, authorization codes or callback URLs containing query strings.

For an acceptance audit on an existing local stack, use `docker compose start` to resume its current containers when needed. Build test images and run the suites against the disposable databases. Use `PIJAR_WEB_TEST_URL` and `PIJAR_AUTH_BROWSER_URL` set to `http://localhost:3102` to test the current web image with the isolated API. Use `PIJAR_TEST_GOOGLE_UNCONFIGURED=1` for the disabled-button case on that stack. Synthetic configuration for the enabled-button case belongs only on the isolated API. For Phase 00 regression, run the structural validator on an archive of checkpoint `fdd7427`. The starter-only checks flag runtime files on a later working tree by design.

The [Phase 02 closure audit](../VALIDATION.md#phase-02i--closure-audit) records the five responsive widths, screenshot comparisons, live role evidence and automated regression results. The [progress record](../PROGRESS.md#phase-02i-closure-audit) contains the commands used.

## Phase 03 commands

Use the existing disposable auth database for the Phase 02 and 03 API suite. Its migration test downgrades Phase 03 to `0002_identity_and_rbac`, verifies a synthetic account and membership still exist, and reapplies Phase 03. Stop the isolated API before a rerun that rewinds its schema.

```powershell
docker compose --profile test build api web phase01-tests phase02-tests
docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py
docker compose --profile test run --rm --no-deps -T phase01-tests
python scripts/test_db_persistence.py
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-web

Push-Location apps/web
$env:PIJAR_WEB_TEST_URL = 'http://localhost:3102'
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format
npm.cmd test -- --output <temp-dir>
Pop-Location
```

### Manual acceptance on the local stack

The audited local stack at `http://localhost:3100` is already on Phase 03. Start with the manual checklist below. For another local stack, apply the forward migration only when authorized and with PostgreSQL healthy. The commands below retain the running database and volumes. [Runtime evidence](../PROGRESS.md#phase-03-local-runtime-verification)

```powershell
docker compose build api web
docker compose run --rm --no-deps migrate alembic upgrade 0003_event_and_album
docker compose up -d --no-build --no-deps --wait api web
```

1. Sign in as ADMIN and open `http://localhost:3100/admin/events`. Create a draft in an organization you manage. Check required fields, slug validation and duplicate slug feedback within the same organization.
2. Open the event. Create and rename albums, publish the event and issue a limited invitation. Verify that the copy action and QR point to the same `/invite` entry. On another device, use an authorized development origin the device can reach.
3. Open the invitation in a separate browser session as CLIENT. Complete Google sign-in in the same tab, redeem the invitation, and open the event and its albums from `http://localhost:3100/client/events`.
4. With an account outside that event grant, open the same event URL and verify that access is denied. Use Admin accounts from two test organizations to verify that an event or album ID does not permit cross-tenant management.
5. Revoke the invitation, then refresh the participant event page and try the link again. Check expiration and usage limits with disposable invitations. Verify that archiving a published event hides it from participants.
6. Delete a synthetic album and event using the confirmation controls. Recheck mobile and keyboard navigation, empty states and error feedback. Record the account roles and outcomes with approximate local times. Keep invitation tokens and session cookies out of the report.

The owner reported completing the Phase 03 manual walkthrough on 2026-12-27 WIB. The closure audit records the scope of that report, the isolated browser evidence and the read-only observations from the main stack. Use the checklist above when rerunning manual acceptance. [Closure matrix](../VALIDATION.md#phase-03--event-and-album-management)

## Phase 04 commands

Run the combined backend suite against the disposable auth database before starting its browser worker. The tests exercise image/ZIP ingestion, tenant and photo authorization, private MinIO data, upload limits, malformed or unsafe ZIP entries, deduplication and retry. The storage fault is injected in the isolated integration test to exercise the retry boundary.

```powershell
docker compose --profile test build api phase02-tests phase01-tests
docker compose build web
docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py
docker compose --profile test run --rm --no-deps -T phase01-tests
python scripts/test_db_persistence.py
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-api auth-browser-web auth-browser-worker

Push-Location apps/web
$env:PIJAR_WEB_TEST_URL = 'http://localhost:3102'
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format
npm.cmd test -- --output <temp-dir>
Pop-Location
```

Playwright sends a synthetic PNG through the production web proxy and polls actual upload state while Celery processes it. The fixture account checks private and shared states, thumbnail delivery, visibility revocation, and the existing invitation flow. Its Redis broker uses a separate logical database. The worker connects to disposable PostgreSQL and confines its objects to the test namespace. The test browser does not use live Google sign-in.

### Phase 04 manual walkthrough

The owner reported completing the Phase 04 manual checks on 2026-12-27 WIB. The closure matrix records this report alongside separate automated and read-only runtime evidence, including the completed synthetic JPEG/PNG ZIP probe. Use the checklist below for later reruns. [Closure matrix](../VALIDATION.md#phase-04--photo-upload-pipeline)

1. Sign in as an authorized organization ADMIN and open `/admin/events`. Open an event and an album, then select **Unggah dan kelola foto**.
2. Use authorized or synthetic JPEG/PNG files and a small ZIP. Confirm the authority checkbox. Leave participant visibility unchecked on the first upload. Observe queued/running state and the server's final counts.
3. Upload a copy in the same event. Verify the duplicate count and the original photo's album and visibility. Confirm that an unsupported file or ZIP receives clear feedback.
4. Share a ready photo with participants. Sign in as an invited CLIENT, open `/client/events`, select the published event, then **Lihat foto album**. Confirm only shared photos appear. Hide a photo or revoke its invitation and reload to verify that access ends.
5. Repeat from a narrow viewport and with the keyboard. Observe any retry action after a recoverable failure. Keep filenames, photo contents, invitation tokens and session details out of the report.

## AI evaluation
Record artifact hash/version, dataset split and number of identities/pairs, threshold, quality rules and failures. Precision=TP/(TP+FP), Recall=TP/(TP+FN), F1=2PR/(P+R), FMR=false accepts/impostor attempts, FNMR=false rejects/genuine attempts. Define denominators and unknown/no-face handling; include ranking recall@K and error cases. Measure actual p50/p95 end-to-end search including query preprocessing, not just DB time. No simulated numbers as actual performance.

| Metric | Planning target |
|---|---|
| Public landing LCP | ≤2.5 s |
| Search end-to-end, 10k embeddings | ≤3 s (p95 proposed) |
| Metadata API | ≤500 ms (p95 proposed) |
| Concurrent requests | scenario 50 users initially |
| Gallery page | 24–48 images nominal |
| Memory/CPU/indexing duration | benchmark and set thresholds after baseline |

## Evidence template
Phase / date / environment / commit / command / expected / actual / status / evidence path / blocker / next action. Status PASS, FAIL, NOT RUN, BLOCKED or PARTIAL. PASS only actual verification. Known noncritical deviations need approval; critical unresolved issues block release. See ROADMAP.md for each specific phase gate.
