# System Architecture

## Logical topology
```mermaid
flowchart TD
  W[Client/Admin/Superadmin web] --> G[HTTPS gateway]
  M[Flutter Android] --> G
  G --> WAPP[Next.js]
  G --> A[FastAPI]
  WAPP --> A
  A --> DB[(PostgreSQL + pgvector)]
  A --> Q[(Redis queue)]
  A --> S[(Private S3 storage)]
  A --> O[Google OIDC / Drive API]
  Q --> C[Celery AI / import worker]
  C --> DB
  C --> S
  C --> O
```
Modular monolith API with dedicated workers rather than many services. PostgreSQL and pgvector are one database. AI and file processing never run on the browser main thread. Web and mobile share API contracts.

The Phase 01 Redis/Celery diagnostic remains available. Phase 04 adds a Celery scheduler and bounded worker for uploads, thumbnails and cleanup. PostgreSQL owns job state, and Redis carries dispatch. A database lease prevents overlapping ingestions for the same database. The worker periodically reconciles abandoned and queued work. [ADR 0007](adr/0007-phase-01-local-runtime.md)

## Phase 02 authentication boundary

Next.js provides same-origin browser access to the explicitly forwarded login, callback and session actions. FastAPI exchanges the authorization code with Google, checks the provider signature and identity claims, and returns HttpOnly cookies through Next.js. Redis stores the one-time browser transaction and rate counters. PostgreSQL persists the account, session digest, roles, active organization memberships and audit events. Portal server components request the backend permission decision on each protected render. See [ADR 0008](adr/0008-web-oidc-sessions.md).

## Phase 03 event boundary

The FastAPI catalog applies organization scope or an event-specific participant grant to each read. Organization writes require active ADMIN membership. Event-row locks serialize mutations and invitation redemption. An exact-origin check protects writes under the same-origin Next.js proxy. Invitations share a token-bearing `/invite` fragment as a link or local QR, retain the token in the same tab through Google sign-in, and redeem it in a POST body. The event grant is bound to the invitation's expiry and revocation status. See [ADR 0009](adr/0009-event-access.md).

## Phase 01 local topology

```mermaid
flowchart LR
  Local[Local browser] -->|3100| Web[Next.js]
  Local -->|8100| API[FastAPI]
  Web -->|server-side health request| API
  API --> PG[(PostgreSQL + pgvector)]
  API --> Cache[(Redis)]
  API --> Store[(Private MinIO bucket)]
  Producer[Test task producer] --> Cache
  Cache --> Worker[Celery worker]
  Worker --> Cache
```

Compose owns the `pijar` namespace. `web` and `api` share the edge network. The API also joins the internal services network with PostgreSQL, Redis and MinIO. Only web and API bind to the host, on loopback. `migrate` enables pgvector, and `storage-init` provisions a private bucket and its restricted application identity. The API uses a separate database login from the migration role. Redis stores transient task and result data in separate logical databases. Phase 01 uses no durable business job records.

## Boundaries
Web: SSR/public pages, authenticated layouts, accessible components, client state. API: auth, organizations, event/album, photos, import, jobs, search, privacy, audit and health. Worker: bounded ingestion, extraction, thumbnails, detection, licensed embeddings and search jobs when necessary. Redis only transient queue/cache; database is source of job truth. Storage original/thumbnail keys are private, signed only after authorization. Database enforces foreign keys/tenant scope; all queries apply organization/event/ACL constraints.

## Phase 05A indexing boundary

FastAPI owns enrollment, independent review, job admission and the Admin status contract. PostgreSQL owns consent, job leases, model versioning and scoped pgvector rows. Celery wakes a bounded worker which can process one reviewed region per tick. It rechecks eligibility before reading MinIO and before storing derived data. The normal runtime has no active detector or embedder. Phase 05B will connect verified release artifacts through the provider contracts. [ADR 0011](adr/0011-model-agnostic-indexing.md)

## Phase 07 Drive import boundary

Next.js forwards Drive requests using the existing session. The API owns OAuth state, encrypted organization grants, Drive previews, file selection and import admission. A Celery tick reads at most one selected file per worker pass and shares the photo-processing lock with direct uploads. The Google API client uses fixed HTTPS endpoints. The worker joins a separate Compose network for external Drive requests while PostgreSQL, Redis and MinIO remain on the internal services network. Source acknowledgment and biometric consent have separate ownership and job lifecycles. [ADR 0013](adr/0013-google-drive-import.md)

## Job flow
Upload creates batch and job with idempotency key → staging private storage → validate and store originals → generate derivatives/dedup scoped to event → index consent-eligible faces → publish ready rows transactionally → report counts and errors. States: queued, running, succeeded, partial, failed, cancelled. Retrying must not duplicate records; stale work is reconciled. Separate fast search workload from long indexing queue; request timeouts and cancellation.

Phase 08E adds a separate PostgreSQL download manifest. The web proxy and FastAPI recheck the participant grant and same-album photo revisions before delivering any original or prepared archive. Celery processes one queued ZIP at a time with a temporary disk spool and sweeps expired archive objects. Original and archive responses stream through the authenticated API from the private bucket. [ADR 0016](adr/0016-phase-08e-client-gallery-and-download-gate.md)

## Operational design
Health endpoints distinguish process liveness/dependency readiness. Structured logs contain request/job identifiers, status and durations only, never secrets or biometric payloads. Metrics on jobs, latency, DB, storage. CPU inference baseline, horizontal workers if validated. Backups include relational DB and objects with deletion reconciliation, recovery tested before production.

## Repository boundaries
apps/web/src/{app,components,features,hooks,lib,services,styles,types}; apps/mobile/{lib/core,lib/features,lib/shared,test}; services/api/{app,alembic,tests}; services/ai-worker/{worker,tests}; packages/{ui,contracts,config}; tests/{integration,e2e,performance,security}; infrastructure/{docker,nginx,database,monitoring,deployment}. The implementation covers infrastructure, web identity and portals, and the Phase 03 event catalog. Share API contracts across clients.
