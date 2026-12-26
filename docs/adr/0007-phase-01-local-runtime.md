# ADR 0007 — Phase 01 local runtime

Status: Accepted for local development | Date: 2026-12-26

The explicit Phase 01 approval includes a Celery worker and synthetic task to verify Redis delivery and task completion. ADR 0006 deferred ingestion jobs to Phase 04. The Phase 01 worker runs only a diagnostic task. Face processing starts in Phase 05, after its approval and licensing gate.

Use one development Compose project named `pijar`, pinned images and locked dependencies. Publish the web and the FastAPI HTTP interface to loopback. Keep PostgreSQL, Redis and MinIO on the internal network. Use one-shot services for migrations and private bucket provisioning. The first migration enables pgvector. Business tables remain in the phases that own them.

Use a server-side Next.js API client for connectivity and render only a generic status. Operational probes use actual dependencies. Liveness depends only on the running process. Keep the public landing independent of backend startup and use a separate diagnostics page for live connectivity. Route foundations for future sections display their availability without access to user data.

Use MinIO for development as specified. Reassess supported storage distributions, lifecycle, and licensing before a deployment decision. See the [deployment plan](../DEPLOYMENT.md) and [testing strategy](../TESTING.md).
