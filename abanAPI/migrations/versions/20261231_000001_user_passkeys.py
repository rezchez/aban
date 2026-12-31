"""ایجاد جداول user_passkeys و webauthn_challenges برای ورود با Passkey (WebAuthn).

Revision ID: 20261231_000001_user_passkeys
Revises: 20260718_000001_fx_rate_providers_global_rates
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20261231_000001_user_passkeys"
down_revision = "20260718_000001_fx_rate_providers_global_rates"
branch_labels = None
depends_on = None


def upgrade() -> None:
	op.create_table(
		"user_passkeys",
		sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
		sa.Column("user_id", sa.Integer(), nullable=False),
		sa.Column("credential_id", sa.String(length=512), nullable=False),
		sa.Column("public_key_cose", sa.Text(), nullable=False),
		sa.Column("cose_alg", sa.Integer(), nullable=False),
		sa.Column("sign_count", sa.Integer(), nullable=False, server_default="0"),
		sa.Column("aaguid", sa.String(length=64), nullable=True),
		sa.Column("transports_json", sa.Text(), nullable=True),
		sa.Column("device_name", sa.String(length=128), nullable=True),
		sa.Column("backup_eligible", sa.Boolean(), nullable=False, server_default=sa.text("false")),
		sa.Column("backup_state", sa.Boolean(), nullable=False, server_default=sa.text("false")),
		sa.Column("created_at", sa.DateTime(), nullable=False),
		sa.Column("last_used_at", sa.DateTime(), nullable=True),
		sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
		sa.PrimaryKeyConstraint("id"),
		sa.UniqueConstraint("credential_id", name="uq_user_passkeys_credential_id"),
	)
	op.create_index("ix_user_passkeys_user_id", "user_passkeys", ["user_id"])
	op.create_index("ix_user_passkeys_credential_id", "user_passkeys", ["credential_id"], unique=True)
	op.create_index("ix_user_passkeys_user_created", "user_passkeys", ["user_id", "created_at"])

	op.create_table(
		"webauthn_challenges",
		sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
		sa.Column("challenge_id", sa.String(length=128), nullable=False),
		sa.Column("challenge", sa.String(length=256), nullable=False),
		sa.Column("purpose", sa.String(length=32), nullable=False),
		sa.Column("user_id", sa.Integer(), nullable=True),
		sa.Column("rp_id", sa.String(length=255), nullable=False),
		sa.Column("expected_origin", sa.String(length=512), nullable=False),
		sa.Column("expires_at", sa.DateTime(), nullable=False),
		sa.Column("used_at", sa.DateTime(), nullable=True),
		sa.Column("ip_address", sa.String(length=64), nullable=True),
		sa.Column("created_at", sa.DateTime(), nullable=False),
		sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
		sa.PrimaryKeyConstraint("id"),
		sa.UniqueConstraint("challenge_id", name="uq_webauthn_challenges_challenge_id"),
	)
	op.create_index("ix_webauthn_challenges_challenge_id", "webauthn_challenges", ["challenge_id"], unique=True)
	op.create_index("ix_webauthn_challenges_user_id", "webauthn_challenges", ["user_id"])
	op.create_index("ix_webauthn_challenges_expires_at", "webauthn_challenges", ["expires_at"])
	op.create_index(
		"ix_webauthn_challenges_validity",
		"webauthn_challenges",
		["purpose", "expires_at", "used_at"],
	)


def downgrade() -> None:
	op.drop_index("ix_webauthn_challenges_validity", table_name="webauthn_challenges")
	op.drop_index("ix_webauthn_challenges_expires_at", table_name="webauthn_challenges")
	op.drop_index("ix_webauthn_challenges_user_id", table_name="webauthn_challenges")
	op.drop_index("ix_webauthn_challenges_challenge_id", table_name="webauthn_challenges")
	op.drop_table("webauthn_challenges")

	op.drop_index("ix_user_passkeys_user_created", table_name="user_passkeys")
	op.drop_index("ix_user_passkeys_credential_id", table_name="user_passkeys")
	op.drop_index("ix_user_passkeys_user_id", table_name="user_passkeys")
	op.drop_table("user_passkeys")
