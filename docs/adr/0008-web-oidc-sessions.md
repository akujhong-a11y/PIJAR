# ADR 0008 — Web OIDC, sessions and permission scope

Status: Accepted for Phase 02 development | Date: 2026-12-26

FastAPI owns OIDC and authorization. Next.js forwards a fixed set of browser auth endpoints over the existing internal API connection. Google returns to the web origin. Redis holds a short-lived, single-use transaction bound to a browser cookie, with nonce and S256 PKCE. Validate Google signatures with PyJWT and Google's published keys. Match accounts by provider and subject. Reject an email collision rather than linking two identities.

Persist opaque sessions as digests in PostgreSQL. New logins rotate the presented session. Check active accounts, expiry, revocation, and current grants on every authenticated request. Cookies use HttpOnly, SameSite=Lax and Secure on HTTPS. Require the exact configured web origin for mutations. Native mobile exchange remains for Phase 14.

CLIENT and SUPERADMIN are account-level roles. ADMIN is scoped to an active organization membership. Seed permissions in SQL and grant the application database role access to only the columns it needs. The first SUPERADMIN is assigned to an existing verified Google-linked account via an explicit local CLI command. Membership changes and non-superadmin account status changes require current SUPERADMIN permission and a recent login. Audit actions contain internal identifiers and outcomes.

Public pages retain the Phase 01 design. Portal rendering requires a backend grant. Phase 02 adds no event or photo authorization grants, and live Google testing requires the owner's OAuth web client configuration. See [RBAC](../AUTH_RBAC.md) and [Google setup](../GOOGLE_INTEGRATION.md).

The web login uses the configured public origin for its form action. Alternate-host starts return to that origin before the flow cookie is issued. When the callback has no matching flow, the web UI asks the user to start a new attempt. Failure audits use fixed reason categories, while the browser displays concise recovery instructions.

After verified login, FastAPI selects the initial portal using the same account and active-organization grants as protected requests. An authorized, allowlisted return path takes precedence. Otherwise the portal order is superadmin, admin, then client. The web proxy forwards only known internal destinations.

The request-specific navbar uses a read-only authenticated API response with the default portal from the same selector. A document request with no PIJAR cookie can render guest navigation without contacting the API.

### Phase 02H portal layout decision

Each authorized portal renders its own workspace after the existing FastAPI permission check. The platform console shows readable labels for the current platform grants and reuses the existing API readiness check. The organizer workspace uses the active ADMIN grants returned for that account. The participant workspace has horizontal navigation and an editorial empty state. `/profile` remains the place for personal information and account-level details. The shared account menu and authenticated brand link retain their existing session behavior. Future portal links remain in the page inventory until their routes are implemented and authorized.
