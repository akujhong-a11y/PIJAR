# ADR 0014 — Public and authentication work before workspace redesign

**Status** Accepted by the owner's 2026-12-28 WIB Phase 08C instruction.

## Context

The Phase 08A implementation plan originally placed Admin and Superadmin workspace presentation in 08C. The owner approved public and authentication redesign as 08C after the 08B foundation passed. Checkpoint `46a755a` contains that foundation.

## Decision

Use the 08B design system to redesign the landing page, public status, login and recovery states, profile, invitation entry, 404, loading and error. Scope shared chrome changes to presentation. Retain the current authorization decisions, provider flow, invitation semantics and photo visibility. Reuse the documented public editorial illustration. It is synthetic, people-free and excluded from event data and model workflows. [Asset record](../../apps/web/README.md)

Move the proposed workspace refinement to the 08D planning gate, where it can be considered alongside the previously proposed existing participant experience. Explicit approval determines which surfaces are implemented then. Preserve the canonical 18-phase order and Phase 08 acceptance criteria. The candidate-result gallery still requires the Phase 06 contract.

## Alternatives and consequences

Combining both UI efforts would extend this implementation beyond the approved surfaces. Separate acceptance allows public entry, accessibility and auth regression to be verified now, while dashboard workflow redesign retains its own approval gate. [Implementation plan](../PHASE08_IMPLEMENTATION_PLAN.md) · [Canonical roadmap](../ROADMAP.md#phase-08--client-experience)
