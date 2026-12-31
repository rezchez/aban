from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from adapters.db.session import Base


class UserPasskey(Base):
	"""کلید عبور (WebAuthn / Passkey) ثبت‌شده برای یک کاربر."""

	__tablename__ = "user_passkeys"

	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	user_id: Mapped[int] = mapped_column(
		Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
	)
	credential_id: Mapped[str] = mapped_column(String(512), unique=True, nullable=False, index=True)
	public_key_cose: Mapped[str] = mapped_column(Text, nullable=False)
	cose_alg: Mapped[int] = mapped_column(Integer, nullable=False)
	sign_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
	aaguid: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
	transports_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
	device_name: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
	backup_eligible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
	backup_state: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
	created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
	last_used_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

	__table_args__ = (
		Index("ix_user_passkeys_user_created", "user_id", "created_at"),
	)


class WebAuthnChallenge(Base):
	"""چالش یک‌بارمصرف WebAuthn برای ثبت یا ورود با Passkey."""

	__tablename__ = "webauthn_challenges"

	id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
	challenge_id: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
	challenge: Mapped[str] = mapped_column(String(256), nullable=False)
	purpose: Mapped[str] = mapped_column(String(32), nullable=False)  # "register" | "login"
	user_id: Mapped[Optional[int]] = mapped_column(
		Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
	)
	rp_id: Mapped[str] = mapped_column(String(255), nullable=False)
	expected_origin: Mapped[str] = mapped_column(String(512), nullable=False)
	expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
	used_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
	ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
	created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

	__table_args__ = (
		Index("ix_webauthn_challenges_validity", "purpose", "expires_at", "used_at"),
	)
