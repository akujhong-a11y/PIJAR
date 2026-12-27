"""Add scoped photo ingestion and its private-object cleanup queue."""

import os
import re

from alembic import op

revision = "0004_photo_ingestion"
down_revision = "0003_event_and_album"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE albums ADD CONSTRAINT uq_albums_scope UNIQUE (org_id, event_id, id)")
    op.execute("""CREATE TABLE upload_batches (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        album_id uuid NOT NULL,
        uploader_id uuid NOT NULL REFERENCES users (id),
        client_key uuid NOT NULL,
        fingerprint varchar(64) NOT NULL,
        source varchar(8) NOT NULL CHECK (source IN ('images', 'zip')),
        stage_prefix varchar(200) NOT NULL,
        file_types jsonb NOT NULL,
        byte_size bigint NOT NULL CHECK (byte_size > 0),
        participant_visible boolean NOT NULL,
        status varchar(12) NOT NULL CHECK (status IN ('receiving','queued','running','succeeded','partial','failed')),
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
        total integer NOT NULL DEFAULT 0,
        ready integer NOT NULL DEFAULT 0,
        duplicates integer NOT NULL DEFAULT 0,
        rejected integer NOT NULL DEFAULT 0,
        error_code varchar(32),
        retry_until timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CHECK (total >= 0 AND ready >= 0 AND duplicates >= 0 AND rejected >= 0 AND ready + duplicates + rejected <= total),
        FOREIGN KEY (org_id, event_id, album_id) REFERENCES albums (org_id, event_id, id) ON DELETE CASCADE,
        UNIQUE (album_id, uploader_id, client_key),
        UNIQUE (org_id, event_id, album_id, id))""")
    op.execute("CREATE INDEX ix_upload_batches_album ON upload_batches (org_id, event_id, album_id, id)")
    op.execute("CREATE INDEX ix_upload_batches_work ON upload_batches (status, updated_at) WHERE status IN ('receiving','queued','running')")
    op.execute("CREATE INDEX ix_upload_batches_retry ON upload_batches (retry_until) WHERE retry_until IS NOT NULL")
    op.execute("""CREATE TABLE photos (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        album_id uuid NOT NULL,
        batch_id uuid NOT NULL,
        ordinal integer NOT NULL CHECK (ordinal > 0),
        sha256 varchar(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
        width integer NOT NULL CHECK (width > 0),
        height integer NOT NULL CHECK (height > 0),
        byte_size bigint NOT NULL CHECK (byte_size > 0),
        mime varchar(16) NOT NULL CHECK (mime IN ('image/jpeg','image/png')),
        object_prefix varchar(220) NOT NULL,
        participant_visible boolean NOT NULL,
        status varchar(12) NOT NULL CHECK (status IN ('processing','ready')),
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (org_id, event_id, album_id, batch_id)
            REFERENCES upload_batches (org_id, event_id, album_id, id) ON DELETE CASCADE,
        UNIQUE (event_id, sha256))""")
    op.execute("CREATE INDEX ix_photos_album ON photos (org_id, event_id, album_id, id)")
    op.execute("""CREATE TABLE photo_object_cleanup (
        prefix varchar(220) PRIMARY KEY,
        next_at timestamptz NOT NULL DEFAULT now()
    )""")
    op.execute("CREATE INDEX ix_photo_object_cleanup_due ON photo_object_cleanup (next_at)")
    op.execute("""CREATE FUNCTION queue_photo_object_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_TABLE_NAME = 'photos' THEN
                INSERT INTO photo_object_cleanup (prefix) VALUES (OLD.object_prefix) ON CONFLICT DO NOTHING;
            ELSE
                INSERT INTO photo_object_cleanup (prefix) VALUES (OLD.stage_prefix) ON CONFLICT DO NOTHING;
            END IF;
            RETURN OLD;
        END
        $$""")
    op.execute("""CREATE TRIGGER remove_photo_objects AFTER DELETE ON photos
        FOR EACH ROW EXECUTE FUNCTION queue_photo_object_cleanup()""")
    op.execute("""CREATE TRIGGER remove_staged_objects AFTER DELETE ON upload_batches
        FOR EACH ROW EXECUTE FUNCTION queue_photo_object_cleanup()""")

    app_user = os.environ.get("PIJAR_APP_USER")
    if app_user:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", app_user):
            raise ValueError("Invalid application database role")
        role = f'"{app_user}"'
        op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON photo_object_cleanup TO {role}")
        op.execute(f"GRANT SELECT, INSERT ON upload_batches TO {role}")
        op.execute(f"""GRANT UPDATE (status, attempts, total, ready, duplicates, rejected, error_code,
            retry_until, updated_at) ON upload_batches TO {role}""")
        op.execute(f"GRANT SELECT, INSERT, DELETE ON photos TO {role}")
        op.execute(f"GRANT UPDATE (status, participant_visible) ON photos TO {role}")


def downgrade() -> None:
    op.drop_table("photos")
    op.drop_table("upload_batches")
    op.execute("DROP FUNCTION queue_photo_object_cleanup()")
    op.drop_table("photo_object_cleanup")
    op.drop_constraint("uq_albums_scope", "albums", type_="unique")
