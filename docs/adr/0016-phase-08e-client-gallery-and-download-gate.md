# ADR 0016 — Private Client gallery and original downloads

**Accepted on 2026-12-28 WIB.** The owner explicitly approved Phase 08E and the additive original-download migration and API contract. The baseline is accepted Phase 08D at `abf5d69`.

## Decision

- The participant directory, invitation entry, event albums and viewer use the current publication, invitation and photo-visibility checks. The viewer requests a fresh session-bound thumbnail for each selection. Guest entry resumes in the same tab after Google sign-in. The familiar account menu remains available without an administrative workspace.
- Shared previews and originals have separate permissions. `photos.participant_downloadable` defaults to false. Organization Admins can grant or revoke access on individual photos and selections within an authorized album. Before granting access they must acknowledge that original bytes can include EXIF and GPS information. Hiding a photo clears the grant. Grant changes update a per-photo revision and emit scoped audit entries.
- The album download API accepts one original, a selection or all eligible photos. The job is bound to the owner, album, event, organization, invitation and manifest of photo permission revisions. A new request must pass authorization, as must each status, retry, HEAD check and GET file. A revoked and re-granted photo cannot reactivate a previously created archive. A new invitation cannot restore an old job. Already delivered bytes remain with the recipient.
- The API streams originals and downloads through PIJAR. It exposes opaque job IDs and short-lived delivery without revealing object keys or MinIO URLs. A download uses a safe filename and `Cache-Control: no-store`. The browser manages transfer progress. The application reports queue state, photos processed, archive readiness and safe failures separately.
- ZIP jobs split at the configured limits, initially 100 photos and 256 MiB including header allowance. Up to 12 parts are returned at once. When a selection exceeds the batch budget, the UI explains how to submit smaller selections. A file too large for the ZIP limit can still be downloaded as an authorized original. The queue limits retained bytes and active work. Rate limits and four simultaneous file streams bound delivery. Celery uses a disk spool, fixed-size file reads and private MinIO. Jobs support up to three worker attempts. After 15 minutes an expired job can no longer be used and the worker reaps its private objects.
- The new API uses the existing authenticated proxy and exact-origin checks for writes. No role changes, photo re-encoding or AI search enters 08E. Canonical Phase 08 search results and favorites still have their original roadmap dependencies.

[API](../API_SPEC.md#implemented-in-phase-08e) · [Database](../DATABASE.md#implemented-in-phase-08e) · [Testing](../TESTING.md#manual-checklist-for-08e)

## Addendum — Reset ZIP downloads on cancel all

**Explicitly approved by the owner on 2026-12-28 WIB.** The earlier UI cleared only the photo selection and could leave a prepared archive available. This addendum reuses the download schema in `0007_participant_downloads`.

- Add an exact-origin, session-authenticated `POST /api/v1/albums/{album_id}/downloads/cancel` and its same-origin web proxy mapping. It returns 204 on successful cancellation or when the authorized account has no applicable jobs. It applies to ZIP jobs for the current owner and album, including archives ready to save and failed jobs that could be retried. The existing participant album scope applies.
- Record cancellation using the existing expiry and reason fields, and retain a scoped audit entry per cancelled job. Subsequent status, retry, HEAD and file requests return 410 with `download_cancelled` until cleanup, then 404. Original-photo jobs retain their existing contract.
- Serialize admission and cancellation for the album. Coordinate worker checks with its existing attempt and row locks so a cancelled attempt cannot advance progress or become ready. Reap only generated archive keys. Let a running attempt finish or release its lease before the expiry sweep removes its artifacts. Retain the audit entries after job cleanup.
- Clear the gallery checkboxes and count, disable **Siapkan ZIP** and remove cancelled ZIP actions without reloading. **Batalkan semua** remains available with zero selected photos so it can cancel jobs that predate the open view. Wait for pending preparation before sending the cancellation. Display success only after 204. If confirmation fails, keep the retry action available. Previously saved copies stay on the recipient's device.

[Hotfix validation](../../VALIDATION.md#phase-08e-hotfix--reset-zip-on-cancel-all)

## Addendum — Independent ZIP lifecycle

**Explicitly approved by the owner on 2026-12-28 WIB.** The lifecycle distinguishes clearing the selection, cancelling one ZIP, and confirmed album-wide cancellation.

| Contract | Behavior |
| --- | --- |
| `POST /api/v1/downloads/{id}/cancel` | With an active session and exact origin, cancel only the owner's ZIP in its authorized album. Return 204 for a successful or repeated cancellation while the job record remains. Reject original files, foreign owners and inaccessible albums. Apply the existing cancellation marker, worker attempt guard, storage sweep and audit behavior. |
| `GET /api/v1/albums/{id}/downloads` | Return a bounded, paginated list of the account's live ZIP jobs after rechecking participant access and the photo manifests. Use the existing job view. Refresh or re-login with the same account can rediscover its ZIPs independently of the previous browser tab. Cancelled and expired links keep the existing 410/404 behavior. |
| Optional `Idempotency-Key` on ZIP creation | Accept an opaque UUID scoped to the owner and album. Replays of the same request recover still-authorized ZIP parts without charging another creation or queuing new jobs. Reject mismatched payloads for an active key. Keep the key for one hour in Redis and derive stable UUIDs for the persisted parts under the existing admission lock. If the reservation remains after all parts expire or are cancelled, a replay cannot recreate the archived selection. |

Use the existing PostgreSQL schema and lifecycle states. Preserve queue bounds, original-photo grants, secure private delivery and prior audit records. Cancelled and expired outcomes are represented by the existing API errors. Scope adds no changes to OAuth, RBAC or production settings.

[Validation](../../VALIDATION.md#phase-08e-final-download-lifecycle-hotfix)
