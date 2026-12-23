from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import select, desc, or_
from sqlalchemy.orm import Session

from adapters.db.models.api_key import ApiKey


def _invalidate_api_key_cache(key_hashes: list[str | None]) -> None:
	valid_hashes = [h for h in key_hashes if h]
	if not valid_hashes:
		return
	try:
		from app.core.cache import get_cache
		cache = get_cache()
		for h in valid_hashes:
			cache.delete(f"api_key:{h}")
	except Exception:
		pass


class ApiKeyRepository:
	def __init__(self, db: Session) -> None:
		self.db = db

	def create_session_key(self, *, user_id: int, key_hash: str, device_id: str | None, user_agent: str | None, ip: str | None, expires_at: datetime | None) -> ApiKey:
		obj = ApiKey(user_id=user_id, key_hash=key_hash, key_type="session", name=None, scopes=None, device_id=device_id, user_agent=user_agent, ip=ip, expires_at=expires_at)
		self.db.add(obj)
		self.db.commit()
		self.db.refresh(obj)
		return obj

	def get_by_hash(self, key_hash: str) -> Optional[ApiKey]:
		stmt = select(ApiKey).where(ApiKey.key_hash == key_hash)
		return self.db.execute(stmt).scalars().first()

	def get_user_sessions(self, user_id: int) -> list[ApiKey]:
		"""دریافت تمام session keys فعال و غیرمنقضی کاربر"""
		now = datetime.utcnow()
		stmt = select(ApiKey).where(
			ApiKey.user_id == user_id,
			ApiKey.key_type == "session",
			ApiKey.revoked_at.is_(None),
			or_(ApiKey.expires_at.is_(None), ApiKey.expires_at >= now),
		).order_by(desc(ApiKey.last_used_at), desc(ApiKey.created_at))
		return list(self.db.execute(stmt).scalars().all())

	def revoke_session(self, session_id: int, user_id: int) -> bool:
		"""حذف یک session و پاک‌سازی فوری کش آن"""
		stmt = select(ApiKey).where(
			ApiKey.id == session_id,
			ApiKey.user_id == user_id,
			ApiKey.key_type == "session"
		)
		obj = self.db.execute(stmt).scalars().first()
		if not obj:
			return False
		obj.revoked_at = datetime.utcnow()
		key_hash = obj.key_hash
		self.db.add(obj)
		self.db.commit()
		_invalidate_api_key_cache([key_hash])
		return True

	def revoke_other_sessions(self, user_id: int, exclude_key_hash: str) -> int:
		"""حذف تمام session های دیگر (به جز session با key_hash مشخص شده) و پاک‌سازی فوری کش آن‌ها"""
		stmt = select(ApiKey).where(
			ApiKey.user_id == user_id,
			ApiKey.key_type == "session",
			ApiKey.revoked_at.is_(None),
			ApiKey.key_hash != exclude_key_hash
		)
		sessions = list(self.db.execute(stmt).scalars().all())
		now = datetime.utcnow()
		revoked_hashes: list[str] = []
		for session in sessions:
			session.revoked_at = now
			self.db.add(session)
			revoked_hashes.append(session.key_hash)
		if revoked_hashes:
			self.db.commit()
			_invalidate_api_key_cache(revoked_hashes)
		return len(revoked_hashes)

	def enforce_max_concurrent_sessions(self, user_id: int, max_sessions: int) -> int:
		"""اگر تعداد نشست‌های فعال کاربر بیشتر از max_sessions باشد، قدیمی‌ترین نشست‌ها را باطل می‌کند."""
		if max_sessions <= 0:
			return 0
		now = datetime.utcnow()
		stmt = select(ApiKey).where(
			ApiKey.user_id == user_id,
			ApiKey.key_type == "session",
			ApiKey.revoked_at.is_(None),
		).order_by(desc(ApiKey.created_at), desc(ApiKey.id))
		sessions = [
			s for s in self.db.execute(stmt).scalars().all()
			if s.expires_at is None or s.expires_at >= now
		]
		if len(sessions) <= max_sessions:
			return 0
		to_revoke = sessions[max_sessions:]
		revoked_hashes: list[str] = []
		for s in to_revoke:
			s.revoked_at = now
			self.db.add(s)
			revoked_hashes.append(s.key_hash)
		self.db.commit()
		_invalidate_api_key_cache(revoked_hashes)
		return len(to_revoke)


