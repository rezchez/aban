# -*- coding: utf-8 -*-
"""سرویس کامل و امن WebAuthn / Passkey (ثبت، ورود، مدیریت و اعتبارسنجی رمزنگاری).

این سرویس بدون نیاز به وابستگی جدید و با استفاده از کتابخانه استاندارد و `cryptography`
پیاده‌سازی شده است و الگوریتم‌های ES256 (-7)، RS256 (-257) و EdDSA (-8) را پشتیبانی می‌کند.
"""

from __future__ import annotations

import base64
import hashlib
import json
import secrets
import struct
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, ed25519, padding, rsa
from fastapi import Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from adapters.db.models.user import User
from adapters.db.models.user_passkey import UserPasskey, WebAuthnChallenge
from adapters.db.repositories.api_key_repo import ApiKeyRepository
from adapters.db.repositories.user_repo import UserRepository
from app.core.responses import ApiError
from app.core.security import generate_api_key
from app.core.settings import get_settings

CHALLENGE_TTL_SECONDS = 300  # ۵ دقیقه
SUPPORTED_COSE_ALGS = (-7, -257, -8)  # ES256, RS256, EdDSA

FLAG_UP = 0x01  # User Present
FLAG_UV = 0x04  # User Verified
FLAG_BE = 0x08  # Backup Eligible
FLAG_BS = 0x10  # Backup State
FLAG_AT = 0x40  # Attested Credential Data included


# ==============================================================================
# Base64URL helpers
# ==============================================================================

def b64url_encode(raw: bytes) -> str:
	return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def b64url_decode(data: str) -> bytes:
	if not isinstance(data, str) or not data.strip():
		raise ApiError("WEBAUTHN_INVALID_ENCODING", "داده WebAuthn نامعتبر است", http_status=400)
	s = data.strip()
	pad = "=" * ((4 - (len(s) % 4)) % 4)
	try:
		return base64.urlsafe_b64decode(s + pad)
	except Exception as exc:
		raise ApiError("WEBAUTHN_INVALID_ENCODING", f"خطا در رمزگشایی base64url: {exc}", http_status=400)


# ==============================================================================
# Minimal RFC 8949 CBOR decoder (for attestationObject & COSE public keys)
# ==============================================================================

def _cbor_read_arg(buf: bytes, offset: int, addl: int) -> Tuple[int, int]:
	if addl < 24:
		return addl, offset
	if addl == 24:
		if offset + 1 > len(buf):
			raise ValueError("CBOR truncated uint8")
		return buf[offset], offset + 1
	if addl == 25:
		if offset + 2 > len(buf):
			raise ValueError("CBOR truncated uint16")
		return struct.unpack(">H", buf[offset:offset + 2])[0], offset + 2
	if addl == 26:
		if offset + 4 > len(buf):
			raise ValueError("CBOR truncated uint32")
		return struct.unpack(">I", buf[offset:offset + 4])[0], offset + 4
	if addl == 27:
		if offset + 8 > len(buf):
			raise ValueError("CBOR truncated uint64")
		return struct.unpack(">Q", buf[offset:offset + 8])[0], offset + 8
	raise ValueError(f"CBOR unsupported additional info: {addl}")


def _cbor_decode_at(buf: bytes, offset: int = 0) -> Tuple[Any, int]:
	if offset >= len(buf):
		raise ValueError("CBOR unexpected EOF")
	initial = buf[offset]
	major = initial >> 5
	addl = initial & 0x1F
	offset += 1

	if major == 0:  # unsigned integer
		val, offset = _cbor_read_arg(buf, offset, addl)
		return val, offset
	if major == 1:  # negative integer
		val, offset = _cbor_read_arg(buf, offset, addl)
		return -1 - val, offset
	if major == 2:  # byte string
		length, offset = _cbor_read_arg(buf, offset, addl)
		if offset + length > len(buf):
			raise ValueError("CBOR truncated bstr")
		return buf[offset:offset + length], offset + length
	if major == 3:  # text string
		length, offset = _cbor_read_arg(buf, offset, addl)
		if offset + length > len(buf):
			raise ValueError("CBOR truncated tstr")
		return buf[offset:offset + length].decode("utf-8"), offset + length
	if major == 4:  # array
		length, offset = _cbor_read_arg(buf, offset, addl)
		items: List[Any] = []
		for _ in range(length):
			item, offset = _cbor_decode_at(buf, offset)
			items.append(item)
		return items, offset
	if major == 5:  # map
		length, offset = _cbor_read_arg(buf, offset, addl)
		mapping: Dict[Any, Any] = {}
		for _ in range(length):
			k, offset = _cbor_decode_at(buf, offset)
			v, offset = _cbor_decode_at(buf, offset)
			mapping[k] = v
		return mapping, offset
	if major == 7:  # simple / boolean / null
		if addl == 20:
			return False, offset
		if addl == 21:
			return True, offset
		if addl == 22 or addl == 23:
			return None, offset
		if addl == 25:
			if offset + 2 > len(buf):
				raise ValueError("CBOR truncated float16")
			return struct.unpack(">e", buf[offset:offset + 2])[0], offset + 2
		if addl == 26:
			if offset + 4 > len(buf):
				raise ValueError("CBOR truncated float32")
			return struct.unpack(">f", buf[offset:offset + 4])[0], offset + 4
		if addl == 27:
			if offset + 8 > len(buf):
				raise ValueError("CBOR truncated float64")
			return struct.unpack(">d", buf[offset:offset + 8])[0], offset + 8
		return addl, offset
	raise ValueError(f"CBOR unsupported major type: {major}")


def cbor_decode(buf: bytes) -> Any:
	val, _ = _cbor_decode_at(buf, 0)
	return val


# ==============================================================================
# COSE Public Key Parsing & Signature Verification
# ==============================================================================

def _cose_key_to_public_key(cose_key: Dict[Any, Any]) -> Tuple[int, Any]:
	"""تبدیل نقشه COSE به کلید عمومی قابل استفاده در کتابخانه cryptography."""
	if not isinstance(cose_key, dict):
		raise ApiError("WEBAUTHN_INVALID_KEY", "ساختار کلید عمومی COSE نامعتبر است", http_status=400)

	kty = cose_key.get(1)
	alg = cose_key.get(3)
	if alg not in SUPPORTED_COSE_ALGS:
		raise ApiError(
			"WEBAUTHN_UNSUPPORTED_ALG",
			f"الگوریتم رمزنگاری پشتیبانی نمی‌شود: {alg}",
			http_status=400,
		)

	try:
		if kty == 2 and alg == -7:  # EC2 / ES256 (P-256)
			crv = cose_key.get(-1)
			x_bytes = cose_key.get(-2)
			y_bytes = cose_key.get(-3)
			if crv != 1 or not isinstance(x_bytes, bytes) or not isinstance(y_bytes, bytes):
				raise ValueError("Invalid P-256 COSE key parameters")
			x = int.from_bytes(x_bytes, "big")
			y = int.from_bytes(y_bytes, "big")
			pub = ec.EllipticCurvePublicNumbers(x, y, ec.SECP256R1()).public_key()
			return alg, pub

		if kty == 3 and alg == -257:  # RSA / RS256
			n_bytes = cose_key.get(-1)
			e_bytes = cose_key.get(-2)
			if not isinstance(n_bytes, bytes) or not isinstance(e_bytes, bytes):
				raise ValueError("Invalid RSA COSE key parameters")
			n = int.from_bytes(n_bytes, "big")
			e = int.from_bytes(e_bytes, "big")
			pub = rsa.RSAPublicNumbers(e, n).public_key()
			return alg, pub

		if kty == 1 and alg == -8:  # OKP / EdDSA (Ed25519)
			crv = cose_key.get(-1)
			x_bytes = cose_key.get(-2)
			if crv != 6 or not isinstance(x_bytes, bytes):
				raise ValueError("Invalid Ed25519 COSE key parameters")
			pub = ed25519.Ed25519PublicKey.from_public_bytes(x_bytes)
			return alg, pub
	except ApiError:
		raise
	except Exception as exc:
		raise ApiError("WEBAUTHN_INVALID_KEY", f"خطا در پردازش کلید عمومی: {exc}", http_status=400)

	raise ApiError("WEBAUTHN_UNSUPPORTED_ALG", f"ترکیب kty={kty}, alg={alg} پشتیبانی نمی‌شود", http_status=400)


def _verify_signature(public_key_cose_b64: str, alg: int, signature: bytes, signed_data: bytes) -> bool:
	raw_cose = b64url_decode(public_key_cose_b64)
	cose_key = cbor_decode(raw_cose)
	_, pub = _cose_key_to_public_key(cose_key)
	try:
		if alg == -7:  # ES256
			pub.verify(signature, signed_data, ec.ECDSA(hashes.SHA256()))
		elif alg == -257:  # RS256
			pub.verify(signature, signed_data, padding.PKCS1v15(), hashes.SHA256())
		elif alg == -8:  # EdDSA
			pub.verify(signature, signed_data)
		else:
			return False
		return True
	except InvalidSignature:
		return False


# ==============================================================================
# Origin & RP ID resolution
# ==============================================================================

def resolve_rp_context(request: Request) -> Tuple[str, str, str]:
	"""برمی‌گرداند: (rp_id, rp_name, expected_origin) از تنظیمات یا هدر Origin/Host."""
	settings = get_settings()
	rp_name = (getattr(settings, "webauthn_rp_name", None) or "آبان").strip()
	allowed_origins = list(getattr(settings, "webauthn_allowed_origins", None) or [])

	origin_header = (request.headers.get("origin") or "").strip().rstrip("/")
	if origin_header:
		parsed = urlparse(origin_header)
		scheme = (parsed.scheme or "").lower()
		hostname = (parsed.hostname or "").lower()
		expected_origin = f"{scheme}://{parsed.netloc.lower()}"
	else:
		# fallback برای درخواست‌هایی بدون هدر Origin (مثلاً تست‌های محلی)
		forwarded_proto = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
		scheme = forwarded_proto or (request.url.scheme or "https").lower()
		host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc or "").split(",")[0].strip().lower()
		parsed = urlparse(f"{scheme}://{host}")
		hostname = (parsed.hostname or "").lower()
		expected_origin = f"{scheme}://{parsed.netloc.lower()}"

	is_local = hostname in ("localhost", "127.0.0.1", "::1")
	if scheme != "https" and not is_local:
		raise ApiError(
			"WEBAUTHN_INSECURE_ORIGIN",
			"استفاده از Passkey فقط روی HTTPS یا localhost مجاز است.",
			http_status=400,
		)

	if allowed_origins:
		norm_allowed = {o.strip().rstrip("/").lower() for o in allowed_origins if o.strip()}
		if expected_origin.lower() not in norm_allowed:
			raise ApiError(
				"WEBAUTHN_ORIGIN_NOT_ALLOWED",
				f"دامنه مبدا ({expected_origin}) در لیست مجاز Passkey قرار ندارد.",
				http_status=403,
			)

	configured_rp_id = (getattr(settings, "webauthn_rp_id", None) or "").strip().lower()
	if configured_rp_id:
		# در مرورگر، RP ID باید یا برابر hostname باشد یا پسوند دامنه‌ای آن باشد
		if hostname == configured_rp_id or hostname.endswith("." + configured_rp_id):
			rp_id = configured_rp_id
		elif is_local:
			rp_id = hostname
		else:
			raise ApiError(
				"WEBAUTHN_RP_MISMATCH",
				f"دامنه ({hostname}) با RP ID تنظیم‌شده ({configured_rp_id}) سازگار نیست.",
				http_status=400,
			)
	else:
		rp_id = hostname

	if not rp_id:
		raise ApiError("WEBAUTHN_INVALID_RP", "شناسه دامنه (RP ID) قابل تشخیص نیست.", http_status=400)

	return rp_id, rp_name, expected_origin


# ==============================================================================
# AuthData & ClientDataJSON helpers
# ==============================================================================

def _parse_client_data(client_data_b64: str, expected_type: str, expected_challenge: str, expected_origin: str) -> bytes:
	raw = b64url_decode(client_data_b64)
	try:
		data = json.loads(raw.decode("utf-8"))
	except Exception as exc:
		raise ApiError("WEBAUTHN_INVALID_CLIENT_DATA", f"clientDataJSON نامعتبر است: {exc}", http_status=400)

	if data.get("type") != expected_type:
		raise ApiError("WEBAUTHN_INVALID_TYPE", "نوع پاسخ WebAuthn نامعتبر است.", http_status=400)

	received_challenge = str(data.get("challenge") or "")
	if not secrets.compare_digest(received_challenge, expected_challenge):
		raise ApiError("WEBAUTHN_CHALLENGE_MISMATCH", "چالش امنیتی نامعتبر یا منقضی شده است.", http_status=400)

	received_origin = str(data.get("origin") or "").rstrip("/").lower()
	if received_origin != expected_origin.rstrip("/").lower():
		raise ApiError("WEBAUTHN_ORIGIN_MISMATCH", "مبدا درخواست با چالش اولیه مطابقت ندارد.", http_status=400)

	return raw


def _parse_authenticator_data(auth_data: bytes, expected_rp_id: str) -> Tuple[int, int, bytes]:
	"""برمی‌گرداند: (flags, sign_count, remaining_bytes)."""
	if len(auth_data) < 37:
		raise ApiError("WEBAUTHN_INVALID_AUTH_DATA", "طول authenticatorData نامعتبر است.", http_status=400)

	rp_id_hash = auth_data[:32]
	expected_hash = hashlib.sha256(expected_rp_id.encode("utf-8")).digest()
	if not secrets.compare_digest(rp_id_hash, expected_hash):
		raise ApiError("WEBAUTHN_RP_ID_MISMATCH", "rpIdHash با دامنه سرور مطابقت ندارد.", http_status=400)

	flags = auth_data[32]
	if not (flags & FLAG_UP):
		raise ApiError("WEBAUTHN_USER_NOT_PRESENT", "تأیید حضور کاربر (UP) در دستگاه انجام نشد.", http_status=400)

	sign_count = struct.unpack(">I", auth_data[33:37])[0]
	return flags, sign_count, auth_data[37:]


def _normalize_identifier(identifier: str) -> List[str]:
	raw = (identifier or "").strip()
	if not raw:
		return []
	p_digits = "۰۱۲۳۴۵۶۷۸۹"
	a_digits = "٠١٢٣٤٥٦٧٨٩"
	for i in range(10):
		raw = raw.replace(p_digits[i], str(i)).replace(a_digits[i], str(i))
	variants = {raw, raw.lower()}
	cleaned = raw.replace(" ", "").replace("-", "")
	if cleaned.startswith("0") and len(cleaned) == 11 and cleaned.isdigit():
		variants.add("+98" + cleaned[1:])
		variants.add(cleaned)
	elif cleaned.startswith("98") and len(cleaned) == 12 and cleaned.isdigit():
		variants.add("+" + cleaned)
		variants.add("0" + cleaned[2:])
	elif cleaned.startswith("+98") and len(cleaned) == 13:
		variants.add("0" + cleaned[3:])
		variants.add(cleaned)
	elif len(cleaned) == 10 and cleaned.startswith("9") and cleaned.isdigit():
		variants.add("+98" + cleaned)
		variants.add("0" + cleaned)
	return list(variants)


def serialize_passkey(pk: UserPasskey) -> Dict[str, Any]:
	transports: List[str] = []
	if pk.transports_json:
		try:
			parsed = json.loads(pk.transports_json)
			if isinstance(parsed, list):
				transports = [str(x) for x in parsed]
		except Exception:
			pass
	return {
		"id": pk.id,
		"credential_id": pk.credential_id,
		"device_name": pk.device_name or "کلید عبور (Passkey)",
		"transports": transports,
		"backup_eligible": bool(pk.backup_eligible),
		"backup_state": bool(pk.backup_state),
		"cose_alg": pk.cose_alg,
		"created_at": pk.created_at.isoformat() if pk.created_at else None,
		"last_used_at": pk.last_used_at.isoformat() if pk.last_used_at else None,
	}


def _consume_challenge(
	db: Session,
	challenge_id: str,
	purpose: str,
	user_id: Optional[int] = None,
) -> WebAuthnChallenge:
	now = datetime.utcnow()
	row = db.scalar(
		select(WebAuthnChallenge).where(
			WebAuthnChallenge.challenge_id == challenge_id,
			WebAuthnChallenge.purpose == purpose,
		)
	)
	if not row:
		raise ApiError("WEBAUTHN_CHALLENGE_NOT_FOUND", "چالش WebAuthn یافت نشد. دوباره تلاش کنید.", http_status=400)
	if row.used_at is not None:
		raise ApiError("WEBAUTHN_CHALLENGE_USED", "این چالش قبلاً استفاده شده است.", http_status=400)
	if row.expires_at < now:
		raise ApiError("WEBAUTHN_CHALLENGE_EXPIRED", "زمان چالش امنیتی به پایان رسیده است. دوباره تلاش کنید.", http_status=400)
	if user_id is not None and row.user_id != user_id:
		raise ApiError("WEBAUTHN_CHALLENGE_MISMATCH", "چالش متعلق به این کاربر نیست.", http_status=403)

	# مصرف یک‌بارمصرف چالش
	row.used_at = now
	db.commit()
	return row


# ==============================================================================
# Public API Service Functions
# ==============================================================================

_PASSKEY_TABLES_READY = False


def _ensure_passkey_tables(db: Session) -> None:
	"""ایجاد خودکار و ایمن جداول Passkey در صورت اجرا نشدن مهاجرت Alembic."""
	global _PASSKEY_TABLES_READY
	if _PASSKEY_TABLES_READY:
		return
	try:
		bind = db.get_bind()
		if bind is not None:
			UserPasskey.__table__.create(bind=bind, checkfirst=True)
			WebAuthnChallenge.__table__.create(bind=bind, checkfirst=True)
			_PASSKEY_TABLES_READY = True
	except Exception:
		# اگر در محیط read-only یا concurrent DDL بود، ادامه بده تا کوئری اصلی خطای دقیق دهد
		pass


def list_user_passkeys(db: Session, user_id: int) -> List[Dict[str, Any]]:
	_ensure_passkey_tables(db)
	rows = (
		db.query(UserPasskey)
		.filter(UserPasskey.user_id == user_id)
		.order_by(UserPasskey.created_at.desc())
		.all()
	)
	return [serialize_passkey(pk) for pk in rows]


def create_registration_options(
	db: Session,
	user: User,
	request: Request,
	ip_address: Optional[str] = None,
) -> Dict[str, Any]:
	_ensure_passkey_tables(db)
	rp_id, rp_name, expected_origin = resolve_rp_context(request)
	challenge_bytes = secrets.token_bytes(32)
	challenge_b64 = b64url_encode(challenge_bytes)
	challenge_id = secrets.token_urlsafe(24)

	row = WebAuthnChallenge(
		challenge_id=challenge_id,
		challenge=challenge_b64,
		purpose="register",
		user_id=user.id,
		rp_id=rp_id,
		expected_origin=expected_origin,
		expires_at=datetime.utcnow() + timedelta(seconds=CHALLENGE_TTL_SECONDS),
		ip_address=ip_address,
	)
	db.add(row)
	db.commit()

	existing = (
		db.query(UserPasskey)
		.filter(UserPasskey.user_id == user.id)
		.all()
	)
	exclude_credentials = []
	for pk in existing:
		item: Dict[str, Any] = {"type": "public-key", "id": pk.credential_id}
		if pk.transports_json:
			try:
				t = json.loads(pk.transports_json)
				if isinstance(t, list) and t:
					item["transports"] = t
			except Exception:
				pass
		exclude_credentials.append(item)

	full_name = f"{user.first_name or ''} {user.last_name or ''}".strip()
	user_name = user.mobile or user.email or f"user-{user.id}"
	display_name = full_name or user_name

	options = {
		"challenge": challenge_b64,
		"rp": {"name": rp_name, "id": rp_id},
		"user": {
			"id": b64url_encode(str(user.id).encode("utf-8")),
			"name": user_name,
			"displayName": display_name,
		},
		"pubKeyCredParams": [
			{"type": "public-key", "alg": -7},   # ES256
			{"type": "public-key", "alg": -8},   # EdDSA
			{"type": "public-key", "alg": -257}, # RS256
		],
		"timeout": CHALLENGE_TTL_SECONDS * 1000,
		"attestation": "none",
		"authenticatorSelection": {
			"residentKey": "preferred",
			"requireResidentKey": False,
			"userVerification": "preferred",
		},
		"excludeCredentials": exclude_credentials,
	}

	return {"challenge_id": challenge_id, "publicKey": options}


def verify_and_store_registration(
	db: Session,
	user: User,
	challenge_id: str,
	credential: Dict[str, Any],
	device_name: Optional[str] = None,
) -> Dict[str, Any]:
	challenge_row = _consume_challenge(db, challenge_id=challenge_id, purpose="register", user_id=user.id)

	response_obj = credential.get("response") or {}
	client_data_b64 = response_obj.get("clientDataJSON")
	attestation_b64 = response_obj.get("attestationObject")
	raw_id_b64 = credential.get("rawId") or credential.get("id")

	if not client_data_b64 or not attestation_b64 or not raw_id_b64:
		raise ApiError("WEBAUTHN_MISSING_FIELDS", "اطلاعات کلید عبور ارسالی ناقص است.", http_status=400)

	_parse_client_data(
		client_data_b64=client_data_b64,
		expected_type="webauthn.create",
		expected_challenge=challenge_row.challenge,
		expected_origin=challenge_row.expected_origin,
	)

	try:
		attestation = cbor_decode(b64url_decode(attestation_b64))
	except ApiError:
		raise
	except Exception as exc:
		raise ApiError("WEBAUTHN_INVALID_ATTESTATION", f"خطا در پردازش attestationObject: {exc}", http_status=400)

	auth_data = attestation.get("authData")
	if not isinstance(auth_data, bytes):
		raise ApiError("WEBAUTHN_INVALID_ATTESTATION", "authData در attestationObject یافت نشد.", http_status=400)

	flags, sign_count, rest = _parse_authenticator_data(auth_data, expected_rp_id=challenge_row.rp_id)
	if not (flags & FLAG_AT):
		raise ApiError("WEBAUTHN_NO_ATTESTED_CREDENTIAL", "داده کلید عبور (AT flag) وجود ندارد.", http_status=400)

	if len(rest) < 18:
		raise ApiError("WEBAUTHN_INVALID_AUTH_DATA", "طول داده credentialData نامعتبر است.", http_status=400)

	aaguid_bytes = rest[:16]
	cred_id_len = struct.unpack(">H", rest[16:18])[0]
	if len(rest) < 18 + cred_id_len:
		raise ApiError("WEBAUTHN_INVALID_AUTH_DATA", "طول credentialId نامعتبر است.", http_status=400)

	cred_id_bytes = rest[18:18 + cred_id_len]
	cose_key_bytes = rest[18 + cred_id_len:]
	if not cose_key_bytes:
		raise ApiError("WEBAUTHN_INVALID_KEY", "کلید عمومی COSE خالی است.", http_status=400)

	try:
		cose_key, end_offset = _cbor_decode_at(cose_key_bytes, 0)
	except Exception as exc:
		raise ApiError("WEBAUTHN_INVALID_KEY", f"خطا در رمزگشایی کلید عمومی COSE: {exc}", http_status=400)

	exact_cose_bytes = cose_key_bytes[:end_offset]
	alg, _ = _cose_key_to_public_key(cose_key)

	credential_id_b64 = b64url_encode(cred_id_bytes)
	existing = db.scalar(select(UserPasskey).where(UserPasskey.credential_id == credential_id_b64))
	if existing:
		raise ApiError("WEBAUTHN_CREDENTIAL_EXISTS", "این Passkey قبلاً ثبت شده است.", http_status=409)

	transports = response_obj.get("transports")
	transports_json = json.dumps([str(t) for t in transports]) if isinstance(transports, list) else None

	aaguid_str = str(uuid.UUID(bytes=aaguid_bytes))
	clean_name = (device_name or "").strip()[:128] or "دستگاه Passkey"

	pk = UserPasskey(
		user_id=user.id,
		credential_id=credential_id_b64,
		public_key_cose=b64url_encode(exact_cose_bytes),
		cose_alg=alg,
		sign_count=sign_count,
		aaguid=aaguid_str,
		transports_json=transports_json,
		device_name=clean_name,
		backup_eligible=bool(flags & FLAG_BE),
		backup_state=bool(flags & FLAG_BS),
	)
	db.add(pk)
	db.commit()
	db.refresh(pk)
	return serialize_passkey(pk)


def create_login_options(
	db: Session,
	request: Request,
	identifier: Optional[str] = None,
	ip_address: Optional[str] = None,
) -> Dict[str, Any]:
	_ensure_passkey_tables(db)
	rp_id, _, expected_origin = resolve_rp_context(request)

	target_user_id: Optional[int] = None
	allow_credentials: List[Dict[str, Any]] = []

	if identifier and identifier.strip():
		variants = _normalize_identifier(identifier)
		conds = []
		for v in variants:
			conds.append(User.mobile == v)
			conds.append(User.email == v.lower())
		user = db.query(User).filter(or_(*conds)).first() if conds else None
		if user and user.is_active:
			passkeys = db.query(UserPasskey).filter(UserPasskey.user_id == user.id).all()
			if not passkeys:
				raise ApiError(
					"PASSKEY_NOT_FOUND",
					"هیچ Passkey برای این حساب ثبت نشده است. لطفاً با رمز عبور یا کد یکبارمصرف وارد شوید.",
					http_status=404,
				)
			target_user_id = user.id
			for pk in passkeys:
				item: Dict[str, Any] = {"type": "public-key", "id": pk.credential_id}
				if pk.transports_json:
					try:
						t = json.loads(pk.transports_json)
						if isinstance(t, list) and t:
							item["transports"] = t
					except Exception:
						pass
				allow_credentials.append(item)
		else:
			raise ApiError(
				"PASSKEY_NOT_FOUND",
				"حساب فعالی با Passkey برای این شناسه یافت نشد.",
				http_status=404,
			)

	challenge_bytes = secrets.token_bytes(32)
	challenge_b64 = b64url_encode(challenge_bytes)
	challenge_id = secrets.token_urlsafe(24)

	row = WebAuthnChallenge(
		challenge_id=challenge_id,
		challenge=challenge_b64,
		purpose="login",
		user_id=target_user_id,
		rp_id=rp_id,
		expected_origin=expected_origin,
		expires_at=datetime.utcnow() + timedelta(seconds=CHALLENGE_TTL_SECONDS),
		ip_address=ip_address,
	)
	db.add(row)
	db.commit()

	options: Dict[str, Any] = {
		"challenge": challenge_b64,
		"rpId": rp_id,
		"timeout": CHALLENGE_TTL_SECONDS * 1000,
		"userVerification": "preferred",
	}
	if allow_credentials:
		options["allowCredentials"] = allow_credentials

	return {"challenge_id": challenge_id, "publicKey": options}


def verify_login_and_issue_session(
	db: Session,
	challenge_id: str,
	credential: Dict[str, Any],
	device_id: Optional[str] = None,
	user_agent: Optional[str] = None,
	ip: Optional[str] = None,
) -> Tuple[str, Optional[datetime], Dict[str, Any]]:
	challenge_row = _consume_challenge(db, challenge_id=challenge_id, purpose="login")

	response_obj = credential.get("response") or {}
	client_data_b64 = response_obj.get("clientDataJSON")
	auth_data_b64 = response_obj.get("authenticatorData")
	signature_b64 = response_obj.get("signature")
	raw_id_b64 = credential.get("rawId") or credential.get("id")

	if not client_data_b64 or not auth_data_b64 or not signature_b64 or not raw_id_b64:
		raise ApiError("WEBAUTHN_MISSING_FIELDS", "پاسخ احراز هویت Passkey ناقص است.", http_status=400)

	client_data_raw = _parse_client_data(
		client_data_b64=client_data_b64,
		expected_type="webauthn.get",
		expected_challenge=challenge_row.challenge,
		expected_origin=challenge_row.expected_origin,
	)

	credential_id_norm = b64url_encode(b64url_decode(str(raw_id_b64)))
	passkey = db.scalar(select(UserPasskey).where(UserPasskey.credential_id == credential_id_norm))
	if not passkey:
		raise ApiError("PASSKEY_NOT_FOUND", "این Passkey در سامانه ثبت نشده یا حذف شده است.", http_status=401)

	if challenge_row.user_id is not None and passkey.user_id != challenge_row.user_id:
		raise ApiError("PASSKEY_USER_MISMATCH", "این Passkey متعلق به کاربر انتخاب‌شده نیست.", http_status=401)

	user = db.get(User, passkey.user_id)
	if not user or not user.is_active:
		raise ApiError("USER_SUSPENDED", "این حساب کاربری غیرفعال یا مسدود شده است.", http_status=403)

	auth_data = b64url_decode(auth_data_b64)
	flags, new_sign_count, _ = _parse_authenticator_data(auth_data, expected_rp_id=challenge_row.rp_id)

	signed_data = auth_data + hashlib.sha256(client_data_raw).digest()
	signature = b64url_decode(signature_b64)
	if not _verify_signature(passkey.public_key_cose, passkey.cose_alg, signature, signed_data):
		raise ApiError("WEBAUTHN_INVALID_SIGNATURE", "امضای رمزنگاری Passkey نامعتبر است.", http_status=401)

	# حفاظت در برابر کلون شدن کلید امنیتی (SignCount rollback check)
	if (passkey.sign_count > 0 or new_sign_count > 0) and new_sign_count <= passkey.sign_count:
		raise ApiError(
			"WEBAUTHN_CLONE_DETECTED",
			"هشدار امنیتی: شمارنده Passkey معتبر نیست. لطفاً با رمز عبور وارد شوید.",
			http_status=401,
		)

	passkey.sign_count = new_sign_count
	passkey.backup_state = bool(flags & FLAG_BS)
	passkey.last_used_at = datetime.utcnow()

	api_key, key_hash = generate_api_key()
	api_repo = ApiKeyRepository(db)
	api_repo.create_session_key(
		user_id=user.id,
		key_hash=key_hash,
		device_id=device_id,
		user_agent=user_agent,
		ip=ip,
		expires_at=None,
	)

	user_dict = UserRepository(db).to_dict(user)
	user_dict["referral_code"] = getattr(user, "referral_code", None)
	return api_key, None, user_dict


def rename_user_passkey(db: Session, user_id: int, passkey_id: int, device_name: str) -> Dict[str, Any]:
	pk = db.query(UserPasskey).filter(UserPasskey.id == passkey_id, UserPasskey.user_id == user_id).first()
	if not pk:
		raise ApiError("PASSKEY_NOT_FOUND", "Passkey مورد نظر یافت نشد.", http_status=404)
	clean_name = (device_name or "").strip()[:128]
	if not clean_name:
		raise ApiError("INVALID_INPUT", "نام دستگاه نمی‌تواند خالی باشد.", http_status=400)
	pk.device_name = clean_name
	db.commit()
	db.refresh(pk)
	return serialize_passkey(pk)


def delete_user_passkey(db: Session, user_id: int, passkey_id: int) -> None:
	pk = db.query(UserPasskey).filter(UserPasskey.id == passkey_id, UserPasskey.user_id == user_id).first()
	if not pk:
		raise ApiError("PASSKEY_NOT_FOUND", "Passkey مورد نظر یافت نشد.", http_status=404)
	db.delete(pk)
	db.commit()
