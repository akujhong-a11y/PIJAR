# ADR 0010 — Private photo ingestion and preview

Status: Accepted for the authorized Phase 04 implementation.

Phase 04 covers FR-03 and the roadmap upload gate. The roadmap places search-driven photo detail, favorites and original downloads in later phases. Phase 04 adds thumbnails to existing event albums. Participant preview requires both an active grant to the published event and explicit photo visibility chosen by an organization administrator. Visibility defaults to private to the managing organization. It can be changed on each photo. Event, invitation and photo visibility are rechecked for every thumbnail request.

The API accepts JPEG and PNG batches and ZIP archives with JPEG and PNG entries. It bounds request bytes, file count, expanded bytes, ZIP ratio and decoded pixel count. The worker never extracts paths to disk. The admin confirms authority to process the images. Private originals are stored as supplied. Worker-generated JPEG thumbnails omit original metadata. Browsers receive authorized thumbnails through a same-origin, no-store proxy. The API signs each MinIO request using the existing service identity. No transferable object URL is issued to the browser.

PostgreSQL stores receiving, queued, running and terminal state, counters and a bounded retry window. A scheduled Celery task claims queued or abandoned work from PostgreSQL, and Redis carries dispatch only. Retry reuses the batch and event checksum identity. It preserves the original placement and visibility of a duplicate photo. The worker reconciles staged and removed objects through a bounded cleanup queue. Event and album deletion waits for active ingestion to finish or reach a terminal state.

Phase 05 indexing and later photo features remain outside this release.
