# Deployment Plan

## Phase 01 local development

Run `python scripts/init_dev_env.py` from the repository root. It creates ignored `.env` with distinct generated credentials and keeps an existing `.env` intact. Run `docker compose config --quiet`, then `docker compose up -d --build --wait --wait-timeout 180`. The first build pulls pinned images and compiles MinIO and `mc` from pinned upstream source. Build time depends on network and Docker resources. Check `docker compose ps --all` and inspect a specific service with `docker compose logs --tail 60 api`. Stop PIJAR with `docker compose down`. This keeps its named volumes.

| Service | Container port | Host binding | Role |
|---|---|---|---|
| `web` | 3000 | `127.0.0.1:3100` | Next.js production build for local use |
| `api` | 8000 | `127.0.0.1:8100` | FastAPI health and OpenAPI |
| `postgres` | 5432 | Internal | PostgreSQL with pgvector, `postgres_data` volume |
| `redis` | 6379 | Internal | Authenticated transient queue and results |
| `minio` | 9000 | Internal | Private object storage, `minio_data` volume |
| `worker` | — | Internal | One Celery worker process and diagnostic queue |
| `migrate`, `storage-init` | — | Internal | One-shot migration and private bucket setup |
| `postgres-test`, `phase01-tests` | 5432, — | Internal | Test profile and disposable database |

### Environment

| Variable | Use |
|---|---|
| `APP_ENV` | Backend accepts `development` or `test`. Compose selects the mode per service. |
| `WEB_PORT`, `API_PORT` | Numeric loopback host ports, default `3100` and `8100`. |
| `WEB_BASE_URL` | Allowed browser origin for API CORS, default `http://localhost:3100`. Change this with `WEB_PORT`, including scheme and host. |
| `API_BASE_URL` | Next.js server-only URL. Compose sets `http://api:8000/api/v1`. A direct host run defaults to `http://localhost:8100/api/v1`. |
| `POSTGRES_DB`, `POSTGRES_ADMIN_USER`, `POSTGRES_ADMIN_PASSWORD` | Initial database, administrative login and password used by `postgres` and `migrate`. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | Restricted application login created with the PostgreSQL volume and passed to the API. |
| `POSTGRES_HOST`, `POSTGRES_PORT` | Backend settings, default `postgres` and `5432`. The test migration uses `postgres-test`. |
| `REDIS_PASSWORD` | Generated Redis password. `REDIS_HOST` and `REDIS_PORT` default to `redis` and `6379` in backend settings. |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` | Provisioning identity passed only to `minio` and `storage-init`. |
| `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Private bucket, restricted application identity and generated key. Compose sets `S3_ENDPOINT=http://minio:9000`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google sign-in settings. Keep the client credentials blank until its Web application client is configured. |
| `GOOGLE_DRIVE_*` | Separate Drive settings for public links, OAuth and Picker. Keep the locally generated encryption key across restarts. [Google Cloud setup](GOOGLE_INTEGRATION.md#phase-07-google-cloud-setup) |
| `SESSION_SECRET`, `AI_*`, `FACE_SIMILARITY_THRESHOLD`, `QUERY_RETENTION_SECONDS` | Reserved placeholders. Phase 04 upload limits are documented in [API_SPEC.md](API_SPEC.md#implemented-in-phase-04). |

Run `docker compose run --rm migrate alembic current` to inspect the installed revision and `docker compose run --rm migrate alembic upgrade head` for an explicit forward migration. Use the disposable test profile for downgrade verification. PostgreSQL consumes its initial roles and credentials when the volume is first created. Retain the corresponding `.env` for subsequent starts. Changing the file alone does not rotate a saved PostgreSQL role's password.

### Windows troubleshooting

- If Docker commands fail, start Docker Desktop in Linux container mode, check `docker info` and `wsl --status`, then rerun the PIJAR command.
- If a port is busy, choose free `WEB_PORT` or `API_PORT` values and update `WEB_BASE_URL` when changing the web port. Keep neighboring projects running.
- If `storage-init` or `migrate` exits with an error, use `docker compose ps --all` and per-service logs. Use `docker compose config --quiet` to validate without printing resolved credentials.
- If `npm.ps1` is blocked by PowerShell execution policy, use `npm.cmd`. Do not loosen execution policy for this project.
- On a first build, allow time and free disk for the pinned image layers and Go modules. Re-run the build after a transient registry failure to reuse successful layers.

## Versions and compatibility

- Host and Docker runtimes: Node `24.14.1`, npm `11.11.0` on the host, Python `3.13.7`. The web lock pins Next `16.5.3`, React `19.3.1`, TypeScript `6.0.3`, Tailwind `4.3.5`, Radix Slot `1.5.5`, Lucide `1.96.0`, TanStack Query `5.108.10`, Zod `4.6.7`, ESLint `10.17.0` and Prettier `3.10.3`. Use the Next.js, TypeScript and React Hooks lint plugins directly. Check rendered accessibility with axe. See [Next installation](https://nextjs.org/docs/app/getting-started/installation), [Next ESLint configuration](https://nextjs.org/docs/app/api-reference/config/eslint), and [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs).
- The hashed Python locks pin FastAPI `0.168.5`, Uvicorn `0.58.0`, Pydantic `2.14.4`, SQLAlchemy `2.1.10`, Alembic `1.20.1`, Psycopg `3.3.11`, Celery `5.7.0`, redis-py `8.2.1`, boto3 `1.45.8` and Pytest `9.2.0`. See [FastAPI](https://fastapi.tiangolo.com/) and [Celery Redis transport](https://docs.celeryq.dev/en/stable/getting-started/backends-and-brokers/redis.html).
- Data services: PostgreSQL `17.10` with pgvector `0.8.3`, Redis `8.6.10` Alpine, MinIO `RELEASE.2025-10-15T17-29-55Z` and `mc` `RELEASE.2025-08-13T08-35-41Z`. Compose pins registry images by digest. The MinIO Dockerfile compiles exact Go module revisions from the official sources. Those development binaries identify themselves as `DEVELOPMENT.GOGET`. See [pgvector](https://github.com/pgvector/pgvector), [MinIO release](https://github.com/minio/minio/releases/tag/RELEASE.2025-10-15T17-29-55Z), and [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/).

## Environments
Development uses synthetic fixtures and local credentials. Staging VPS uses isolated database, storage, OAuth client and domain. Production deployment is planned for Phase 13 with TLS, private S3-compatible buckets, least-privilege service accounts, firewall, monitoring and explicit retention. Reassess a supported MinIO distribution and storage licensing before deployment.

## Phase 13 checklist
Build reproducible versioned containers, dependency/secret scans, CI test and artifact checks. Provision secrets out of Git, DNS/TLS and exact OAuth callbacks; test staging; run reviewed migrations with backup; deploy health check, smoke test, rollback plan. Separate liveness/readiness, monitor resource use, error rates and queue health, redact logs. Backup encrypted DB/object metadata and originals according to retention; verify restore and deletion reconciliation. Document recovery time/objectives and on-call contacts before launch. No automatic deployment without explicit owner approval.

## Mobile
Android debug build first; staging API base URL, proper emulator networking, HTTPS production, OAuth config with correct signing cert, no server secrets embedded. Test on physical devices before signed APK/AAB. Store signing keys outside Git. iOS distribution future.
