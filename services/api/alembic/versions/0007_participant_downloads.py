"""Add explicit permission for original photos and short-lived download jobs."""

import os
import re

from alembic import op

revision = "0007_participant_downloads"
down_revision = "0006_drive_import"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE photos ADD COLUMN participant_downloadable boolean NOT NULL DEFAULT false")
    op.execute("ALTER TABLE photos ADD COLUMN download_revision integer NOT NULL DEFAULT 0")
    op.execute("""ALTER TABLE photos ADD CONSTRAINT ck_photo_download_visibility
        CHECK (NOT participant_downloadable OR participant_visible)""")
    op.execute("""CREATE TABLE photo_downloads (
        id uuid PRIMARY KEY,
        owner_id uuid REFERENCES users(id) ON DELETE SET NULL,
        album_id uuid REFERENCES albums(id) ON DELETE SET NULL,
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        invitation_id uuid NOT NULL,
        manifest jsonb NOT NULL CHECK (jsonb_typeof(manifest) = 'object'),
        mode varchar(8) NOT NULL CHECK (mode IN ('original', 'zip')),
        status varchar(12) NOT NULL CHECK (status IN ('queued', 'running', 'ready', 'failed')),
        byte_size bigint NOT NULL CHECK (byte_size > 0),
        progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        error_code varchar(32),
        updated_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL
    )""")
    op.execute("CREATE INDEX ix_photo_downloads_expiry ON photo_downloads (expires_at)")
    op.execute("CREATE INDEX ix_photo_downloads_owner ON photo_downloads (owner_id, created_at)")
    op.execute("CREATE INDEX ix_photo_downloads_album ON photo_downloads (album_id)")
    op.execute("""CREATE INDEX ix_photo_downloads_queue ON photo_downloads (created_at)
        WHERE status = 'queued'""")
    app_role = os.environ.get("PIJAR_APP_USER")
    if app_role:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", app_role):
            raise ValueError("Invalid application database role")
        op.execute(f'GRANT UPDATE (participant_downloadable, download_revision) ON photos TO "{app_role}"')
        op.execute(f'GRANT SELECT, INSERT, DELETE ON photo_downloads TO "{app_role}"')
        op.execute(f"""GRANT UPDATE (status, byte_size, progress, attempts, error_code, updated_at, expires_at)
            ON photo_downloads TO "{app_role}" """)


def downgrade() -> None:
    op.drop_table("photo_downloads")
    op.execute("ALTER TABLE photos DROP COLUMN download_revision")
    op.execute("ALTER TABLE photos DROP COLUMN participant_downloadable")
