# ADR 0006 — Phase 00 audit clarifications

Status: Proposed | Date: 2026-12-26

## Context

The Phase 00 audit found conflicting wording about when to apply photo permissions, where the search experience begins, and when privacy controls are required. The Phase 00 roadmap also requires a validated starter ZIP. The available workspace contains the extracted repository and no starter ZIP.

## Proposed clarification

- Preserve the existing access model. Apply active organization, event, consent and independent photo permissions before similarity ranking. Recheck the result session and permissions before returning results and when serving previews or downloads. Admin and superadmin search requires a separate client grant. Review the behavior of already issued links when access is revoked before accepting Phase 08.
- Align the logical database design with event-scoped deduplication in the Phase 04 gate. Identify an embedding by face, model identifier and model version. Keep the existing design palette and use the measured token contrast to guide text and control boundaries.
- Phase 01 provides Redis infrastructure. Ingestion jobs and their worker are introduced in Phase 04. Phase 05 requires eligible consent for indexing, and Phase 06 requires current consent, query cleanup and a result contract for empty, single and multiple matches. Phase 08 implements the full gallery, detail and delivery flows. Phase 11 verifies and hardens lifecycle controls, including backup and restore reconciliation.

## Packaging criterion resolution (2026-12-26)

At the initial audit, direct ZIP verification was blocked because the archive was absent from the workspace. For this handoff, the user directed the audit to record the starter author's report of pre-handoff integrity testing, re-extraction, file comparison and structural validation as external evidence. The audit accepts that report for the packaging criterion. Codex's direct archive test is NOT RUN. The local structural validator provides separate evidence for the current working tree. The [validation record](../../VALIDATION.md) documents both results.

## Consequences and evidence

The documentation reflects the existing phase scope, technology choices and privilege rules. Physical ACL design, storage delivery and release controls remain decisions for their applicable phases. Local audit evidence and pending approvals are recorded in [PROGRESS.md](../../PROGRESS.md) and [VALIDATION.md](../../VALIDATION.md).
