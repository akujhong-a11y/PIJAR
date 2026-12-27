# ADR 0012 — Dependency-based implementation order

Accepted for roadmap planning on 2026-12-27 WIB. The owner authorized a scheduling adjustment while Phase 05B awaits artifact rights evidence. Execution still requires explicit approval for the next scope.

The canonical phases 00–17 and their acceptance criteria stay in force. A later phase or an independent part of it can be scheduled when its technical and release dependencies permit. Record evidence for each part. A phase with outstanding mandatory criteria remains open. Returning to Phase 05B requires new rights evidence and the applicable artifact approval. The model-agnostic infrastructure continues to fail closed when no approved provider is active.

Recommend Phase 07 first. Drive is a source of image files for the existing Phase 04 ingestion path. Phase 02 supplies authorization and Phase 03 supplies the tenant event and album boundary. The Phase 07 operational result is a validated photo and its import state. Indexing retains a separate lifecycle, version and consent decision. Google sign-in and Drive authorization remain separate under ADR 0004.

Phases 09 and 10 can use real tenant and system data without inference. Prepare independent parts of later phases where useful. Release, security and performance acceptance still depend on the real capabilities covered by their canonical gates. This avoids holding unrelated work while keeping search results, biometric evidence and product sign-off tied to the corresponding implementations. [Dependency matrix](../ROADMAP.md#urutan-implementasi-berdasarkan-dependensi)
