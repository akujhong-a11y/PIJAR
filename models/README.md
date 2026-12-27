# AI model artifacts

No model weights included. Read docs/MODEL_LICENSES.md before selecting or downloading artifacts. The manifest has no approved artifacts. Its candidate review records publisher metadata for licensing review only. Add an artifact to the approved list after clearance and explicit owner approval.

Phase 05A validates approved releases through `app.indexing.registry.load_verified_registry`. Each release entry in `artifacts` groups a detector and an embedder. Record the release ID, version, preprocessing ID, embedding dimension, approved status and approval reference. For each file record its role, relative cache path, exact byte size, SHA-256 and rights evidence. Keep the cache outside Git, planned at `D:\pijar-model-cache`, and mount it read-only for Phase 05B. A pending manifest keeps the registry empty. Provider activation is a separate Phase 05B change. [ADR 0011](../docs/adr/0011-model-agnostic-indexing.md)
