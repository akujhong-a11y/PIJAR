"""Add tenant-scoped events, albums, invitations and participant grants."""

import os
import re

from alembic import op

revision = "0003_event_and_album"
down_revision = "0002_identity_and_rbac"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("INSERT INTO permissions (code) VALUES ('event:manage')")
    op.execute("INSERT INTO role_permissions VALUES ('ADMIN', 'event:manage')")
    op.execute("""CREATE TABLE events (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL REFERENCES organizations(id),
        title varchar(160) NOT NULL CHECK (length(trim(title)) > 0),
        slug varchar(64) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
        description varchar(2000) NOT NULL DEFAULT '',
        status varchar(16) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_events_org_slug UNIQUE (org_id, slug),
        UNIQUE (org_id, id))""")
    op.execute("""CREATE TABLE albums (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        title varchar(160) NOT NULL CHECK (length(trim(title)) > 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (org_id, event_id) REFERENCES events (org_id, id) ON DELETE CASCADE)""")
    op.execute("CREATE INDEX ix_albums_event ON albums (org_id, event_id, id)")
    op.execute("""CREATE TABLE event_invitations (
        id uuid PRIMARY KEY,
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        token_hash varchar(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
        usage_limit integer NOT NULL CHECK (usage_limit BETWEEN 1 AND 100),
        used_count integer NOT NULL DEFAULT 0 CHECK (used_count BETWEEN 0 AND usage_limit),
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
        revoked_at timestamptz,
        FOREIGN KEY (org_id, event_id) REFERENCES events (org_id, id) ON DELETE CASCADE,
        UNIQUE (org_id, event_id, id))""")
    op.execute("""CREATE TABLE gallery_access (
        org_id uuid NOT NULL,
        event_id uuid NOT NULL,
        user_id uuid NOT NULL REFERENCES users(id),
        invitation_id uuid NOT NULL,
        permission varchar(32) NOT NULL DEFAULT 'event:read' CHECK (permission = 'event:read'),
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
        revoked_at timestamptz,
        PRIMARY KEY (event_id, user_id, permission),
        FOREIGN KEY (org_id, event_id, invitation_id)
            REFERENCES event_invitations (org_id, event_id, id) ON DELETE CASCADE)""")
    op.execute("CREATE INDEX ix_gallery_access_user ON gallery_access (user_id, event_id) WHERE revoked_at IS NULL")
    op.execute("CREATE INDEX ix_gallery_access_invitation ON gallery_access (org_id, event_id, invitation_id)")

    app_user = os.environ.get("PIJAR_APP_USER")
    if app_user:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", app_user):
            raise ValueError("Invalid application database role")
        role = f'"{app_user}"'
        op.execute(f"GRANT SELECT, INSERT, DELETE ON events, albums TO {role}")
        op.execute(f"GRANT UPDATE (title, slug, description, status) ON events TO {role}")
        op.execute(f"GRANT UPDATE (title) ON albums TO {role}")
        op.execute(f"GRANT SELECT, INSERT ON event_invitations, gallery_access TO {role}")
        op.execute(f"GRANT UPDATE (used_count, revoked_at) ON event_invitations TO {role}")
        op.execute(f"GRANT UPDATE (invitation_id, expires_at, revoked_at) ON gallery_access TO {role}")


def downgrade() -> None:
    for table in ("gallery_access", "event_invitations", "albums", "events"):
        op.drop_table(table)
    op.execute("DELETE FROM role_permissions WHERE permission_code = 'event:manage'")
    op.execute("DELETE FROM permissions WHERE code = 'event:manage'")
