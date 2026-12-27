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

## Planned application contracts

Future business endpoints use `/api/v1` and JSON UTF-8. Authenticated web sessions use secure cookies. Mobile uses an appropriate OIDC/PKCE and secure session or token design. Business routes enforce role and scope on the server. Async jobs return 202 with a job ID, and retryable uploads/imports use idempotency keys. Use cursor pagination and explicit maximum limits.

| Method & endpoint | Purpose | Access |
|---|---|---|
| GET /events | Allowed event list | Scoped client/admin |
| POST /events | Create event | Admin |
| GET/PATCH/DELETE /events/{id} | Read/update/delete | Read scoped; mutate admin |
| GET/POST /events/{id}/albums | List/create albums | Scoped read/admin write |
| PATCH/DELETE /albums/{id} | Modify album | Admin |
| POST /events/{id}/invitations | Create limited invitation | Admin |
| POST /invitations/redeem | Redeem scoped invitation | Authenticated |
| POST /uploads/images | Upload batch | Admin |
| POST /uploads/zip | Upload archive | Admin |
| POST /imports/google-drive | Drive import | Admin |
| GET /jobs/{id} | Job progress | Scoped admin |
| POST /jobs/{id}/retry | Retry eligible job | Scoped admin |
| POST /search/face | Submit own photo/consent within event | Active scoped client grant, including a separate grant for admins and superadmins |
| GET /search/{id}/results | Candidate results | Active session owner with valid consent, client grant and per-photo permission |
| GET /photos/{id} | Photo metadata and preview authorization | Photo permission |
| GET /photos/{id}/download | Short-lived authorized download | Photo download grant |
| GET/POST /favorites | List/add favorite | Scoped client |
| DELETE /favorites/{id} | Remove own favorite | Owner |
| GET /admin/analytics | Actual tenant metrics | Admin |
| GET /superadmin/health | System health | Superadmin |
| GET /superadmin/audit-logs | Sanitized audit | Superadmin |
| POST /privacy/deletion-request | Deletion request | Authenticated |

## Contracts
Upload multipart event_id, album_id, files; ZIP multipart archive; return batch_id/job_id/status. Drive request source_url, event_id, album_id, import_mode(public/authorized); validate ownership and URL; no arbitrary URLs. Search multipart event_id, photo, consent_record_id; response search_id, status, expires_at; result items photo_id and allowed thumbnail reference, rank, pagination (no raw vector, no identity assertion). Apply tenant, event, consent and photo permissions before ranking and recheck current access before returning results or issuing preview/download links. Phase 06 defines empty, single and multiple eligible-result outcomes and the quality error. Phase 08 uses those outcomes for navigation. Job response state, processed/total, failed count and sanitized error summaries. Photo response includes authorized metadata and an expiring URL. Consent grant/revoke endpoints are to be designed in Phase 02/05 with the privacy workflow. Require verified consent before indexing or search.
