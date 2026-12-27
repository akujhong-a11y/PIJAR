# Privacy and Biometric Data Plan

Planning only; not legal advice or a finding of compliance. Obtain qualified review for applicable Indonesian and other privacy requirements, including biometric processing, consent/legal basis, children, notices, controller/processor responsibilities, retention and data rights, before real event processing. Production use is gated on that review.

## Data lifecycle
- Event organizer confirms authority to upload and process images; document participant consent/appropriate basis and distinguish regular gallery from biometric indexing. Do not index unapproved subjects; supply opt-out/non-biometric access pathway.
- Client authenticates, accesses permitted event and gives clear informed consent for submitting their own selfie. Explain purpose, limitations, expected retention and deletion.
- Query image/vector transient only; remove after completion/error or expiry. Never reuse for training, cross-event profiling, marketing or identity verification.
- Originals, thumbnails, face records and embeddings private with scoped access, encryption in transit/at rest, least-privilege service credentials and no raw vectors in logs.
- Search results are candidates, not definitive identity; independent authorization per photo. Avoid surfacing unrelated lookalikes and require review for ambiguity.
- Provide request workflows for access, correction, deletion and revocation. Deny new results and URL issuance after revocation, expire affected sessions, and remove derivatives and index entries as applicable. Verify how already issued URLs become unusable in Phase 08. A direct signed URL can remain usable until expiry if delivery has no revocation mechanism. Define the required revocation timing before choosing the delivery mechanism. Backups expire under a documented schedule and restored data is reconciled against deletions.

Consent eligibility is required when indexing starts in Phase 05. Phase 06 requires active consent and query cleanup. Phase 11 hardens and verifies lifecycle controls across services, including backup and restore reconciliation.

## Phase 05A consent controls

The participant confirms their own region in a shared photo under a versioned policy and an active event grant. An independent organization Admin reviews the region. Gallery access and upload attestation do not supply biometric consent. The development implementation expires consent within 30 days. It erases the region, faces and embeddings on withdrawal and retires expired or ineligible grants through a bounded worker sweep. A limited consent decision record remains for audit. Raw crops and embeddings are excluded from HTTP responses, queue messages and logs. The runtime has no active provider. Real use requires approved notice, retention and rights review. [ADR 0011](adr/0011-model-agnostic-indexing.md)

## Phase 08E gallery and original downloads

The Client gallery serves only shared thumbnails under the current event grant. Original downloads require an explicit per-photo permission. Before granting it, an organization Admin confirms authority to share the original file and its embedded metadata, which can include GPS location. Original bytes are preserved. No private photo is repurposed as an event cover. PIJAR checks the session, invitation, visibility and current permission for each file request. Revocation blocks later requests for existing ZIPs. An already delivered download remains on the recipient's device. ZIPs are private, short-lived and reaped by the worker. [ADR 0016](adr/0016-phase-08e-client-gallery-and-download-gate.md)

## Retention decision register
Query data: delete on completion; proposed cleanup SLA ≤24h for failed jobs pending review. Results: short-lived session, proposed 30min pending UX/security validation. Event originals and embedding: event contract and consent, proposed configurable retention, no indefinite default; define precise policy before pilot. Audit logs: limited sanitized metadata, defined period before production. Backups: encrypted, limited retention and test restore/deletion reconciliation. The 30-day development consent interval above is implemented. The pilot intervals remain proposals. No public link equals consent. Incidents: isolate, preserve sanitized evidence, assess obligations with qualified reviewer, notify where required.
