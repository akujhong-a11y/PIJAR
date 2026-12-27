"""Add scoped Google Drive credentials, preview selections and durable import items."""

import os
import re

from alembic import op

revision = "0006_drive_import"
down_revision = "0005_indexing_infrastructure"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE upload_batches DROP CONSTRAINT upload_batches_source_check")
    op.execute("ALTER TABLE upload_batches ADD CONSTRAINT upload_batches_source_check CHECK (source IN ('images','zip','drive'))")
    op.execute("""CREATE TABLE drive_grants (
        org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        generation uuid NOT NULL,
        refresh_ciphertext text NOT NULL,
        PRIMARY KEY (org_id, user_id))""")
    op.execute("""CREATE TABLE drive_imports (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL, event_id uuid NOT NULL, album_id uuid NOT NULL,
        actor_id uuid NOT NULL REFERENCES users(id),
        grant_generation uuid,
        batch_id uuid UNIQUE,
        selection_ids jsonb,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (org_id, event_id, album_id) REFERENCES albums (org_id, event_id, id) ON DELETE CASCADE,
        FOREIGN KEY (org_id, event_id, album_id, batch_id)
            REFERENCES upload_batches (org_id, event_id, album_id, id) ON DELETE CASCADE)""")
    op.execute("CREATE INDEX ix_drive_import_history ON drive_imports (album_id, created_at DESC, id) WHERE batch_id IS NOT NULL")
    op.execute("CREATE INDEX ix_drive_preview_expiry ON drive_imports (expires_at) WHERE batch_id IS NULL")
    op.execute("""CREATE TABLE drive_import_items (
        id uuid PRIMARY KEY,
        import_id uuid NOT NULL REFERENCES drive_imports(id) ON DELETE CASCADE,
        ordinal integer NOT NULL CHECK (ordinal > 0),
        source_id varchar(128) NOT NULL,
        resource_key text,
        source_version varchar(40),
        name varchar(180) NOT NULL,
        mime varchar(16) NOT NULL CHECK (mime IN ('image/jpeg','image/png')),
        byte_size bigint NOT NULL CHECK (byte_size BETWEEN 1 AND 10485760),
        status varchar(12) NOT NULL CHECK (status IN ('preview','queued','ready','duplicate','failed')),
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
        error_code varchar(32),
        retry_at timestamptz,
        retryable boolean NOT NULL DEFAULT false,
        UNIQUE (import_id, source_id),
        UNIQUE (import_id, ordinal))""")
    op.execute("CREATE INDEX ix_drive_pending_items ON drive_import_items (import_id, ordinal) WHERE status = 'queued'")
    app_role = os.environ.get("PIJAR_APP_USER")
    if app_role:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", app_role):
            raise ValueError("Invalid application database role")
        op.execute(f'GRANT SELECT, INSERT, UPDATE, DELETE ON drive_grants, drive_imports, drive_import_items TO "{app_role}"')


def downgrade() -> None:
    op.execute("""DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM upload_batches WHERE source = 'drive' AND status IN ('receiving','queued','running')) THEN
            RAISE EXCEPTION 'Finish active Drive jobs before rollback';
        END IF;
    END $$""")
    op.drop_table("drive_import_items")
    op.drop_table("drive_imports")
    op.drop_table("drive_grants")
    op.execute("UPDATE upload_batches SET source = 'images', retry_until = NULL WHERE source = 'drive'")
    op.execute("ALTER TABLE upload_batches DROP CONSTRAINT upload_batches_source_check")
    op.execute("ALTER TABLE upload_batches ADD CONSTRAINT upload_batches_source_check CHECK (source IN ('images','zip'))")
