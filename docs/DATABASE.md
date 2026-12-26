# Database Design

Phase 01 provisions PostgreSQL and applies `0001_enable_pgvector`, which creates the `vector` extension. The migration downgrade drops the extension with `RESTRICT`. The following business schema is a logical proposal for later phases.

PostgreSQL + pgvector. UUID IDs, UTC timestamps, explicit FK, unique constraints, status checks. Tenant-owned entities carry org_id; event-owned entities carry event_id and org_id. Composite FKs enforce parent scope. Use soft deletion only where justified by retention; biometric removal requires actual deletion/reconciliation. Table names are canonical proposals.

| Table | Key fields / relationships |
|---|---|
| users | id, email, display_name, status; unique normalized verified email where appropriate |
| oauth_accounts | user_id → users, provider, provider_subject; unique(provider,subject); encrypted tokens only when needed |
| sessions | user_id, hashed session identifier, expires_at, revoked_at |
| roles | id, name (client/admin/superadmin) |
| permissions | id, code unique |
| role_permissions | role_id, permission_id, composite PK |
| organizations | id, name, status, quota |
| organization_members | org_id, user_id, role_id, status; unique(org_id,user_id) |
| events | org_id, id, title, slug, status, retention_at; unique(org_id,slug) |
| albums | org_id,event_id,id,title |
| photos | org_id,event_id,album_id,id, original_key, thumbnail_key, sha256, dimensions, status |
| photo_faces | org_id,event_id,photo_id,id, bbox, quality, consent eligibility, status |
| face_embeddings | org_id,event_id,face_id,model_id,model_version,vector; unique(face_id,model_id,model_version) |
| upload_batches | org_id,event_id,id, uploader_id, source, status, totals |
| import_jobs | org_id,event_id,batch_id,id, source_type, idempotency_key, state, attempts |
| indexing_jobs | org_id,event_id,photo_id,id, model_id,model_version, state, attempts |
| gallery_access | org_id,event_id,user_id,permission, expiration, revoked_at; unique(event_id,user_id,permission) |
| event_invitations | org_id,event_id, token_hash, expiration, revoked_at, usage_limit |
| search_sessions | org_id,event_id,user_id,id,status, expires_at; no permanent selfie/vector |
| favorites | user_id,photo_id,org_id,event_id; unique(user_id,photo_id) |
| download_logs | user_id,photo_id,event_id,org_id,at,outcome |
| consent_records | org_id,event_id,subject_ref, scope, policy_version, granted_at, revoked_at |
| deletion_requests | org_id,event_id,requester_id,scope,status, timestamps |
| audit_logs | actor_id, org_id nullable for global, action, resource_ref, result, at; sanitized |
| system_settings | key unique, value non-secret, changed_by |
| storage_usage | org_id,event_id,byte_count, calculated_at |

## Relations
Organization 1:N events, event 1:N albums, album 1:N photos, photo 1:N faces, face 1:N versioned embeddings. Users M:N organizations via membership, M:N authorized events via gallery_access. Event 1:N batches, jobs and invitations. Search sessions belong to a user and event. Favoriting/download/logging does not grant access.

## Indexing
B-tree org_id/event_id/status, FK, deduplication by hash scoped to the event, invitation token hash and job state. Use the model manifest for vector dimension and metric. Start with exact cosine and evaluate HNSW/IVFFlat after correctness tests. Define the eligible candidate set by tenant, event, subject consent and independent photo permission before ranking. Evaluate filtered recall for approximate indexes and recheck eligibility before returning results. Match the model identifier, version and dimension for every comparison. Model changes require reindexing. Any RLS adds defense in depth to server-side authorization. Cross-tenant tests are mandatory.

## Pending
Physical schema, deletion cascade policy, storage reconciliation, global-role representation (separate explicit system permission), vector dimension, per-photo ACL representation, retention intervals and indexing strategy finalized at relevant phases.
