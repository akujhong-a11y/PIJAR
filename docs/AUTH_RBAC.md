# Authentication and Authorization

## Phase 02 implementation

| Capability | Guest | CLIENT | ADMIN membership | SUPERADMIN |
|---|---|---|---|---|
| Sign in and public pages | Yes | Yes | Yes | Yes |
| Own profile and session | — | Yes | Yes | Yes |
| Client portal | — | Yes | Yes via the base CLIENT account | — |
| Admin portal | — | — | Active organization membership | Only with an explicit ADMIN membership |
| Organization metadata | — | Active membership only | Active membership only | Active membership only |
| Superadmin portal | — | — | — | Yes |
| Change tenant membership or non-superadmin account status through the API | — | — | — | Explicit platform permission and login within 10 minutes |

The session cookie contains a random opaque value. PostgreSQL stores its SHA-256 digest and a UTC expiry. FastAPI resolves account status and the actual permissions on every request. Next.js uses the backend response for each protected render. Protected responses are uncached. Browser cookie forwarding selects PIJAR cookie names. Cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` with the `__Host-` prefix on HTTPS. Plain HTTP is reserved for `localhost` or `127.0.0.1` development.

Redis transactions expire after ten minutes and are consumed atomically. The callback requires matching browser state, signed issuer/audience/expiry, nonce, and verified email. The provider subject identifies the account. A different subject with an existing email is denied. The authorization code exchange uses S256 PKCE. Google tokens stay in memory during the callback. New logins rotate the previous browser session. Logout invalidates the current session, and `POST /auth/sessions/revoke` invalidates all sessions for the account. Disabling an account or granting elevated access revokes existing sessions. Exact `Origin` validation protects cookie-authenticated writes. Phase 02 rate limits login starts, callbacks and session writes per direct API peer. Through the local web proxy this is a shared limit. Tune trusted ingress and per-client controls before public deployment.

Organization reads are scoped by current account ID, active membership and active organization in the database query. A supplied organization UUID still needs the matching permission. Membership roles accept CLIENT or ADMIN. The application SQL account cannot update `users.role_code` or delete audit records. Audit records contain action, outcome and internal identifiers.

The account page shows `role` as **Role global** and uses server-authorized `portals` for **Hak akses aktif**. Each returned organization shows its own role and **Aktif** membership status. The API includes only active memberships in active organizations. An account with a global CLIENT role and an active ADMIN membership therefore sees organizer access under **Hak akses aktif** and ADMIN under that organization's **Role organisasi**. FastAPI checks the requested portal and organization on each protected request.

The authenticated account menu submits logout through the origin-checked POST endpoint. The superadmin dashboard translates relevant account-level `permissions` from the API into readable task labels. The organization workspace links only to active ADMIN memberships returned for the account. Personal details and additional authorized portals are available through `/profile`.

The single `/login` page redirects after successful Google sign-in. The API loads the new account's global and organization grants using the same rules as the protected portal endpoints. With no usable return path, the API selects `/superadmin`, `/admin`, then `/client`, in that order. An organizer must have an active ADMIN membership in an active organization. An exact `next` for one of the portal paths or `/profile` is used only if the new account can open it. Portal authorization is checked again on the resulting request.

The web navbar checks the session through `GET /api/v1/auth/navigation` when the browser presents a PIJAR cookie. A valid session gets the same default portal as the Google callback. Guests see the home link and **Masuk**. The logo is a GET navigation, while the account menu submits logout through the origin-checked POST endpoint.

The [Phase 02I closure audit](../VALIDATION.md#phase-02i--closure-audit) records the verified role matrix, tenant boundaries and the owner-reported live walkthrough. Primary local database checks use a read-only transaction and report role and membership results without exposing provider subjects, session digests or account email addresses.

### Local operator bootstrap

1. Complete the [Google web client setup](GOOGLE_INTEGRATION.md) and sign into the owner account through PIJAR. Copy the ID shown on `/profile`.
2. From the project root run `docker compose run --rm migrate python -m app.manage bootstrap-superadmin --user-id <owner-uuid>`. Use the verified owner account's identifier. The operation is audited and idempotent for the same account. It stops if another SUPERADMIN exists.
3. Sign in again and open `/superadmin`. Bootstrap revokes the sessions that predate elevation.
4. To provision a local organization, run `docker compose run --rm migrate python -m app.manage create-organization --slug <slug> --name "Organization name"`. To assign a reviewed existing account, run `docker compose run --rm migrate python -m app.manage set-membership --organization-id <org-uuid> --user-id <user-uuid> --role ADMIN --status active`. An ADMIN grant requires a new login. Use `--status disabled` to withdraw the membership.

These commands run under the local migration operator account. The application/API does not expose the bootstrap command. Mobile authentication and secure device storage are planned for Phase 14. Event/photo permissions and retention workflows remain in their roadmap phases.

## Phase 03 event access

FastAPI grants `event:manage` through active ADMIN membership of an active organization. It checks this scope for event, album and invitation changes. Participants with an active redeemed grant can read the published event and its albums. Revoking or expiring an invitation ends access granted by it. SUPERADMIN can read a specific event through a separate invitation or a matching organization ADMIN membership. The slug and resource UUID select metadata but do not grant access. The Phase 04 participant thumbnail endpoint additionally requires a ready photo with explicit participant visibility. Only a managing organization ADMIN may toggle visibility, submit an upload or retry a batch. The photo's audience and current published event grant are rechecked on every preview. A global SUPERADMIN role adds no catalog or photo grant.

## Planned product capabilities

Clients, admins and superadmins sign in through Google OIDC. Unauthenticated guests can access public pages and invitation entry points in the initial release. Separate login from optional Drive authorization. Use verified provider subject as stable account link, not email alone; avoid automatic unsafe account linking. Validate issuer, audience, expiry, signature, nonce/state and PKCE as appropriate. Web sessions use secure HttpOnly SameSite cookies, expiry/revocation and CSRF protection for writes; mobile secure storage and approved native OIDC flow. Require reauth for sensitive admin changes; never trust frontend roles.

| Capability | Guest | Client | Admin | Superadmin |
|---|---|---|---|---|
| Public page/invitation entrance | Yes | Yes | Yes | Yes |
| Redeem invitation | Login required | Scoped | If separately granted | If separately granted |
| Self-photo search & result | No | Permitted event/photo + consent | Only with separate client grant | Only with separate client grant |
| Preview/download | No | Explicit permission | Explicit permission within own org or via separate client grant | Only with separate client grant and photo permission |
| Favorite/photo privacy | No | Own | Own | Own |
| Manage events/albums/upload/jobs | No | No | Own org | System oversight only |
| Manage members and access | No | No | Own org, allowed privileges | Global administration |
| Global account/suspension/health | No | No | No | Yes |
| Audit | No | Own privacy activity as allowed | Own org sanitized | System sanitized |
| Raw vectors/biometric access | No | No | No routine access | No routine access |

Consent and event permissions are evaluated independently from login. Client invited access and admin membership are distinct. Scope every identifier, query, job and URL to subject, tenant, event and an active grant. Invitations are opaque high-entropy tokens stored hashed with expiry, use limits and revocation. Audit actor, action, resource, time and outcome.
