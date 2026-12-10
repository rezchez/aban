"""API endpoints for Fixed Assets (کنترل اموال و دارایی ثابت) plugin."""

from __future__ import annotations

from decimal import Decimal
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, Path, Request
from sqlalchemy.orm import Session

from adapters.db.models.fixed_assets import FixedAsset, FixedAssetCategory, FixedAssetEvent, FixedAssetSettings
from adapters.db.session import get_db
from app.core.auth_dependency import AuthContext, get_current_user
from app.core.fixed_assets_plugin_dependency import require_fixed_assets_plugin_active
from app.core.responses import ApiError, success_response

router = APIRouter(prefix="/businesses/{business_id}/fixed-assets", tags=["Fixed Assets"])


@router.get("/categories")
def list_categories(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(FixedAssetCategory)
		.filter(FixedAssetCategory.business_id == business_id)
		.order_by(FixedAssetCategory.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"name": r.name,
				"depreciation_method": r.depreciation_method,
				"useful_life_months": r.useful_life_months,
				"depreciation_rate": float(r.depreciation_rate or 0),
			}
			for r in rows
		],
		request,
	)


@router.post("/categories")
def create_category(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	name = (payload.get("name") or "").strip()
	if not name:
		raise ApiError("INVALID_NAME", "نام گروه دارایی الزامی است", http_status=400)
	row = FixedAssetCategory(
		business_id=business_id,
		name=name,
		depreciation_method=payload.get("depreciation_method") or "straight_line",
		useful_life_months=int(payload.get("useful_life_months") or 60),
		depreciation_rate=Decimal(str(payload.get("depreciation_rate") or 20)),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "name": row.name}, request)


@router.get("/assets")
def list_assets(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(FixedAsset)
		.filter(FixedAsset.business_id == business_id)
		.order_by(FixedAsset.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"plaque_number": r.plaque_number,
				"name": r.name,
				"category_id": r.category_id,
				"location": r.location,
				"custodian_name": r.custodian_name,
				"purchase_cost": float(r.purchase_cost or 0),
				"salvage_value": float(r.salvage_value or 0),
				"accumulated_depreciation": float(r.accumulated_depreciation or 0),
				"book_value": float(r.book_value or 0),
				"status": r.status,
			}
			for r in rows
		],
		request,
	)


@router.post("/assets")
def create_asset(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	name = (payload.get("name") or "").strip()
	if not name:
		raise ApiError("INVALID_NAME", "نام دارایی الزامی است", http_status=400)
	count = db.query(FixedAsset).filter(FixedAsset.business_id == business_id).count()
	plaque = (payload.get("plaque_number") or "").strip() or f"FA-{count + 1:05d}"
	cost = Decimal(str(payload.get("purchase_cost") or 0))
	salvage = Decimal(str(payload.get("salvage_value") or 0))
	row = FixedAsset(
		business_id=business_id,
		category_id=payload.get("category_id"),
		plaque_number=plaque,
		name=name,
		location=payload.get("location"),
		custodian_name=payload.get("custodian_name"),
		purchase_cost=cost,
		salvage_value=salvage,
		accumulated_depreciation=Decimal("0"),
		book_value=cost,
		status="active",
		notes=payload.get("notes"),
	)
	db.add(row)
	db.flush()
	db.add(
		FixedAssetEvent(
			business_id=business_id,
			asset_id=row.id,
			event_type="acquisition",
			amount=cost,
			description="ثبت تحصیل دارایی ثابت",
			created_by=ctx.get_user_id(),
		)
	)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "plaque_number": row.plaque_number, "name": row.name}, request)


@router.post("/assets/{asset_id}/depreciate")
def depreciate_asset(
	request: Request,
	business_id: int = Path(...),
	asset_id: int = Path(...),
	payload: Dict[str, Any] = Body(default={}),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	asset = (
		db.query(FixedAsset)
		.filter(FixedAsset.id == asset_id, FixedAsset.business_id == business_id)
		.first()
	)
	if not asset:
		raise ApiError("ASSET_NOT_FOUND", "دارایی یافت نشد", http_status=404)
	months = int(payload.get("months") or 1)
	depreciable = max(Decimal("0"), (asset.purchase_cost or Decimal("0")) - (asset.salvage_value or Decimal("0")))
	monthly = depreciable / Decimal("60")
	amount = min(monthly * Decimal(months), max(Decimal("0"), (asset.book_value or Decimal("0")) - (asset.salvage_value or Decimal("0"))))
	asset.accumulated_depreciation = (asset.accumulated_depreciation or Decimal("0")) + amount
	asset.book_value = max(Decimal("0"), (asset.purchase_cost or Decimal("0")) - asset.accumulated_depreciation)
	db.add(
		FixedAssetEvent(
			business_id=business_id,
			asset_id=asset.id,
			event_type="depreciation",
			amount=amount,
			description=f"محاسبه استهلاک {months} ماهه",
			created_by=ctx.get_user_id(),
		)
	)
	db.commit()
	return success_response(
		{
			"asset_id": asset.id,
			"depreciated_amount": float(amount),
			"book_value": float(asset.book_value),
		},
		request,
	)


@router.get("/assets/{asset_id}/events")
def list_asset_events(
	request: Request,
	business_id: int = Path(...),
	asset_id: int = Path(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(FixedAssetEvent)
		.filter(
			FixedAssetEvent.business_id == business_id,
			FixedAssetEvent.asset_id == asset_id,
		)
		.order_by(FixedAssetEvent.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"event_type": r.event_type,
				"amount": float(r.amount or 0),
				"description": r.description,
				"created_at": r.created_at.isoformat() if r.created_at else None,
			}
			for r in rows
		],
		request,
	)


@router.post("/assets/{asset_id}/events")
def create_asset_event(
	request: Request,
	business_id: int = Path(...),
	asset_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	asset = (
		db.query(FixedAsset)
		.filter(FixedAsset.id == asset_id, FixedAsset.business_id == business_id)
		.first()
	)
	if not asset:
		raise ApiError("ASSET_NOT_FOUND", "دارایی یافت نشد", http_status=404)
	event_type = (payload.get("event_type") or "transfer").strip()
	if event_type == "transfer":
		if payload.get("location"):
			asset.location = payload.get("location")
		if payload.get("custodian_name"):
			asset.custodian_name = payload.get("custodian_name")
		asset.status = "transferred"
	elif event_type in ("disposal", "sold"):
		asset.status = "sold"
	elif event_type == "scrap":
		asset.status = "scrapped"
	ev = FixedAssetEvent(
		business_id=business_id,
		asset_id=asset.id,
		event_type=event_type,
		amount=Decimal(str(payload.get("amount") or 0)),
		description=payload.get("description") or f"ثبت رویداد {event_type}",
		created_by=ctx.get_user_id(),
	)
	db.add(ev)
	db.commit()
	db.refresh(ev)
	return success_response({"id": ev.id, "status": asset.status}, request)


@router.post("/depreciate-month")
def depreciate_month_all(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(default={}),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	assets = (
		db.query(FixedAsset)
		.filter(FixedAsset.business_id == business_id, FixedAsset.status == "active")
		.all()
	)
	processed = 0
	total_dep = Decimal("0")
	month_label = payload.get("month") or "ماه جاری"
	for asset in assets:
		depreciable = max(Decimal("0"), (asset.purchase_cost or Decimal("0")) - (asset.salvage_value or Decimal("0")))
		monthly = depreciable / Decimal("60")
		amount = min(monthly, max(Decimal("0"), (asset.book_value or Decimal("0")) - (asset.salvage_value or Decimal("0"))))
		if amount <= 0:
			continue
		asset.accumulated_depreciation = (asset.accumulated_depreciation or Decimal("0")) + amount
		asset.book_value = max(Decimal("0"), (asset.purchase_cost or Decimal("0")) - asset.accumulated_depreciation)
		db.add(
			FixedAssetEvent(
				business_id=business_id,
				asset_id=asset.id,
				event_type="depreciation",
				amount=amount,
				description=f"محاسبه استهلاک ماه ({month_label})",
				created_by=ctx.get_user_id(),
			)
		)
		processed += 1
		total_dep += amount
	db.commit()
	return success_response(
		{"processed_assets": processed, "total_depreciated": float(total_dep)},
		request,
	)


@router.post("/categories/seed-defaults")
def seed_default_categories(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	defaults = [
		("زمین (land)", "straight_line", 0, 0),
		("ساختمان (building)", "straight_line", 240, 5),
		("وسایل نقلیه (vehicle)", "straight_line", 60, 20),
		("اثاثیه (furniture)", "straight_line", 60, 20),
	]
	existing = {
		r.name
		for r in db.query(FixedAssetCategory)
		.filter(FixedAssetCategory.business_id == business_id)
		.all()
	}
	created = 0
	for name, method, life, rate in defaults:
		if name not in existing:
			db.add(
				FixedAssetCategory(
					business_id=business_id,
					name=name,
					depreciation_method=method,
					useful_life_months=life,
					depreciation_rate=Decimal(str(rate)),
				)
			)
			created += 1
	db.commit()
	return success_response({"created": created}, request)


@router.get("/settings")
def get_settings(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	s = db.query(FixedAssetSettings).filter(FixedAssetSettings.business_id == business_id).first()
	if not s:
		s = FixedAssetSettings(business_id=business_id)
		db.add(s)
		db.commit()
		db.refresh(s)
	return success_response(
		{
			"is_enabled": bool(s.is_enabled),
			"depreciation_start_rule": s.depreciation_start_rule,
			"idle_months_threshold": s.idle_months_threshold,
			"tax_idle_reduction_percent": float(s.tax_idle_reduction_percent or 30),
			"accounting_idle_reduction_percent": float(s.accounting_idle_reduction_percent or 0),
			"code_prefix": s.code_prefix,
			"require_custodian": bool(s.require_custodian),
			"input_vat_account": s.input_vat_account,
			"output_vat_account": s.output_vat_account,
			"opening_equity_account": s.opening_equity_account or "",
			"disposal_gain_account": s.disposal_gain_account,
			"disposal_loss_account": s.disposal_loss_account,
			"repair_expense_account": s.repair_expense_account,
		},
		request,
	)


@router.put("/settings")
def update_settings(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_fixed_assets_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	s = db.query(FixedAssetSettings).filter(FixedAssetSettings.business_id == business_id).first()
	if not s:
		s = FixedAssetSettings(business_id=business_id)
		db.add(s)
	if "is_enabled" in payload:
		s.is_enabled = 1 if payload["is_enabled"] else 0
	if "depreciation_start_rule" in payload:
		s.depreciation_start_rule = payload["depreciation_start_rule"]
	if "idle_months_threshold" in payload:
		s.idle_months_threshold = int(payload["idle_months_threshold"] or 6)
	if "tax_idle_reduction_percent" in payload:
		s.tax_idle_reduction_percent = Decimal(str(payload["tax_idle_reduction_percent"] or 30))
	if "accounting_idle_reduction_percent" in payload:
		s.accounting_idle_reduction_percent = Decimal(str(payload["accounting_idle_reduction_percent"] or 0))
	if "code_prefix" in payload:
		s.code_prefix = (payload["code_prefix"] or "FA").strip()
	if "require_custodian" in payload:
		s.require_custodian = 1 if payload["require_custodian"] else 0
	for k in (
		"input_vat_account",
		"output_vat_account",
		"opening_equity_account",
		"disposal_gain_account",
		"disposal_loss_account",
		"repair_expense_account",
	):
		if k in payload:
			setattr(s, k, payload[k])
	db.commit()
	return success_response({"saved": True}, request)
