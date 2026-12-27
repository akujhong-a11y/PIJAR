# ADR 0013 — Google Drive as a photo ingestion source

Accepted for the authorized Phase 07 implementation. The public path uses a server-side Google Drive API key and supported HTTPS link formats. The authorized path uses a separate OAuth web client and the per-file `drive.file` scope. Google Picker explicitly grants selected files. Selection of a folder can leave some children inaccessible. Drive access is rechecked before download. Source files remain under the owner's Google permissions.

Drive authorization is scoped to a PIJAR user and organization. The OAuth transaction binds the destination album and the active PIJAR session to a single-use state and PKCE verifier. Refresh credentials are encrypted with a dedicated deployment key. A replaced or disconnected grant cannot be rebound to an existing job. The browser receives only a short-lived access token when launching Picker.

Preview records bind the allowed file selection, grant and destination. A durable import batch uses the existing photo storage pipeline for deduplication, validated originals and thumbnail generation. One scheduled task handles at most one file per tick and shares the Phase 04 processing lock, so Drive and direct upload cannot reserve the same photo hash concurrently. Destination RBAC and Drive authorization are independent. New photos begin private.

The pre-import review renders thumbnails through the existing fixed Drive API host, using the same metadata and file validation as the worker. The image route requires the draft owner, an active session, album management access and a current grant when OAuth is used. It delivers only a resized JPEG to the requesting browser, with no cache, image URL from Google, or persistence in object storage. Downloads are rate-limited per user and capped at two in flight per API process. Image decode runs one at a time. The browser loads images lazily and shows 12 photos per page.

Manifest approval, model availability and indexing remain separate from photo imports. Phase 05A and Phase 07 migrations are additive, and rollback testing runs on the disposable database.
