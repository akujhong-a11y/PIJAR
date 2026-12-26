# Deployment Plan

No deployment exists. Development on Windows VS Code with Docker Desktop/WSL2 if applicable; Node LTS and Python compatible versions chosen Phase 01. Docker Compose proposed for web/API/PostgreSQL+pgvector/Redis/MinIO/workers; Nginx HTTPS gateway later. Compose definitions, Dockerfiles and CI workflows intentionally absent in Phase 00. Flutter SDK/Android Studio at Phase 14.

## Environments
Development local with artificial/consented test fixtures and no production keys. Staging VPS uses isolated database, storage, OAuth client and domain. Production VPS with TLS, private S3-compatible buckets, DB/Redis not publicly exposed, least-privilege service accounts, firewall, monitoring and explicit retention. CPU baseline first; size VPS based on measured workload. No assumed hosting price/quotas; verify before purchase.

## Phase 13 checklist
Build reproducible versioned containers, dependency/secret scans, CI test and artifact checks. Provision secrets out of Git, DNS/TLS and exact OAuth callbacks; test staging; run reviewed migrations with backup; deploy health check, smoke test, rollback plan. Separate liveness/readiness, monitor resource use, error rates and queue health, redact logs. Backup encrypted DB/object metadata and originals according to retention; verify restore and deletion reconciliation. Document recovery time/objectives and on-call contacts before launch. No automatic deployment without explicit owner approval.

## Mobile
Android debug build first; staging API base URL, proper emulator networking, HTTPS production, OAuth config with correct signing cert, no server secrets embedded. Test on physical devices before signed APK/AAB. Store signing keys outside Git. iOS distribution future.
