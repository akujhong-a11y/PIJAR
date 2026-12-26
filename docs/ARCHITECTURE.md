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

Phase 01 provisions Redis infrastructure. Phase 04 introduces ingestion jobs and their worker. Phase 05 adds licensed face indexing.

## Boundaries
Web: SSR/public pages, authenticated layouts, accessible components, client state. API: auth, organizations, event/album, photos, import, jobs, search, privacy, audit and health. Worker: bounded ingestion, extraction, thumbnails, detection, licensed embeddings and search jobs when necessary. Redis only transient queue/cache; database is source of job truth. Storage original/thumbnail keys are private, signed only after authorization. Database enforces foreign keys/tenant scope; all queries apply organization/event/ACL constraints.

## Job flow
Upload creates batch and job with idempotency key → staging private storage → validate and store originals → generate derivatives/dedup scoped to event → index consent-eligible faces → publish ready rows transactionally → report counts and errors. States: queued, running, succeeded, partial, failed, cancelled. Retrying must not duplicate records; stale work is reconciled. Separate fast search workload from long indexing queue; request timeouts and cancellation.

## Operational design
Health endpoints distinguish process liveness/dependency readiness. Structured logs contain request/job identifiers, status and durations only, never secrets or biometric payloads. Metrics on jobs, latency, DB, storage. CPU inference baseline, horizontal workers if validated. Backups include relational DB and objects with deletion reconciliation, recovery tested before production.

## Repository boundaries
apps/web/src/{app,components,features,hooks,lib,services,styles,types}; apps/mobile/{lib/core,lib/features,lib/shared,test}; services/api/{app,alembic,tests}; services/ai-worker/{worker,tests}; packages/{ui,contracts,config}; tests/{integration,e2e,performance,security}; infrastructure/{docker,nginx,database,monitoring,deployment}. Placeholders only until phase approval. Share contracts, not cross-language UI source.
