# UI/UX Guidelines and Page Inventory

Design web-first with mobile-friendly flows. Guest landing communicates value and directs user to invitation/login (not a global face upload). Event page shows event context and access before selfie upload. Clear upload consent, image preview, camera fallback and feedback. Results show eligible photo thumbnails with lazy-loading, rank order and optional authorized detail; avoid percent certainty. One result goes to detail, plural to gallery, empty suggests retry. Allow explicit navigation back. No automatic download.

| Area | Planned routes / pages |
|---|---|
| Public | /, /login, /about, /help, /privacy, /terms, /invite/[token], /access-denied |
| Client | /client, /client/events/[id], /client/events/[id]/search, /client/search/[id], /client/photos/[id], /client/favorites, /client/profile, /client/privacy |
| Admin | /admin, /admin/events, /admin/events/[id], /admin/albums, /admin/photos, /admin/uploads, /admin/imports, /admin/jobs, /admin/access, /admin/analytics, /admin/settings, /admin/storage |
| Superadmin | /superadmin, /superadmin/organizations, /superadmin/users, /superadmin/admins, /superadmin/roles, /superadmin/workers, /superadmin/queues, /superadmin/storage, /superadmin/health, /superadmin/audit, /superadmin/settings |

## Portal navigation

| Portal | Phase 02 navigation | Planned additions |
| --- | --- | --- |
| SUPERADMIN | Platform overview, API status section and existing `/status` page, readable platform access, profile and logout | Organization, account, service and audit views in Phase 10. |
| ADMIN | Active organizations, `/admin/events`, scoped event detail with album and invitation sections, profile and logout | Uploads in Phase 04, Drive imports in Phase 07, operations dashboard in Phase 09. |
| CLIENT | Participant home, `/client/events`, invited event detail with authorized album previews, profile and logout | Search, photo detail and downloads in their roadmap phases. |

Publish links for future capabilities once their authorized destinations are available. The current organizer sidebar links to existing memberships. A link scrolls to organization details within the current workspace.

Phase 03 uses the `/invite` entry with a token fragment on the shared link and QR. The browser retains the pending token in the same tab during Google sign-in. Event and album management use the existing workspaces and confirmation before deletion.

## Interaction
Admin upload center shows image/ZIP/Drive tabs, validated constraints, progress by actual job state, accessible retry and cancellation where safe. Admin dashboard prioritizes event readiness, failures, storage and access. Superadmin uses operational tables, filters and real service health, with confirmation of sensitive operations and audit. No biometric browser. Mobile prioritizes camera permission, local picker, minimal payloads, reconnect and clear expired sessions. Desktop sidebar collapses at narrow widths; no horizontal scroll except relevant data tables. Gallery 24–48 items per fetch proposed, optimized thumbnails and on-demand originals. Test public/empty/loading/error/success/forbidden states, screen readers, keyboard, high zoom, 320px+ and representative tablet/desktop widths.

For the Phase 08B foundation, keep one primary action in the public hero and put service status in the header. Use the purpose of each existing workspace to guide its navigation. Use native form controls and dialog behavior with shared tokens. Review 360, 390, 768, 1024, 1440 and 1920 px, with 320 px retained as a reflow baseline. [Current tokens and preview](DESIGN_SYSTEM.md#phase-08b--ui-foundation)

## Public and authentication in Phase 08C

The published public routes are `/`, `/status`, `/login`, `/invite`, and `/access-denied`, with `/profile` behind the existing session check and 404/error boundaries on the normal app routes. **Cara kerja** and **Privasi foto dan akun** are sections of the landing. The invitation entry keeps the same-tab sign-in continuation. Its unavailable message covers expired, revoked or exhausted invitations under the same server response. Use the profile to inspect portal access, global role and active memberships. [Scope decision](adr/0014-phase-08c-public-and-auth-order.md)

## Admin and Superadmin in Phase 08D

| Existing page | Primary workflow |
| --- | --- |
| `/admin` | Authorized organizations and events, quick actions to create/manage an event, and a selected album snapshot of ready photos, upload and Drive status |
| `/admin/events` | Browse paginated managed events and filter the displayed page by title or status. Create a draft for an eligible organization. |
| `/admin/events/[id]` | Move between albums, invitation/access and event settings. Edit publication, review private thumbnails, upload photos or a ZIP, manage visibility and confirm destructive actions. |
| `/admin/import/drive` | Pick an authorized event and album, use the available link or Picker method, review selected photos, and follow import progress/history. |
| `/superadmin` | Review API readiness and platform permissions. Navigate to service status and the account menu. |

Use the account menu for profile and sign-out. Show the active Admin route and Superadmin section. Mobile navigation places the same authorized destinations before the primary content. Drive copy distinguishes clearing selection, leaving preview and a submitted import. Technical setup remains in [the developer guide](GOOGLE_INTEGRATION.md#phase-07-google-cloud-setup). Client presentation remains outside this scope. [Workspace boundary](adr/0015-phase-08d-admin-workspace-boundary.md)


## Client in Phase 08E

| Page | Actions and states |
| --- | --- |
| `/client` and `/client/events` | Browse only events the account can open. Empty state explains how to use an invitation. Directory scans use cursor navigation and provide loading, error and retry states. |
| `/client/events/[id]` | Return to all events, choose an album and browse authorized photos. The viewer supports click, touch, arrows and Escape. Empty album, missing thumbnail and changed access each have recovery copy. Available originals can be saved from a tile or from the viewer. The selection toolbar resets after ZIP acceptance. Use **Kosongkan pilihan** to clear only the current checkboxes. The separate download list can recover current ZIPs after refresh, save ready parts, cancel an individual ZIP or confirm cancellation of all ZIPs in the album. |
| `/invite` | Sign in with Google in the same tab when needed. Accept the invitation with the active account. Success or already-existing access opens the event. Invalid, expired, exhausted or revoked links show recovery copy without disclosing backend details. |
| `/profile` | Shared account menu opens the existing profile. Session and portal access remain server-driven. Exit only through the intentional **Keluar** action. |
| `/login`, `/access-denied`, not-found | Shared sign-in and recovery pages. The application handles an unavailable event or album without revealing its metadata. |

The organizer configures original permission in **Unggah dan kelola foto** during album review. The EXIF warning precedes confirmation. Client shows shared images and only the available download actions. Downloaded files retain their originals. Participant navigation omits administrative destinations. [ADR 0016](adr/0016-phase-08e-client-gallery-and-download-gate.md)
