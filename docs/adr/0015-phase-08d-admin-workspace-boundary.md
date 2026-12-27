# ADR 0015 — Admin and Superadmin workspace boundary

**Status** Accepted under the owner's Phase 08D instruction, 2026-12-28 WIB.

## Context

Phase 08C is accepted at checkpoint `512fa9b`. The earlier plan included potential participant UI work in 08D. The owner approved Admin and Superadmin presentation and deferred redesign of the participant portal. The Master Blueprint reserves platform management and aggregate operational metrics for Phases 09/10.

## Decision

Share a responsive workspace shell across the existing Admin and Superadmin pages. Use server-authorized profiles and the existing scoped API for events, albums, photos, uploads, Drive imports and invitations. Label counts by their actual context and pagination. Preserve session, tenant, event, photo and invitation contracts. Confirmation dialogs invoke the existing destructive endpoints.

Superadmin shows live API readiness and the current account's assigned permissions. The existing API has selected operator mutations by known UUID, but the browser does not currently proxy these actions and the API has no account or organization directory for the workspace. Do not expose a new management surface in this phase. Individual photo deletion and cancellation of a submitted upload/import job are also outside the current API. Keep their controls out of the workspace.

Client presentation is deferred to 08E approval. The canonical Client Experience requirements and Phase 06 gate for search results remain unchanged.

## Consequences

Each UI action maps to an existing route and capability. A photo preview still reads through the authenticated thumbnail route, and the functional test fixtures are separate from real Google authorization and production data. [API contract](../API_SPEC.md) · [Canonical roadmap](../ROADMAP.md) · [Implementation plan](../PHASE08_IMPLEMENTATION_PLAN.md)
