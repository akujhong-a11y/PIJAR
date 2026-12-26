# API Contract Draft

Base /api/v1; JSON UTF-8; versioned OpenAPI generated from actual backend in Phase 01+. Authenticated web uses secure session cookie; mobile uses appropriate OIDC/PKCE and secure session/token design. All routes enforce role + scope, not frontend role labels. Standard error: {error: {code, message, request_id}} with no sensitive data. 400 invalid, 401 unauthenticated, 403 forbidden (or 404 to avoid resource enumeration), 409 conflict, 413 oversize, 422 validation, 429 rate limit, 503 transient dependency. Async jobs return 202 with job_id; idempotency keys on retryable uploads/imports. Cursor pagination and explicit max limits.

| Method & endpoint | Purpose | Access |
|---|---|---|
| GET /auth/google | Start login | Guest |
| GET /auth/google/callback | OIDC callback | Valid auth flow |
| POST /auth/logout | End session | Authenticated |
| GET /auth/me | Current account and grants | Authenticated |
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
