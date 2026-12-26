# Authentication and Authorization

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

Identity authentication is not consent or event permission. Store role grants server-side, deny by default. Client invited access and admin membership are distinct. A new Google account is client by default; admin/superadmin only explicitly provisioned by trusted operator (initial bootstrap mechanism to design Phase 02). Scope every identifier, query, job and URL to subject/tenant/event and active grant. Invitations are opaque high-entropy tokens stored hashed, limited expiry/use, revocable. An invitation link or QR does not itself authorize every image. No privilege escalation by client-provided role or organization ID. Audit actor/action/resource/time/outcome without secrets.
