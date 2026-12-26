# AI Pipeline (planned)

## Objective and boundaries
Search for relevant candidate images within an explicitly authorized, consented event collection using the client's own submitted selfie. Similarity reflects visual closeness, not guaranteed identity, authentication or photo entitlement. No global identification, cross-event tracking, arbitrary third-party face queries or public face index.

## Indexing
1. Check admin authorization, collection permission and eligible subject consent before indexing. Exclude images/subjects that lack required permission; flag uncertain eligibility for review.
2. Decode validated images, normalize EXIF orientation, color and input size; preserve originals privately; derive thumbnail separately.
3. Licensed detector (SCRFD-compatible candidate) detects faces and landmarks; reject too-small/blurry/occluded faces per validated quality policy.
4. Align/crop eligible faces; embedding model (ArcFace-compatible candidate) produces normalized vector using the chosen artifact's documented preprocessing.
5. Store one row per eligible face with matching model version, vector dimension and event scope in PostgreSQL/pgvector. Handle zero/multiple faces and partial failures. No retained crops unless justified and consented.
6. Reindex when artifact/preprocessing changes; prevent mismatched versions. Worker must be idempotent and record non-sensitive counts/durations.

## Search
Require an authenticated user with an active scoped client grant, current consent and an active event. Validate image size/type; require exactly one usable face (reject group selfie); apply the same preprocessing and model version. Filter to consent-eligible and independently accessible photos in the authorized tenant and event before ranking. Baseline exact cosine similarity; later benchmark approximate index with authorization filter. Aggregate best admissible score per photo, deduplicate. Threshold chosen on validation data, not a fixed universal number. Empty, poor-quality, ambiguous or no eligible results give guidance to retry; do not broaden access or automatically show unrelated lookalikes. Phase 06 provides the outcomes for Phase 08 navigation to photo detail or results gallery. Results session expires and is tied to its owner. Recheck current access before returning results and at every preview/download. Delete the query selfie and embedding after completion or error, with expiry cleanup for interrupted work.

## Evaluation and performance
Measure precision, recall, F1, FMR, FNMR, ranking recall@K, indexing duration, search p50/p95, memory/CPU. Use consented positive/negative samples, challenging lookalikes, diverse lighting/poses and separate calibration/test groups. Report sample size and failure strata; do not claim accuracy without actual results. Initial target: search <=3 s end-to-end at 10,000 embeddings on documented hardware; CPU baseline before GPU. No model or dataset supplied; no results yet.
