# ADR 0011 — Model-agnostic face indexing infrastructure

Accepted for Phase 05A under the explicit split of Phase 05. The 18 top-level roadmap phases remain in place.

A participant may consent to indexing their own face in one authorized photo and one normalized region. An independent organization ADMIN reviews that region as containing only the consenting subject. The decision is limited to the named photo and current event access. Upload attestation is not biometric consent. The worker passes only the reviewed crop to a detector. It requires exactly one eligible detection per crop. Multiple independently reviewed crops can yield multiple indexed faces per photo. Crops and vectors are excluded from HTTP responses, queue arguments and diagnostic logs. A revoked, expired or no-longer-authorized consent cancels linked jobs and removes derived faces and embeddings. PostgreSQL journals only scoped identifiers and fixed lifecycle outcomes.

PostgreSQL holds a durable job per consent and immutable model version. A bounded Celery tick uses leases and checks current consent again before writing. User-initiated retries are limited and reuse the job. Each model change uses a separate version and queue key. pgvector dimensions come from the validated model contract.

05A supplies the registry contract, artifact validation and provider interfaces. Runtime provider registration remains empty until 05B supplies approved adapters. The production application cannot enable a test binding through environment settings. An isolated testing constructor accepts synthetic providers for flow verification. Cache bytes are validated locally after approval, separate from published hash metadata. The active model gate is checked before enrollment or any storage read for inference.

The 05A consent lifetime is intentionally bounded to 30 days for development. Evaluate production notice, retention policy and provider behavior before enabling real biometric processing in later subphases.

Retirement clears the normalized region and preserves the scoped consent decision and timestamps for audit. Explicit revocation clears the derived data in the same transaction. The bounded worker sweeps consent that has expired or lost event or photo access.
