# API Contract Draft

## Implemented in Phase 01

| Route | Behavior |
|---|---|
| `GET /health/live` | `200 {"status":"ok"}` when the application process can respond. |
| `GET /health/ready` | `200 {"status":"ok"}` after PostgreSQL/pgvector, Redis and the configured bucket respond. Returns a generic `503` on dependency failure. |
| `GET /api/v1/health` | Versioned readiness contract used by the Next.js server. |
| `GET /api/v1/openapi.json` and `GET /api/v1/docs` | Generated schema and development interactive docs. |

FastAPI assigns `X-Request-ID`. Errors use `{"error":{"code":"...","message":"...","request_id":"..."}}`. Local CORS allows the configured `WEB_BASE_URL` for `GET`. Next.js exposes a same-origin `GET /api/status` which returns `{"status":"connected"}` or a `503 {"status":"unavailable"}` without backend internals. Worker tests use a direct task producer.

## Implemented in Phase 02

| Method and endpoint under `/api/v1/auth` | Purpose |
|---|---|
| `GET /config` | Returns `google_enabled` and the public `web_origin` configured for browser sign-in. |
| `GET /google` | Starts Google authorization. Returns 303 or 503 when the provider is unconfigured. The optional `next` is restricted to `/profile`, `/client`, `/admin`, or `/superadmin`. |
| `GET /google/callback` | Consumes the browser-bound login transaction, validates the provider response, sets the web session cookie and returns 303. An allowed `next` is honored if the authenticated account can open it. The default is the first authorized portal in the order `/superadmin`, `/admin`, `/client`, then `/profile` if permitted. |
| `GET /me` | Returns own account fields, session expiry, account-level `permissions`, available portals and active organization grants. |
| `GET /navigation` | Uses the current web session to return `home`, the default authorized destination from the same selector as the Google callback. Returns 401 when the session is absent or invalid. |
| `GET /portals/{client,admin,superadmin}` | Checks the portal permission on the server, then returns the profile. |
| `GET /organizations/{org_id}` | Requires an active membership and organization read permission. |
| `POST /logout` and `POST /sessions/revoke` | Revoke the current session or all sessions for the account. Return 204 and clear the browser cookie. |
| `PUT /organizations/{org_id}/members/{user_id}` | Recently signed-in SUPERADMIN with `platform:roles:manage`. Body `{"role":"CLIENT" or "ADMIN","status":"active" or "disabled"}`. Returns 204. |
| `PATCH /accounts/{user_id}/status` | Recently signed-in SUPERADMIN with `platform:accounts:manage`. Body `{"status":"active" or "disabled"}`. Returns 204. Target must be a non-superadmin account. |

Responses use `Cache-Control: no-store`. Protected operations use 401 for an absent, invalid, revoked or expired session and 403 for denied permission or request origin. Cookie-authenticated mutations require the exact configured web `Origin`. Auth throttling returns 429 with `Retry-After`. Browser sign-in, callback and session actions are forwarded by Next.js under `/api/auth`. See [operational and bootstrap instructions](AUTH_RBAC.md).

## Implemented in Phase 03

Event reads accept `scope=all|managed|participant` with `all` as the default. The server applies the chosen scope to the current session. Event lists also accept an optional `org_id`. Lists accept `after` (the previous page's UUID cursor) and `limit` (1–100, default 25), returning `{items, next}`. The cursor is null after the final item.

| Method and route under `/api/v1` | Contract |
|---|---|
| `GET /events`, `GET /events/{id}` | List or read allowed event metadata. A participant grant must be active and the event must be published. |
| `POST /events` | Scoped ADMIN creates a draft with `org_id`, `title`, `slug` and optional `description`. Returns 201. |
| `PATCH /events/{id}` | Scoped ADMIN updates title, slug, description or status. Status accepts `draft`, `published` or `archived`. |
| `DELETE /events/{id}` | Scoped ADMIN deletes an event and its Phase 03 children. Returns 204. |
| `GET /events/{id}/albums`, `POST /events/{id}/albums` | Scoped read and scoped ADMIN creation. Read accepts optional `album_id` to check the album under that event. The write body contains `title`. |
| `PATCH /albums/{id}`, `DELETE /albums/{id}` | Scoped ADMIN edits the title or deletes the album. |
| `GET /events/{id}/invitations`, `POST /events/{id}/invitations` | Scoped ADMIN lists invitation metadata or creates an invitation for a published event. `valid_hours` is 1–168 and `usage_limit` is 1–100. The creation response returns the opaque token once. |
| `DELETE /events/{id}/invitations/{invitation_id}` | Scoped ADMIN revokes an invitation. Grants from that invitation stop authorizing reads. Returns 204. |
| `POST /invitations/redeem` | An authenticated visitor submits `{token}` and receives the authorized event. Repeating redemption while the grant is active does not consume another use. |

An expired, revoked, exhausted or unavailable invitation returns 404 for a new redemption. Out-of-scope resources return a generic 404. Duplicate tenant slugs and attempts to issue an invitation before publishing return 409. Schema validation returns 422. Cookie writes require the exact origin. The web forwards only the catalog method and path allowlist under `/api/catalog`.

## Implemented in Phase 04

The Admin uploads to an existing scoped album. Uploads return HTTP 202 and PostgreSQL supplies status and counts. The same `Idempotency-Key` UUID and identical content return the existing batch. A changed request with the same key returns 409.

| Method and route under `/api/v1` | Contract |
|---|---|
| `POST /albums/{id}/uploads/images` | Scoped ADMIN submits multipart `files` (1–10 JPEG/PNG), `attest=true` and optional `participant_visible=true`. |
| `POST /albums/{id}/uploads/zip` | Same contract with one ZIP file. |
| `GET /albums/{id}/uploads`, `GET /uploads/{id}` | Scoped ADMIN reads batch history or status, totals, ready/duplicate/rejected counts, attempts, sanitized error code and retry eligibility. |
| `POST /uploads/{id}/retry` | Scoped ADMIN requeues the same recoverable batch within its retry window. Repeating a request while queued or running returns the same batch. |
| `GET /albums/{id}/photos` | Paginated ready photos. The default participant scope requires a current grant to the published event and photo visibility. `scope=managed` requires an organization ADMIN grant. |
| `PATCH /photos/{id}` | Scoped ADMIN sets `participant_visible` to a Boolean. |
| `GET /photos/{id}/thumbnail` | Fetches the authorized JPEG thumbnail. Accepts the same scope as the list and rechecks access independently. |

Lists use the existing UUID cursor envelope. Uploads cap request size at 40 MiB, each JPEG/PNG at 10 MiB, and ZIP at 32 MiB. The worker enforces up to 50 ZIP entries, 80 MiB expanded bytes, 100:1 compression ratio per file and 20 megapixels per image. Batch states are `receiving`, `queued`, `running`, `succeeded`, `partial` and `failed`. Retriable processing failures allow up to three attempts with a six-hour window after a recoverable failure. A terminal input failure needs a new upload. Next.js proxies the method/path allowlist under `/api/photos`. Protected responses use `no-store`. Object keys and original files are private. See [ingestion design](adr/0010-private-photo-ingestion.md).

## Implemented in Phase 08E

Routes below are relative to `/api/v1`. Next.js forwards the same paths from `/api/photos`. Mutations require the configured web origin and an active session. The photo list adds `can_download` without granting access to any original. Hiding a photo using the existing visibility endpoint also revokes its original permission.

| Method and route | Contract |
|---|---|
| `PATCH /albums/{id}/download-permissions` | Organization ADMIN supplies up to 100 `photo_ids`, Boolean `enabled` and, before granting, `acknowledge_metadata: true`. Photos must be ready and in this album. Granting requires participant visibility. Mixed or out-of-scope updates fail without partial changes. |
| `POST /albums/{id}/downloads` | Participant supplies `mode` of `original`, `selection` or `album`. The first two expect `photo_ids`. Album mode resolves eligible photos on the server. Returns 202 and an ordered array of one original record or ZIP parts. ZIP creation accepts an optional UUID `Idempotency-Key` scoped to the owner and album. For one hour, a matching replay returns existing authorized parts. A conflicting selection returns 409. A matching replay with no remaining parts returns 410 without creating new jobs. |
| `GET /albums/{id}/downloads` | Returns `{items, next}` for the signed-in owner's live ZIPs in the authorized album, newest first. Rechecks the grant and every photo's permission revision. Accepts `limit` (1–24) and the returned `after` cursor. A filtered page can be empty while still providing a cursor. |
| `POST /albums/{id}/downloads/cancel` | No request body. In the participant album scope, cancels unexpired ZIP jobs owned by the signed-in account, including older jobs for this album. Returns 204, including repeated requests with no applicable jobs. Applies to queued, running, ready and failed ZIPs. An exact web origin is required. |
| `POST /downloads/{id}/cancel` | No request body. Cancels one ZIP belonging to the signed-in owner in its authorized album. Returns 204, including a repeat while the cancelled record still exists. An expired job returns 410. Unknown jobs, foreign jobs and original-file requests return 404. An exact web origin is required. |
| `GET /downloads/{id}` | Owner reads `queued`, `running`, `ready` or `failed` with progress, total, retry eligibility and expiry. Checks the current manifest. |
| `POST /downloads/{id}/retry` | Requeues a failed, eligible ZIP within its lifetime, with up to three worker attempts. |
| `HEAD /downloads/{id}/file` | Checks owner, current permission, readiness and storage availability before browser transfer. |
| `GET /downloads/{id}/file` | Rechecks session, ownership, event grant and photo permission revisions. Streams the authorized file as a private attachment with no storage redirect. Uses `no-store`. |

Expired jobs return 410 until cleanup. A cancelled ZIP returns 410 with `download_cancelled` from status, retry and file requests until cleanup, then 404. HEAD returns the same HTTP status without a body. Access failures return 404 for signed-in users without the current grant. ZIPs split at the configured limits, with up to 12 parts per request. The UI requests smaller selections when an album exceeds the request envelope, and offers single originals outside the ZIP limit. See [ADR 0016](adr/0016-phase-08e-client-gallery-and-download-gate.md).

## Implemented in Phase 05A

All routes below are relative to `/api/v1/indexing`. A managed scope requires an active organization ADMIN membership for the photo's organization. The participant scope requires a current grant to the published event and a shared photo. Cookie writes require the exact web origin. Protected responses use `no-store`.

| Method and route | Contract |
|---|---|
| `GET /photos/{id}` | Managed status with model availability, reviewed active consent count and up to 25 recent sanitized jobs. |
| `GET /photos/{id}/consents` | Current participant's own eligible consent. `managed=true` lists current eligible records for review by a scoped ADMIN. |
| `POST /photos/{id}/consents` | Participant confirms their own face, the current policy and a normalized region with `x`, `y`, `w` and `h` in a 10000-unit frame. An identical active request returns the existing consent. |
| `POST /consents/{id}/approve` | A scoped ADMIN independently reviews the region. Self-approval and overlap with another current reviewed region are rejected. |
| `DELETE /consents/{id}` | Subject or scoped ADMIN withdraws consent and removes its derived faces and embeddings. Repeat withdrawal returns 204. |
| `POST /photos/{id}/jobs` | Scoped ADMIN enqueues eligible reviewed regions and receives 202. The same consent and model version return the original job. |
| `POST /jobs/{id}/retry` | Scoped ADMIN requeues a recoverable job with the original model version and current consent. A job permits up to three attempts. |

The runtime returns 503 for new consent, review, enqueue or retry when an approved model is unavailable, after resource authorization. Unauthorized and cross-tenant access follow existing session and resource guards. The web proxies an explicit route allowlist under `/api/indexing`. Status UI lives with Admin album photos. These contracts expose no original photo, crop, embedding, or search result. [ADR 0011](adr/0011-model-agnostic-indexing.md)

## Implemented in Phase 07

Google Drive routes are relative to `/api/v1/drive` and proxied under `/api/drive` for browser use. Active organization ADMIN scope and exact browser origin checks apply to writes. OAuth state is single use and bound to the current PIJAR session and selected album.

| Method and route | Contract |
|---|---|
| `GET /albums/{id}/connection` | Availability of public import, OAuth and Picker, plus connection status for the current admin and organization. |
| `POST /albums/{id}/connect`, `GET /oauth/callback` | Start Drive OAuth with PKCE and receive the callback through the same origin. |
| `POST /albums/{id}/picker`, `DELETE /albums/{id}/connection` | Launch Picker with a short-lived access token or remove and revoke the Drive grant. |
| `GET /imports/{id}/items/{item_id}/thumbnail` | Return a resized, metadata-stripped JPEG for the draft owner while the draft has not expired or been queued. Checks the current session, managed album and original Drive grant. Uses `no-store` and same-origin media protection. |
| `POST /albums/{id}/preview` | Preview a file/folder link in public or authorized mode, or preview file IDs selected through Picker in authorized mode. Returns scoped selection IDs, names, types and sizes plus skipped and truncated indicators. |
| `POST /imports/{id}` | Confirm a subset of preview item IDs and attest permission. Identical selections return the existing import. |
| `GET /albums/{id}/imports`, `GET /imports/{id}` | Paginated album history and current per-file status. |
| `POST /imports/{id}/retry` | Requeue recoverable failed files for the original admin within the attempt/time limits. |

The preview expires in 20 minutes. Source identifiers and resource keys stay server-side after preview. The background job stores accepted photos with the Phase 04 dedupe and thumbnail rules. A single Drive batch has at most 200 MiB of selected JPEG/PNG files. [Limits and OAuth setup](GOOGLE_INTEGRATION.md#phase-07-behavior-and-limits)

## Planned application contracts

Future business endpoints use `/api/v1` and JSON UTF-8. Authenticated web sessions use secure cookies. Mobile uses an appropriate OIDC/PKCE and secure session or token design. Business routes enforce role and scope on the server. Async jobs return 202 with a job ID, and retryable uploads/imports use idempotency keys. Use cursor pagination and explicit maximum limits.

| Method & endpoint | Purpose | Access |
|---|---|---|
| GET /jobs/{id} | Job progress | Scoped admin |
| POST /search/face | Submit own photo/consent within event | Active scoped client grant, including a separate grant for admins and superadmins |
| GET /search/{id}/results | Candidate results | Active session owner with valid consent, client grant and per-photo permission |
| GET /photos/{id} | Photo metadata and preview authorization | Photo permission |
| GET/POST /favorites | List/add favorite | Scoped client |
| DELETE /favorites/{id} | Remove own favorite | Owner |
| GET /admin/analytics | Actual tenant metrics | Admin |
| GET /superadmin/health | System health | Superadmin |
| GET /superadmin/audit-logs | Sanitized audit | Superadmin |
| POST /privacy/deletion-request | Deletion request | Authenticated |

## Contracts
Drive request source_url, event_id, album_id, import_mode(public/authorized); validate ownership and URL; no arbitrary URLs. Search multipart event_id, photo, consent_record_id; response search_id, status, expires_at; result items photo_id and allowed thumbnail reference, rank, pagination (no raw vector, no identity assertion). Apply tenant, event, consent and photo permissions before ranking and recheck current access before returning results or issuing preview/download links. Phase 06 defines empty, single and multiple eligible-result outcomes and the quality error. Phase 08 uses those outcomes for navigation. Job response state, processed/total, failed count and sanitized error summaries. Photo response includes authorized metadata and an expiring URL. Search-specific consent remains a separate contract. Require verified consent before indexing or search.
