# Database Design

Phase 01 applies `0001_enable_pgvector`. Phase 02 adds `0002_identity_and_rbac`, creating `users`, `oauth_accounts`, `sessions`, `roles`, `permissions`, `role_permissions`, `organizations`, `organization_members` and `audit_logs`. Role and permission codes are string keys. Other Phase 02 entities use UUIDs or composite keys. The Google account link uses a unique provider/subject pair, with at most one Google link per account. Sessions have unique digests, UTC expiry and revocation, and indexes for user and expiry. Memberships require valid account, organization and role references. The application role receives column-scoped grants, configured using `PIJAR_APP_USER` in the migration service. It cannot change global roles or delete audit rows.

Phase 02 downgrade removes its identity tables and leaves pgvector installed. Use this downgrade only on disposable databases. Use a reviewed backup and recovery procedure before considering a downgrade on any database with user records.

Phase 03 revision `0003_event_and_album` adds `events`, `albums`, `event_invitations` and `gallery_access` plus `event:manage` on the scoped ADMIN role. Events enforce a unique tenant/slug pair, title and status checks. Composite foreign keys preserve the same organization and event through albums, invitations and grants. Invitation digests are unique. Usage counts are bounded, and an active event grant is identified by event, account and permission. Active grant and event-child indexes support scoped reads. Application grants permit catalog CRUD and limited updates to invitation and access fields.

Deleting an event removes its Phase 03 children. A Phase 03 downgrade drops the four tables and its permission while preserving Phase 02 identities and memberships. Test downgrade on a disposable database. Retention configuration and photo-level grants remain in their roadmap phases.

PostgreSQL + pgvector. UUID IDs, UTC timestamps, explicit FK, unique constraints, status checks. Tenant-owned entities carry org_id; event-owned entities carry event_id and org_id. Composite FKs enforce parent scope. Use soft deletion only where justified by retention; biometric removal requires actual deletion/reconciliation. Table names are canonical proposals.

| Table | Key fields / relationships |
|---|---|
| users | id, normalized verified email, display_name, role_code (CLIENT/SUPERADMIN), status, created_at |
| oauth_accounts | user_id → users, provider, provider_subject, created_at. No stored provider tokens for login. |
| sessions | id, user_id, token_digest, created_at, expires_at, revoked_at |
| roles | code (CLIENT/ADMIN/SUPERADMIN) |
| permissions | code |
| role_permissions | role_code, permission_code, composite PK |
| organizations | id, slug, name, status, created_at. Quotas are planned. |
| organization_members | org_id, user_id, role_code (CLIENT/ADMIN), status and created_at with composite identity |
| events | org_id, id, title, slug, description, status, created_at; unique(org_id,slug) |
| albums | org_id,event_id,id,title |
| photos | org_id,event_id,album_id,id, original_key, thumbnail_key, sha256, dimensions, status |
| photo_faces | org_id,event_id,photo_id,id, bbox, quality, consent eligibility, status |
| face_embeddings | org_id,event_id,face_id,model_id,model_version,vector; unique(face_id,model_id,model_version) |
| upload_batches | org_id,event_id,id, uploader_id, source, status, totals |
| import_jobs | org_id,event_id,batch_id,id, source_type, idempotency_key, state, attempts |
| indexing_jobs | org_id,event_id,photo_id,id, model_id,model_version, state, attempts |
| gallery_access | org_id,event_id,user_id,invitation_id,permission, expires_at, revoked_at; unique(event_id,user_id,permission) |
| event_invitations | org_id,event_id,id,token_hash,expires_at,revoked_at,usage_limit,used_count |
| search_sessions | org_id,event_id,user_id,id,status, expires_at; no permanent selfie/vector |
| favorites | user_id,photo_id,org_id,event_id; unique(user_id,photo_id) |
| download_logs | user_id,photo_id,event_id,org_id,at,outcome |
| consent_records | org_id,event_id,subject_ref, scope, policy_version, granted_at, revoked_at |
| deletion_requests | org_id,event_id,requester_id,scope,status, timestamps |
| audit_logs | id, actor_id, subject_id, org_id, action, outcome, reason, request_id, created_at |
| system_settings | key unique, value non-secret, changed_by |
| storage_usage | org_id,event_id,byte_count, calculated_at |

## Implemented in Phase 04

Alembic `0004_photo_ingestion` adds `upload_batches`, `photos` and `photo_object_cleanup`. An album's organization and event form a composite reference for batches. Photos reference the batch's organization, event and album together. An event-wide unique constraint on `(event_id, sha256)` prevents duplicate originals across albums while preserving the first placement. Indexes support album pagination, the active work queue and staged cleanup. File names, raw images and EXIF fields are omitted from logs and metadata responses.

PostgreSQL records progress and retry eligibility. Private object keys are scoped by environment, organization and event. Deleting a terminal batch through its album or event queues object cleanup. Active ingestion blocks album or event deletion until the batch reaches a terminal state. The forward migration is additive. Run downgrade only on a disposable database. Downgrade removes Phase 04 tables without cleaning up object storage.

## Implemented in Phase 05A

Alembic `0005_indexing_infrastructure` preserves the Phase 04 tables and adds `consent_records`, `indexing_jobs`, `photo_faces` and `face_embeddings`. Composite foreign keys carry the same organization, event and photo through consent, jobs and faces, then carry the same event and model version into the embedding row.

Consent is unique per participant and photo while active. Withdrawal erases the region and cascades deletion from derived faces to embeddings while preserving the consent decision and cancelled job records. The worker checks event access and photo sharing before processing and again before persistence. The durable queue leases one region per tick and uses a unique consent, model ID and model version key.

`face_embeddings.embedding` is a pgvector `vector` with a constraint comparing `vector_dims` to the release dimension. A face row belongs to one consent and one model-version job. New model versions create a parallel derived row. The application role may insert vectors and has no vector SELECT privilege. Downgrade removes indexing tables and constraints, so test rollback only on a disposable database. [ADR 0011](adr/0011-model-agnostic-indexing.md)

## Implemented in Phase 07

`0006_drive_import` adds `drive_grants`, `drive_imports` and `drive_import_items`. A grant is scoped by user and organization and stores encrypted refresh credentials plus a generation ID. A preview and its immutable selection belong to the actor and destination album. The composite foreign key preserves organization/event/album scope. Import items hold file metadata, encrypted resource keys, attempts and sanitized failure codes. An import uses a Phase 04 batch with source `drive`, shares event-scoped deduplication, and stores processed photos in the existing table. The downgrade requires active Drive imports to be completed first and preserves finished photos and batches as legacy image records. [ADR 0013](adr/0013-google-drive-import.md)

## Implemented in Phase 08E

Alembic `0007_participant_downloads` adds `photos.participant_downloadable` (false for existing and new rows), `download_revision`, and a check that only shared photos can be downloadable. It preserves accounts, memberships, albums, photos and object references. `photo_downloads` stores the owner, album, event, organization, invitation ID, immutable per-photo revision manifest, mode, state, progress, expiry and retry count. References to a deleted owner or album are set to null so the worker can still remove temporary archives. Indexes cover owners, albums, expiry and the queue. The application database role can update the permitted job state fields and photo permission revision. Migration rollback removes download-specific schema and permissions. Test rollback on the disposable database and let any existing temporary archives expire before a production rollback.

## Relations
Organization 1:N events, event 1:N albums, album 1:N photos, photo 1:N faces, face 1:N versioned embeddings. Users M:N organizations via membership, M:N authorized events via gallery_access. Event 1:N batches, jobs and invitations. Search sessions belong to a user and event. Favoriting/download/logging does not grant access.

## Indexing
B-tree org_id/event_id/status, FK, deduplication by hash scoped to the event, invitation token hash and job state. Use the model manifest for vector dimension and metric. Start with exact cosine and evaluate HNSW/IVFFlat after correctness tests. Define the eligible candidate set by tenant, event, subject consent and independent photo permission before ranking. Evaluate filtered recall for approximate indexes and recheck eligibility before returning results. Match the model identifier, version and dimension for every comparison. Model changes require reindexing. Any RLS adds defense in depth to server-side authorization. Cross-tenant tests are mandatory.

## Pending
Business schema, deletion cascade policy, storage reconciliation, vector dimension, per-photo ACL representation, retention intervals and indexing strategy are finalized in their relevant phases.
