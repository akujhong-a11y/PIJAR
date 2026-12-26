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
