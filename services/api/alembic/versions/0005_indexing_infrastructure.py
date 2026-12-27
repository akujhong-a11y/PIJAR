"""Add consent-scoped model-agnostic face indexing infrastructure."""

import os
import re

from alembic import op

revision = "0005_indexing_infrastructure"
down_revision = "0004_photo_ingestion"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE photos ADD CONSTRAINT uq_photos_indexing_scope UNIQUE (org_id, event_id, id)")
    op.execute("""CREATE TABLE consent_records (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL, event_id uuid NOT NULL, photo_id uuid NOT NULL,
        subject_id uuid NOT NULL REFERENCES users(id),
        reviewed_by uuid REFERENCES users(id),
        x integer, y integer, w integer, h integer,
        policy_version varchar(40) NOT NULL,
        granted_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        CHECK ((revoked_at IS NULL AND num_nonnulls(x, y, w, h) = 4
                AND x >= 0 AND y >= 0 AND w > 0 AND h > 0
                AND x::bigint + w <= 10000 AND y::bigint + h <= 10000)
            OR (revoked_at IS NOT NULL AND num_nonnulls(x, y, w, h) = 0)),
        CHECK (expires_at > granted_at),
        CHECK (reviewed_by IS NULL OR reviewed_by <> subject_id),
        FOREIGN KEY (org_id, event_id, photo_id) REFERENCES photos (org_id, event_id, id) ON DELETE CASCADE,
        UNIQUE (org_id, event_id, photo_id, id))""")
    op.execute("CREATE UNIQUE INDEX ix_consent_active_subject ON consent_records (photo_id, subject_id) WHERE revoked_at IS NULL")
    op.execute("CREATE INDEX ix_consent_due ON consent_records (expires_at, id) WHERE revoked_at IS NULL")
    op.execute("""CREATE TABLE indexing_jobs (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL, event_id uuid NOT NULL, photo_id uuid NOT NULL, consent_id uuid NOT NULL,
        model_id varchar(80) NOT NULL, model_version varchar(80) NOT NULL,
        model_fingerprint varchar(64) NOT NULL CHECK (model_fingerprint ~ '^[0-9a-f]{64}$'),
        dimension integer NOT NULL CHECK (dimension BETWEEN 1 AND 16000),
        state varchar(12) NOT NULL CHECK (state IN ('queued','running','succeeded','skipped','failed','blocked','cancelled')),
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
        lease_id uuid, lease_until timestamptz,
        retryable boolean NOT NULL DEFAULT false,
        failure varchar(32),
        created_at timestamptz NOT NULL DEFAULT now(),
        CHECK ((state = 'running') = (lease_id IS NOT NULL AND lease_until IS NOT NULL)),
        CHECK (state = 'running' OR (lease_id IS NULL AND lease_until IS NULL)),
        CHECK (NOT retryable OR state = 'failed'),
        FOREIGN KEY (org_id, event_id, photo_id, consent_id)
            REFERENCES consent_records (org_id, event_id, photo_id, id) ON DELETE CASCADE,
        UNIQUE (consent_id, model_id, model_version),
        UNIQUE (org_id, event_id, photo_id, consent_id, id, model_id, model_version, dimension))""")
    op.execute("CREATE INDEX ix_indexing_jobs_work ON indexing_jobs (created_at, id) WHERE state IN ('queued','running')")
    op.execute("CREATE INDEX ix_indexing_jobs_photo ON indexing_jobs (org_id, event_id, photo_id, created_at DESC)")
    op.execute("""CREATE TABLE photo_faces (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL, event_id uuid NOT NULL, photo_id uuid NOT NULL, consent_id uuid NOT NULL,
        job_id uuid NOT NULL UNIQUE,
        model_id varchar(80) NOT NULL, model_version varchar(80) NOT NULL, dimension integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (org_id, event_id, photo_id, consent_id, job_id, model_id, model_version, dimension)
            REFERENCES indexing_jobs (org_id, event_id, photo_id, consent_id, id, model_id, model_version, dimension)
            ON DELETE CASCADE,
        UNIQUE (org_id, event_id, id, model_id, model_version, dimension))""")
    op.execute("CREATE INDEX ix_photo_faces_consent ON photo_faces (consent_id)")
    op.execute("""CREATE TABLE face_embeddings (
        face_id uuid PRIMARY KEY,
        org_id uuid NOT NULL, event_id uuid NOT NULL,
        model_id varchar(80) NOT NULL, model_version varchar(80) NOT NULL, dimension integer NOT NULL,
        embedding vector NOT NULL CHECK (vector_dims(embedding) = dimension),
        FOREIGN KEY (org_id, event_id, face_id, model_id, model_version, dimension)
            REFERENCES photo_faces (org_id, event_id, id, model_id, model_version, dimension) ON DELETE CASCADE)""")
    role = os.environ.get("PIJAR_APP_USER")
    if role:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", role):
            raise ValueError("Invalid application database role")
        op.execute(f'GRANT SELECT, INSERT ON consent_records, indexing_jobs TO "{role}"')
        op.execute(f'GRANT UPDATE (reviewed_by, revoked_at, x, y, w, h) ON consent_records TO "{role}"')
        op.execute(f'GRANT UPDATE (state, attempts, lease_id, lease_until, retryable, failure) ON indexing_jobs TO "{role}"')
        op.execute(f'GRANT SELECT, INSERT, DELETE ON photo_faces TO "{role}"')
        op.execute(f'GRANT INSERT ON face_embeddings TO "{role}"')


def downgrade() -> None:
    for table in ("face_embeddings", "photo_faces", "indexing_jobs", "consent_records"):
        op.drop_table(table)
    op.drop_constraint("uq_photos_indexing_scope", "photos", type_="unique")
