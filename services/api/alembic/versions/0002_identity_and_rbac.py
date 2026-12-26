"""Add Phase 02 identity, session, permission and audit tables."""

import os
import re

from alembic import op

revision = "0002_identity_and_rbac"
down_revision = "0001_enable_pgvector"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE TABLE roles (code varchar(16) PRIMARY KEY)")
    op.execute("CREATE TABLE permissions (code varchar(64) PRIMARY KEY)")
    op.execute("""CREATE TABLE role_permissions (
        role_code varchar(16) REFERENCES roles(code),
        permission_code varchar(64) REFERENCES permissions(code),
        PRIMARY KEY (role_code, permission_code))""")
    op.execute("""INSERT INTO roles VALUES ('CLIENT'), ('ADMIN'), ('SUPERADMIN')""")
    op.execute("""INSERT INTO permissions VALUES ('profile:read'), ('portal:client'),
        ('portal:admin'), ('portal:superadmin'), ('organization:read'),
        ('platform:roles:manage'), ('platform:accounts:manage')""")
    op.execute("""INSERT INTO role_permissions VALUES
        ('CLIENT', 'profile:read'), ('CLIENT', 'portal:client'),
        ('CLIENT', 'organization:read'), ('ADMIN', 'portal:admin'),
        ('ADMIN', 'organization:read'), ('SUPERADMIN', 'profile:read'),
        ('SUPERADMIN', 'portal:superadmin'), ('SUPERADMIN', 'platform:roles:manage'),
        ('SUPERADMIN', 'platform:accounts:manage')""")
    op.execute("""CREATE TABLE users (
        id uuid PRIMARY KEY,
        email varchar(320) NOT NULL UNIQUE CHECK (email = lower(email)),
        display_name varchar(160) NOT NULL,
        role_code varchar(16) NOT NULL DEFAULT 'CLIENT' REFERENCES roles(code)
            CHECK (role_code IN ('CLIENT', 'SUPERADMIN')),
        status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        created_at timestamptz NOT NULL DEFAULT now())""")
    op.execute("""CREATE TABLE oauth_accounts (
        user_id uuid NOT NULL REFERENCES users(id),
        provider varchar(32) NOT NULL,
        provider_subject varchar(255) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (provider, provider_subject), UNIQUE (user_id, provider))""")
    op.execute("""CREATE TABLE sessions (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id),
        token_digest varchar(64) NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
        revoked_at timestamptz)""")
    op.execute("CREATE INDEX ix_sessions_user ON sessions (user_id) WHERE revoked_at IS NULL")
    op.execute("CREATE INDEX ix_sessions_expires_at ON sessions (expires_at)")
    op.execute("""CREATE TABLE organizations (
        id uuid PRIMARY KEY,
        slug varchar(64) NOT NULL UNIQUE,
        name varchar(160) NOT NULL,
        status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        created_at timestamptz NOT NULL DEFAULT now())""")
    op.execute("""CREATE TABLE organization_members (
        org_id uuid REFERENCES organizations(id),
        user_id uuid REFERENCES users(id),
        role_code varchar(16) NOT NULL REFERENCES roles(code) CHECK (role_code IN ('CLIENT', 'ADMIN')),
        status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (org_id, user_id))""")
    op.execute("CREATE INDEX ix_organization_members_user ON organization_members (user_id, status)")
    op.execute("""CREATE TABLE audit_logs (
        id uuid PRIMARY KEY,
        actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
        subject_id uuid REFERENCES users(id) ON DELETE SET NULL,
        org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
        action varchar(48) NOT NULL,
        outcome varchar(16) NOT NULL CHECK (outcome IN ('success', 'denied', 'failure')),
        reason varchar(64),
        request_id varchar(32),
        created_at timestamptz NOT NULL DEFAULT now())""")
    op.execute("CREATE INDEX ix_audit_logs_org_at ON audit_logs (org_id, created_at)")
    op.execute("CREATE INDEX ix_audit_logs_actor_at ON audit_logs (actor_id, created_at)")

    app_user = os.environ.get("PIJAR_APP_USER")
    if app_user:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", app_user):
            raise ValueError("Invalid application database role")
        role = f'"{app_user}"'
        op.execute(f"GRANT SELECT ON roles, permissions, role_permissions, users, oauth_accounts, sessions, organizations, organization_members TO {role}")
        op.execute(f"GRANT INSERT (id, email, display_name), UPDATE (email, display_name, status) ON users TO {role}")
        op.execute(f"GRANT INSERT ON oauth_accounts TO {role}")
        op.execute(f"GRANT INSERT, UPDATE (revoked_at) ON sessions TO {role}")
        op.execute(f"GRANT INSERT, UPDATE (role_code, status) ON organization_members TO {role}")
        op.execute(f"GRANT INSERT ON audit_logs TO {role}")


def downgrade() -> None:
    for table in (
        "audit_logs", "organization_members", "organizations", "sessions",
        "oauth_accounts", "users", "role_permissions", "permissions", "roles",
    ):
        op.drop_table(table)
