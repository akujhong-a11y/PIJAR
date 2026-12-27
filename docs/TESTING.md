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
