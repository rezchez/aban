# -*- coding: utf-8 -*-
"""تست‌های واحد برای ویرایش نام کامل و تغییر امن شناسه عددی کاربر توسط مدیر کل."""

import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

# Add abanAPI root to sys.path
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from adapters.db.models.base import Base
from adapters.db.models.user import User
from adapters.db.models.api_key import ApiKey
from app.core.responses import ApiError
from app.services import general_manager_service as gm_service


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite:///:memory:", future=True)
    # Create only the minimal tables needed for this unit test
    User.__table__.create(bind=engine, checkfirst=True)
    ApiKey.__table__.create(bind=engine, checkfirst=True)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _seed_user(db, user_id: int, email: str, first_name: str = "علی", last_name: str = "رضایی", is_gm: bool = False):
    perms = {"superadmin": True, "general_manager": True} if is_gm else {}
    user = User(
        id=user_id,
        email=email,
        password_hash="hashed",
        first_name=first_name,
        last_name=last_name,
        referral_code=f"REF{user_id}",
        is_active=True,
        email_verified=True,
        mobile_verified=False,
        app_permissions=perms,
    )
    db.add(user)
    db.commit()
    return user


def test_update_user_splits_full_name(db_session):
    _seed_user(db_session, 10, "u10@example.com")
    with patch.object(gm_service, "log_activity"), patch.object(gm_service, "_invalidate_users_cache"):
        detail = gm_service.update_user_by_gm(
            db=db_session,
            admin_id=1,
            user_id=10,
            data={"full_name": "رضا چگینی"},
        )
    assert detail["first_name"] == "رضا"
    assert detail["last_name"] == "چگینی"
    assert detail["full_name"] == "رضا چگینی"


def test_change_user_id_dry_run_does_not_mutate(db_session):
    _seed_user(db_session, 6373, "target@example.com")
    key = ApiKey(user_id=6373, key_hash="hash_6373", name="session")
    db_session.add(key)
    db_session.commit()

    res = gm_service.change_user_id_by_gm(
        db=db_session,
        admin_id=1,
        user_id=6373,
        new_id=9001,
        dry_run=True,
    )
    assert res["dry_run"] is True
    assert res["old_id"] == 6373
    assert res["new_id"] == 9001
    assert res["total_dependent_records"] == 1
    assert db_session.get(User, 6373) is not None
    assert db_session.get(User, 9001) is None


def test_change_user_id_conflict_raises_409(db_session):
    _seed_user(db_session, 100, "a@example.com")
    _seed_user(db_session, 200, "b@example.com")

    with pytest.raises(ApiError) as exc_info:
        gm_service.change_user_id_by_gm(
            db=db_session,
            admin_id=1,
            user_id=100,
            new_id=200,
        )
    assert exc_info.value.http_status == 409


def test_change_user_id_invalid_raises_400(db_session):
    _seed_user(db_session, 100, "a@example.com")

    with pytest.raises(ApiError) as exc_info:
        gm_service.change_user_id_by_gm(
            db=db_session,
            admin_id=1,
            user_id=100,
            new_id=0,
        )
    assert exc_info.value.http_status == 400


def test_change_user_id_migrates_fk_and_revokes_sessions(db_session):
    _seed_user(db_session, 6373, "move@example.com", is_gm=True)
    key = ApiKey(user_id=6373, key_hash="hash_move", name="session")
    db_session.add(key)
    db_session.commit()

    with patch.object(gm_service, "log_activity") as mock_log, patch.object(
        gm_service, "_invalidate_users_cache"
    ):
        res = gm_service.change_user_id_by_gm(
            db=db_session,
            admin_id=1,
            user_id=6373,
            new_id=777,
            reason="اصلاح شناسه کاربر",
            dry_run=False,
        )

    assert res["old_id"] == 6373
    assert res["new_id"] == 777
    assert res["revoked_sessions"] == 1
    assert res["warning"] is not None
    assert mock_log.called

    # Verify DB state with fresh query
    old_row = db_session.execute(text("SELECT id FROM users WHERE id = 6373")).fetchone()
    new_row = db_session.execute(text("SELECT id FROM users WHERE id = 777")).fetchone()
    fk_row = db_session.execute(
        text("SELECT user_id, revoked_at FROM api_keys WHERE key_hash = 'hash_move'")
    ).fetchone()
    assert old_row is None
    assert new_row is not None
    assert fk_row[0] == 777
    assert fk_row[1] is not None
