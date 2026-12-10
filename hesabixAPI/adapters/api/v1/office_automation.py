"""API endpoints for Office Automation (اتوماسیون اداری) plugin."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, Depends, Path, Query, Request
from sqlalchemy.orm import Session

from adapters.db.models.office_automation import (
	OfficeDepartment,
	OfficeLetter,
	OfficeLetterReferral,
	OfficePosition,
)
from adapters.db.session import get_db
from app.core.auth_dependency import AuthContext, get_current_user
from app.core.office_automation_plugin_dependency import require_office_automation_plugin_active
from app.core.responses import ApiError, success_response

router = APIRouter(prefix="/businesses/{business_id}/office-automation", tags=["Office Automation"])


@router.get("/departments")
def list_departments(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(OfficeDepartment)
		.filter(OfficeDepartment.business_id == business_id)
		.order_by(OfficeDepartment.id.desc())
		.all()
	)
	return success_response(
		[{"id": r.id, "name": r.name, "code": r.code, "parent_id": r.parent_id} for r in rows],
		request,
	)


@router.post("/departments")
def create_department(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	name = (payload.get("name") or "").strip()
	if not name:
		raise ApiError("INVALID_NAME", "نام واحد سازمانی الزامی است", http_status=400)
	row = OfficeDepartment(
		business_id=business_id,
		name=name,
		code=payload.get("code"),
		parent_id=payload.get("parent_id"),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "name": row.name, "code": row.code}, request)


@router.get("/positions")
def list_positions(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(OfficePosition)
		.filter(OfficePosition.business_id == business_id)
		.order_by(OfficePosition.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"title": r.title,
				"department_id": r.department_id,
				"holder_name": r.holder_name,
				"user_id": r.user_id,
			}
			for r in rows
		],
		request,
	)


@router.post("/positions")
def create_position(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	title = (payload.get("title") or "").strip()
	if not title:
		raise ApiError("INVALID_TITLE", "عنوان سمت الزامی است", http_status=400)
	row = OfficePosition(
		business_id=business_id,
		department_id=payload.get("department_id"),
		title=title,
		holder_name=payload.get("holder_name"),
		user_id=payload.get("user_id"),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "title": row.title, "holder_name": row.holder_name}, request)


@router.get("/letters")
def list_letters(
	request: Request,
	business_id: int = Path(...),
	letter_type: Optional[str] = Query(None),
	status: Optional[str] = Query(None),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	q = db.query(OfficeLetter).filter(OfficeLetter.business_id == business_id)
	if letter_type:
		q = q.filter(OfficeLetter.letter_type == letter_type)
	if status:
		q = q.filter(OfficeLetter.status == status)
	rows = q.order_by(OfficeLetter.id.desc()).all()
	return success_response(
		[
			{
				"id": r.id,
				"letter_number": r.letter_number,
				"letter_type": r.letter_type,
				"subject": r.subject,
				"body": r.body,
				"priority": r.priority,
				"status": r.status,
				"external_party": r.external_party,
				"created_at": r.created_at.isoformat() if r.created_at else None,
			}
			for r in rows
		],
		request,
	)


@router.post("/letters")
def create_letter(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	subject = (payload.get("subject") or "").strip()
	if not subject:
		raise ApiError("INVALID_SUBJECT", "موضوع نامه الزامی است", http_status=400)
	count = db.query(OfficeLetter).filter(OfficeLetter.business_id == business_id).count()
	letter_number = payload.get("letter_number") or f"OA-{datetime.utcnow().strftime('%Y%m')}-{count + 1:04d}"
	row = OfficeLetter(
		business_id=business_id,
		letter_number=letter_number,
		letter_type=payload.get("letter_type") or "internal",
		subject=subject,
		body=payload.get("body"),
		priority=payload.get("priority") or "normal",
		status=payload.get("status") or "sent",
		sender_position_id=payload.get("sender_position_id"),
		receiver_position_id=payload.get("receiver_position_id"),
		external_party=payload.get("external_party"),
		created_by=ctx.get_user_id(),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response(
		{
			"id": row.id,
			"letter_number": row.letter_number,
			"subject": row.subject,
			"status": row.status,
		},
		request,
	)


@router.post("/letters/{letter_id}/refer")
def refer_letter(
	request: Request,
	business_id: int = Path(...),
	letter_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_office_automation_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	letter = (
		db.query(OfficeLetter)
		.filter(OfficeLetter.id == letter_id, OfficeLetter.business_id == business_id)
		.first()
	)
	if not letter:
		raise ApiError("LETTER_NOT_FOUND", "نامه یافت نشد", http_status=404)
	ref = OfficeLetterReferral(
		business_id=business_id,
		letter_id=letter_id,
		from_position_id=payload.get("from_position_id"),
		to_position_id=payload.get("to_position_id"),
		referral_type=payload.get("referral_type") or "action",
		note=payload.get("note"),
	)
	letter.status = "in_progress"
	db.add(ref)
	db.commit()
	db.refresh(ref)
	return success_response({"id": ref.id, "letter_id": letter_id, "status": letter.status}, request)
