# PIJAR Progress

Date: 2026-12-26 (WIB). Phase 00 closed with **PASS** and is recorded in `main` at `fdd7427`. Phase 01 acceptance is **PASS**. Phase 02–17 are **NOT RUN**. Explicit approval is required to begin Phase 02.

## Phase 01 final acceptance audit

- Approved scope is documented in [ADR 0007](docs/adr/0007-phase-01-local-runtime.md). Base branch `main` was clean at `fdd7427` before changes. Environment: Windows build `10.0.26300`, Node `24.14.1`, npm `11.11.0`, Python `3.13.7`, Compose `v5.8.1`, Linux Docker Engine `29.10.2`, 12 CPUs and 10,276,847,616 bytes available to the Docker VM. WSL default version 2. Ports 3100 and 8100 were available at preflight.

| Verification | Status | Actual evidence |
|---|---|---|
| Compose configuration and complete local startup | PASS | `docker compose config --quiet`, `docker compose --profile test config --quiet`, `docker compose --profile test build phase01-tests`, and `docker compose up -d --build --wait --wait-timeout 180` exited 0. `docker compose ps --all` and container inspection found `web`, `api`, `postgres`, `redis`, `minio` and `worker` healthy. `migrate` and `storage-init` exited 0. |
| Web clean install, build and static checks | PASS | `npm.cmd ci --no-audit --no-fund`, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, and `npm.cmd run format` exited 0. Docker also built the production bundle using the npm lock. |
| Backend tests and API contract | PASS | From `services/api`, `..\..\.venv\Scripts\python.exe -m pytest -q tests` passed 3 tests. Covered configuration redaction, liveness vs readiness, error envelopes, CORS and OpenAPI. On the running stack, liveness, readiness, versioned health, docs and OpenAPI all returned HTTP 200. |
| Integration suite | PASS | `docker compose --profile test run --rm phase01-tests` exited 0 with 7 passed in 5.85 s, including all 4 cases in `tests/integration/test_phase01.py`. |
| PostgreSQL, pgvector, migrations and persistence | PASS | PostgreSQL `17.10`, pgvector `0.8.3`. `docker compose run --rm migrate alembic current` reported `0001_enable_pgvector (head)`. The integration suite verified the application role, a vector cast, and upgrade → downgrade → upgrade on `postgres-test`. `python scripts/test_db_persistence.py` verified a synthetic row survived a restart of the disposable test container. |
| Redis and Celery | PASS | Redis `8.6.10`. Integration confirmed Redis `PING`, Celery worker `pong`, and actual completion via `send_task` and the Redis result backend. |
| MinIO lifecycle and privacy | PASS | Built the pinned upstream revisions, passed readiness, and provisioned a private bucket. Integration uploaded, retrieved and deleted a synthetic text object, verified a post-delete 404, and verified anonymous list and read returned 403. |
| Browser and real API connectivity | PASS | `npm.cmd test -- --output <unique-temp-path>` passed 5 tests with API unavailable and 5 tests with API healthy. Verified responsive layout at 320, 390 and 1440 px, keyboard skip-link activation, axe tagged rules, empty routes, and status refresh. `/api/status` returned a generic 503 offline and `200 {"status":"connected"}` online. |
| Credential, ports and asset audit | PASS | `git check-ignore` confirmed `.env` is ignored. Inspected all 159 Git-visible files, the last 100 lines per service and HTTP replies for the generated credentials. The Git index is empty. Docker inspection verified only web and API publish to loopback, with no privileged containers. Dataset and model directories contain only starter artifacts. ImageGen provenance and bundled font/icon notices were verified. [Asset details](apps/web/README.md) |
| Phase 02 and later implementation and production checks | NOT RUN | Pending their separate phase approvals. |

The initial browser audit found a mobile focus defect where the skip link covered the brand link. The corrected placement and keyboard activation passed on the rebuilt web image. A later test run hit a timeout during the image build and used a status assertion shorter than the API timeout. The final suite passed with a 60 s per-test budget and a 12 s allowance for the status assertion. The first MinIO build failed during downloads from `proxy.golang.org` with `unexpected EOF` and `connection refused`. Retrying with cached modules built the same pinned versions and the full Compose and storage verification passed. There are no remaining Phase 01 blockers.

The running web and API bind to `http://localhost:3100` and `http://localhost:8100`. Web status is at `/status` and interactive API docs are at `/api/v1/docs`. Interactive Swagger UI loads its standard CDN assets. The OpenAPI JSON is served locally. The development MinIO build reports `DEVELOPMENT.GOGET` in `--version`; the Dockerfile identifies its exact upstream revisions. Setup, versions, ports and environment variables are in the [development guide](docs/DEPLOYMENT.md).

## Phase 00 acceptance checklist (historical)

| Criterion | Status | Evidence |
|---|---|---|
| Required documents, phase gates, placeholders and environment template | PASS | `python scripts/validate_foundation.py` and manual inventory of root documents, [`docs/`](docs/ROADMAP.md), and Phase 00 placeholders. |
| Consistent product, architecture and security planning | PASS | Reviewed PRD, roadmap, stack, tenancy and API contracts, AI/data/license gates, design/UI, Google, test plan and deployment. Aligned conflicting wording and recorded it in [ADR 0006](docs/adr/0006-phase-00-audit-clarifications.md). Owner review of proposed decisions remains pending. |
| Local Windows tools and Git repository | PASS | Versions and command evidence recorded in [VALIDATION.md](VALIDATION.md). Git branch `master` has no commits and the index is empty. |
| Phase 00 scope | PASS | The PIJAR tree contains planning artifacts, placeholders, the environment template and validator. No application, migration, project services, dataset or model weights were found in the tree. |
| Starter ZIP acceptance criterion | PASS | Accepted the starter author's report of pre-handoff integrity testing, re-extraction, file comparison and structural validation as external evidence, per user direction. Direct Codex archive testing is NOT RUN. See [VALIDATION.md](VALIDATION.md). |
| Phase 00 audit and closure | PASS | Final audit recorded in `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md` and `VALIDATION.md`. |
| Runtime build, lint, typecheck, migrations, application security tests, AI, Google, mobile and deployment | NOT RUN | Phase 00 is documentation-only. Applicable runtime checks are defined in [ROADMAP.md](docs/ROADMAP.md). |

## Planning findings

- The plan requires server-side least privilege, separate client grants, tenant and event constraints and per-photo permissions before ranking and at delivery. Controls include private storage, auditable revocation and deletion, and upload/import validation. Later phases must verify two-tenant access and the behavior of URLs already issued when permissions are withdrawn.
- The model manifest is empty with `approval_status: pending`. Before Phase 05 artifact adoption, review the exact weights and training-data terms, documented use rights, checksum and artifact approval. Require consent and review before real data processing. Physical ACL design, retention, Google scopes, model evaluation and operational limits remain open in their applicable phases. See [Master Blueprint](docs/MASTER_BLUEPRINT.md).
- Palette ratios were checked from documented token values. Component contrast, focus, keyboard navigation and responsive behavior belong to implementation verification. See [Design System](docs/DESIGN_SYSTEM.md).

## Phase 02 gate and Git checkpoint

Phase 01 provides the verified local foundation for Phase 02. Review `git status --short --untracked-files=all` and `git diff --check`, then create a manual checkpoint of the reviewed files if appropriate. Suggested message: `chore: bootstrap PIJAR Phase 01 infrastructure`. The next phase requires explicit owner approval.
