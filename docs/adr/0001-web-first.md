# ADR 0001 — Web-first modular architecture

Status: Proposed | Date: 2026-12-26

Choose Next.js + FastAPI modular monolith with asynchronous Celery worker. Flutter shares API later. Alternative all-in-one full-stack or microservices; separate worker handles long imports without premature service complexity. Cost: multiple runtimes; test compatible versions in Phase 01.

Review with owner before relevant implementation.
