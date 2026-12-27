# ADR 0009 — Tenant-scoped event access

Status: Accepted for the authorized Phase 03 implementation.

ROADMAP defines event and album CRUD, invitations and event access. PRD FR-02 specifies link and QR delivery for the same invitation. The public invitation entry in the page inventory uses a token path. Use a fragment on `/invite` so the token stays out of request URLs, referrers and OAuth return parameters. Keep it in the same browser tab through sign-in and send it only in the protected redemption request body. The QR encodes the same link and is generated locally.

The web loads the pinned `qrcode` package only when presenting the QR. [Upstream API and license](https://github.com/soldair/node-qrcode)

Events use draft, published and archived states. Only published events accept invitation redemption or appear to invited participants. An archived event can be republished by its organization administrator. Each event's slug is tenant-unique metadata. A UUID selects an event or album and the backend still checks its scope. API list queries are bounded and paginated.

Active ADMIN membership in an active organization permits management in that organization. A direct, active event grant permits participant reads for that event and its albums. Platform SUPERADMIN adds no event grant. A separate organization membership or redeemed invitation is evaluated under the same scope checks.

Invitations use opaque random tokens, SHA-256 digests, a bounded lifetime and a bounded redemption count. The grant expires with its invitation. Revoking the source invitation removes access derived from it. Repeating a valid redemption with an active grant does not consume another use. Serialization on the event row protects invitation writes, redemption and event-state changes. Event deletion removes its Phase 03 child rows in one transaction. The UI asks for confirmation before deletion. Audit entries use resource IDs and omit invitation tokens and personal metadata.

Alembic adds Phase 03 tables after `0002_identity_and_rbac`. Downgrade is for disposable databases or explicitly approved recovery. It removes Phase 03 data and leaves Phase 02 identity and memberships in place. Test fixtures exercise this boundary before local manual acceptance.
