# UI/UX Guidelines and Page Inventory

Design web-first with mobile-friendly flows. Guest landing communicates value and directs user to invitation/login (not a global face upload). Event page shows event context and access before selfie upload. Clear upload consent, image preview, camera fallback and feedback. Results show eligible photo thumbnails with lazy-loading, rank order and optional authorized detail; avoid percent certainty. One result goes to detail, plural to gallery, empty suggests retry. Allow explicit navigation back. No automatic download.

| Area | Planned routes / pages |
|---|---|
| Public | /, /login, /about, /help, /privacy, /terms, /invite/[token], /access-denied |
| Client | /client, /client/events/[id], /client/events/[id]/search, /client/search/[id], /client/photos/[id], /client/favorites, /client/profile, /client/privacy |
| Admin | /admin, /admin/events, /admin/events/[id], /admin/albums, /admin/photos, /admin/uploads, /admin/imports, /admin/jobs, /admin/access, /admin/analytics, /admin/settings, /admin/storage |
| Superadmin | /superadmin, /superadmin/organizations, /superadmin/users, /superadmin/admins, /superadmin/roles, /superadmin/workers, /superadmin/queues, /superadmin/storage, /superadmin/health, /superadmin/audit, /superadmin/settings |

## Interaction
Admin upload center shows image/ZIP/Drive tabs, validated constraints, progress by actual job state, accessible retry and cancellation where safe. Admin dashboard prioritizes event readiness, failures, storage and access. Superadmin uses operational tables, filters and real service health, with confirmation of sensitive operations and audit. No biometric browser. Mobile prioritizes camera permission, local picker, minimal payloads, reconnect and clear expired sessions. Desktop sidebar collapses at narrow widths; no horizontal scroll except relevant data tables. Gallery 24–48 items per fetch proposed, optimized thumbnails and on-demand originals. Test public/empty/loading/error/success/forbidden states, screen readers, keyboard, high zoom, 320px+ and representative tablet/desktop widths.
