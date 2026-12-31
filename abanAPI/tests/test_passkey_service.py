# -*- coding: utf-8 -*-
"""تست‌های واحد و رمزنگاری برای سرویس WebAuthn / Passkey."""

import hashlib
import json
import struct
import sys
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, ed25519
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from adapters.db.models.api_key import ApiKey
from adapters.db.models.user import User
from adapters.db.models.user_passkey import UserPasskey, WebAuthnChallenge
from app.core.responses import ApiError
from app.services import passkey_service as pk_svc


# Minimal CBOR encoder strictly for building realistic test attestationObjects & COSE keys
def _cbor_encode(obj) -> bytes:
    def _head(major: int, val: int) -> bytes:
        if val < 24:
            return bytes([(major << 5) | val])
        if val < 0x100:
            return bytes([(major << 5) | 24, val])
        if val < 0x10000:
            return bytes([(major << 5) | 25]) + struct.pack(">H", val)
        if val < 0x100000000:
            return bytes([(major << 5) | 26]) + struct.pack(">I", val)
        return bytes([(major << 5) | 27]) + struct.pack(">Q", val)

    if isinstance(obj, bool):
        return b"\xf5" if obj else b"\xf4"
    if obj is None:
        return b"\xf6"
    if isinstance(obj, int):
        if obj >= 0:
            return _head(0, obj)
        return _head(1, -1 - obj)
    if isinstance(obj, bytes):
        return _head(2, len(obj)) + obj
    if isinstance(obj, str):
        b = obj.encode("utf-8")
        return _head(3, len(b)) + b
    if isinstance(obj, list):
        return _head(4, len(obj)) + b"".join(_cbor_encode(x) for x in obj)
    if isinstance(obj, dict):
        items = b"".join(_cbor_encode(k) + _cbor_encode(v) for k, v in obj.items())
        return _head(5, len(obj)) + items
    raise TypeError(f"Unsupported type: {type(obj)}")


def _make_es256_cose_key(priv: ec.EllipticCurvePrivateKey) -> bytes:
    nums = priv.public_key().public_numbers()
    cose = {
        1: 2,  # kty: EC2
        3: -7,  # alg: ES256
        -1: 1,  # crv: P-256
        -2: nums.x.to_bytes(32, "big"),
        -3: nums.y.to_bytes(32, "big"),
    }
    return _cbor_encode(cose)


def _make_ed25519_cose_key(priv: ed25519.Ed25519PrivateKey) -> bytes:
    raw = priv.public_key().public_bytes_raw()
    cose = {
        1: 1,  # kty: OKP
        3: -8,  # alg: EdDSA
        -1: 6,  # crv: Ed25519
        -2: raw,
    }
    return _cbor_encode(cose)


def _make_registration_credential(
    challenge: str,
    origin: str,
    rp_id: str,
    cred_id: bytes,
    cose_key_bytes: bytes,
    sign_count: int = 1,
    flags: int = pk_svc.FLAG_UP | pk_svc.FLAG_UV | pk_svc.FLAG_AT | pk_svc.FLAG_BE | pk_svc.FLAG_BS,
):
    rp_hash = hashlib.sha256(rp_id.encode("utf-8")).digest()
    aaguid = b"\x00" * 16
    auth_data = rp_hash + bytes([flags]) + struct.pack(">I", sign_count) + aaguid + struct.pack(">H", len(cred_id)) + cred_id + cose_key_bytes
    attestation = _cbor_encode({"fmt": "none", "attStmt": {}, "authData": auth_data})
    client_data = json.dumps({
        "type": "webauthn.create",
        "challenge": challenge,
        "origin": origin,
    }).encode("utf-8")
    return {
        "id": pk_svc.b64url_encode(cred_id),
        "rawId": pk_svc.b64url_encode(cred_id),
        "type": "public-key",
        "response": {
            "clientDataJSON": pk_svc.b64url_encode(client_data),
            "attestationObject": pk_svc.b64url_encode(attestation),
            "transports": ["internal"],
        },
    }


def _make_login_credential(
    challenge: str,
    origin: str,
    rp_id: str,
    cred_id: bytes,
    sign_fn,
    sign_count: int = 2,
    flags: int = pk_svc.FLAG_UP | pk_svc.FLAG_UV | pk_svc.FLAG_BE | pk_svc.FLAG_BS,
):
    rp_hash = hashlib.sha256(rp_id.encode("utf-8")).digest()
    auth_data = rp_hash + bytes([flags]) + struct.pack(">I", sign_count)
    client_data = json.dumps({
        "type": "webauthn.get",
        "challenge": challenge,
        "origin": origin,
    }).encode("utf-8")
    signed_data = auth_data + hashlib.sha256(client_data).digest()
    sig = sign_fn(signed_data)
    return {
        "id": pk_svc.b64url_encode(cred_id),
        "rawId": pk_svc.b64url_encode(cred_id),
        "type": "public-key",
        "response": {
            "clientDataJSON": pk_svc.b64url_encode(client_data),
            "authenticatorData": pk_svc.b64url_encode(auth_data),
            "signature": pk_svc.b64url_encode(sig),
        },
    }


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite:///:memory:", future=True)
    User.__table__.create(bind=engine, checkfirst=True)
    ApiKey.__table__.create(bind=engine, checkfirst=True)
    UserPasskey.__table__.create(bind=engine, checkfirst=True)
    WebAuthnChallenge.__table__.create(bind=engine, checkfirst=True)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _seed_user(db, user_id: int = 1):
    u = User(
        id=user_id,
        email=f"u{user_id}@example.com",
        mobile="09123456789",
        password_hash="hashed",
        first_name="رضا",
        last_name="چگینی",
        referral_code=f"REF{user_id}",
        is_active=True,
        email_verified=True,
        mobile_verified=True,
        app_permissions={},
    )
    db.add(u)
    db.commit()
    return u


def _seed_challenge(db, cid: str, challenge: str, purpose: str, user_id=None, rp_id="aban.zarfolio.ir", origin="https://aban.zarfolio.ir"):
    row = WebAuthnChallenge(
        challenge_id=cid,
        challenge=challenge,
        purpose=purpose,
        user_id=user_id,
        rp_id=rp_id,
        expected_origin=origin,
        expires_at=datetime.utcnow() + timedelta(minutes=5),
    )
    db.add(row)
    db.commit()
    return row


def test_cbor_roundtrip():
    payload = {"a": 1, "b": -7, "c": b"bytes", "d": "hello", "e": [True, False, None]}
    assert pk_svc.cbor_decode(_cbor_encode(payload)) == payload


def test_es256_register_and_login_flow(db_session):
    user = _seed_user(db_session, 1)
    priv = ec.generate_private_key(ec.SECP256R1())
    cred_id = b"es256-cred-12345"
    cose_bytes = _make_es256_cose_key(priv)

    _seed_challenge(db_session, "reg-1", "ch-reg-1", "register", user_id=user.id)
    reg_cred = _make_registration_credential("ch-reg-1", "https://aban.zarfolio.ir", "aban.zarfolio.ir", cred_id, cose_bytes, sign_count=1)

    stored = pk_svc.verify_and_store_registration(db_session, user, "reg-1", reg_cred, device_name="MacBook")
    assert stored["device_name"] == "MacBook"
    assert stored["cose_alg"] == -7
    assert stored["backup_state"] is True

    # Challenge replay must fail
    with pytest.raises(ApiError) as replay_err:
        pk_svc.verify_and_store_registration(db_session, user, "reg-1", reg_cred, device_name="MacBook")
    assert replay_err.value.error_code == "WEBAUTHN_CHALLENGE_USED"

    # Login with valid signature & incremented signCount
    _seed_challenge(db_session, "log-1", "ch-log-1", "login", user_id=None)
    login_cred = _make_login_credential(
        "ch-log-1",
        "https://aban.zarfolio.ir",
        "aban.zarfolio.ir",
        cred_id,
        lambda data: priv.sign(data, ec.ECDSA(hashes.SHA256())),
        sign_count=2,
    )
    api_key, _, user_dict = pk_svc.verify_login_and_issue_session(db_session, "log-1", login_cred)
    assert api_key
    assert user_dict["id"] == user.id

    # Rollback / clone detection (sign_count <= stored 2)
    _seed_challenge(db_session, "log-2", "ch-log-2", "login", user_id=None)
    cloned_cred = _make_login_credential(
        "ch-log-2",
        "https://aban.zarfolio.ir",
        "aban.zarfolio.ir",
        cred_id,
        lambda data: priv.sign(data, ec.ECDSA(hashes.SHA256())),
        sign_count=2,
    )
    with pytest.raises(ApiError) as clone_err:
        pk_svc.verify_login_and_issue_session(db_session, "log-2", cloned_cred)
    assert clone_err.value.error_code == "WEBAUTHN_CLONE_DETECTED"


def test_ed25519_register_and_login_flow(db_session):
    user = _seed_user(db_session, 2)
    priv = ed25519.Ed25519PrivateKey.generate()
    cred_id = b"ed25519-cred-9876"
    cose_bytes = _make_ed25519_cose_key(priv)

    _seed_challenge(db_session, "reg-ed", "ch-reg-ed", "register", user_id=user.id)
    reg_cred = _make_registration_credential("ch-reg-ed", "https://aban.zarfolio.ir", "aban.zarfolio.ir", cred_id, cose_bytes, sign_count=0)
    stored = pk_svc.verify_and_store_registration(db_session, user, "reg-ed", reg_cred, device_name="YubiKey")
    assert stored["cose_alg"] == -8

    _seed_challenge(db_session, "log-ed", "ch-log-ed", "login", user_id=user.id)
    login_cred = _make_login_credential(
        "ch-log-ed",
        "https://aban.zarfolio.ir",
        "aban.zarfolio.ir",
        cred_id,
        lambda data: priv.sign(data),
        sign_count=0,
    )
    api_key, _, user_dict = pk_svc.verify_login_and_issue_session(db_session, "log-ed", login_cred)
    assert api_key
    assert user_dict["id"] == user.id


def test_origin_and_rp_mismatch_rejected(db_session):
    user = _seed_user(db_session, 3)
    priv = ec.generate_private_key(ec.SECP256R1())
    cred_id = b"cred-mismatch"
    cose_bytes = _make_es256_cose_key(priv)

    _seed_challenge(db_session, "reg-bad-origin", "ch-bad-1", "register", user_id=user.id)
    bad_origin_cred = _make_registration_credential("ch-bad-1", "https://evil.example.com", "aban.zarfolio.ir", cred_id, cose_bytes)
    with pytest.raises(ApiError) as err1:
        pk_svc.verify_and_store_registration(db_session, user, "reg-bad-origin", bad_origin_cred)
    assert err1.value.error_code == "WEBAUTHN_ORIGIN_MISMATCH"

    _seed_challenge(db_session, "reg-bad-rp", "ch-bad-2", "register", user_id=user.id)
    bad_rp_cred = _make_registration_credential("ch-bad-2", "https://aban.zarfolio.ir", "evil.example.com", cred_id, cose_bytes)
    with pytest.raises(ApiError) as err2:
        pk_svc.verify_and_store_registration(db_session, user, "reg-bad-rp", bad_rp_cred)
    assert err2.value.error_code == "WEBAUTHN_RP_ID_MISMATCH"
