# AI Pipeline

## Objective and boundaries
Search for relevant candidate images within an explicitly authorized, consented event collection using the client's own submitted selfie. Similarity reflects visual closeness, not guaranteed identity, authentication or photo entitlement. No global identification, cross-event tracking, arbitrary third-party face queries or public face index.

## Indexing
1. Check admin authorization, collection permission and eligible subject consent before indexing. Exclude images/subjects that lack required permission; flag uncertain eligibility for review.
2. Decode validated images, normalize EXIF orientation, color and input size; preserve originals privately; derive thumbnail separately.
3. Licensed detector (SCRFD-compatible candidate) detects faces and landmarks; reject too-small/blurry/occluded faces per validated quality policy.
4. Align/crop eligible faces; embedding model (ArcFace-compatible candidate) produces normalized vector using the chosen artifact's documented preprocessing.
5. Store one row per eligible face with matching model version, vector dimension and event scope in PostgreSQL/pgvector. Handle zero/multiple faces and partial failures. No retained crops unless justified and consented.
6. Reindex when artifact/preprocessing changes; prevent mismatched versions. Worker must be idempotent and record non-sensitive counts/durations.

## Phase 05A implementation

The infrastructure accepts independent detector and embedder providers and stores variable-length normalized pgvector embeddings according to the release contract. The registry requires explicit release approval, checkpoint rights references, relative cache paths, exact byte sizes and SHA-256 checks on both artifacts. Runtime provider registration is empty until approved adapters are integrated. The application has no environment toggle for synthetic providers.

A participant selects their own face region on an authorized shared photo. An independent scoped Admin reviews the region before it may be queued. The worker checks a current grant, photo visibility, consent and release compatibility before reading the private object. It verifies the image hash and bounds, applies EXIF orientation and supplies only the approved crop to the detector. Zero detections and ambiguous crops are skipped. Multiple independently reviewed regions can produce multiple rows from one photo. Each tick handles one region using PostgreSQL leases and a Celery worker at concurrency one. A second eligibility check is required before persisting the face and vector. Withdrawal erases regions and derived data. [ADR 0011](adr/0011-model-agnostic-indexing.md)

## Phase 05B and 05C verification gates

The [05A audit](../VALIDATION.md#phase-05a--model-agnostic-infrastructure) records infrastructure tests under synthetic providers. Actual provider integration remains gated on the [commercial artifact decision](MODEL_LICENSES.md#commercial-artifact-decision). After artifact approval:

1. Verify the downloaded bytes and read-only cache mount outside Git. Start with CPU, concurrency 1 and one image per batch. Record cold start, per-image p50/p95 and peak worker memory. Test GPU inference separately when the compatible libraries are present.
2. Use synthetic fixtures to verify no-face, one-face, multi-face, quality rejection, partial failure and safe repeat and retry. Record which checks exercise model output and which use pipeline fixtures.
3. Verify that upload attestation does not grant biometric indexing permission. Check consent eligibility before processing and before vector writes, including when rights are revoked mid-job. Verify tenant and event isolation, index version separation and expiry cleanup.
4. Use only a separate consented test event for accuracy checks on real faces. Record model version, preprocessing, consent scope and retention. Confirm no Phase 04 production photos are indexed by the trial.

The [alternative review](MODEL_LICENSES.md#phase-05b-alternative-model-resolution) records the conditional OpenVINO option and its remaining provenance gate. The storage contract accepts the listed 128-, 256- and 512-dimensional outputs with model-version isolation. OpenVINO IR would require approval to validate multiple files per provider and the separate alignment model. No provider selection or runtime change has been approved.

### Conditional SCRFD and SFace adapter

Use the Metrika SCRFD-1G publisher's documented 640 by 640 input and normalization metadata as the detector baseline. Verify letterboxing, coordinate mapping and availability and order of five landmarks against the exact artifact before pairing. The OpenCV SFace reference aligns five landmarks to a 112 by 112 crop and returns 128 features. Verify the exact graph contract before storing normalized finite embeddings. A local pgvector `vector(128)` accepted a synthetic vector in a read-only probe. Preserve artifact hash, input preprocessing version, tenant and event scope. FP32 and INT8 require separate model versions and a CPU comparison before any migration. Adopting SFace instead of the planned ArcFace-family embedder requires an explicit decision. [Commercial artifact decision](MODEL_LICENSES.md#commercial-artifact-decision)

## Search
Require an authenticated user with an active scoped client grant, current consent and an active event. Validate image size/type; require exactly one usable face (reject group selfie); apply the same preprocessing and model version. Filter to consent-eligible and independently accessible photos in the authorized tenant and event before ranking. Baseline exact cosine similarity; later benchmark approximate index with authorization filter. Aggregate best admissible score per photo, deduplicate. Threshold chosen on validation data, not a fixed universal number. Empty, poor-quality, ambiguous or no eligible results give guidance to retry; do not broaden access or automatically show unrelated lookalikes. Phase 06 provides the outcomes for Phase 08 navigation to photo detail or results gallery. Results session expires and is tied to its owner. Recheck current access before returning results and at every preview/download. Delete the query selfie and embedding after completion or error, with expiry cleanup for interrupted work.

## Evaluation and performance
Measure precision, recall, F1, FMR, FNMR, ranking recall@K, indexing duration, search p50/p95, memory/CPU. Use consented positive/negative samples, challenging lookalikes, diverse lighting/poses and separate calibration/test groups. Report sample size and failure strata; do not claim accuracy without actual results. Initial target: search <=3 s end-to-end at 10,000 embeddings on documented hardware; CPU baseline before GPU. No model or dataset supplied; no results yet.
