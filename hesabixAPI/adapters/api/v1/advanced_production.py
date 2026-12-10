"""API endpoints for Advanced Production (تولید پیشرفته) plugin."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, Path, Request
from sqlalchemy.orm import Session

from adapters.db.models.advanced_production import (
	BillOfMaterial,
	BillOfMaterialItem,
	ProductionLine,
	ProductionOrder,
)
from adapters.db.session import get_db
from app.core.advanced_production_plugin_dependency import require_advanced_production_plugin_active
from app.core.auth_dependency import AuthContext, get_current_user
from app.core.responses import ApiError, success_response

router = APIRouter(prefix="/businesses/{business_id}/advanced-production", tags=["Advanced Production"])


@router.get("/lines")
def list_lines(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(ProductionLine)
		.filter(ProductionLine.business_id == business_id)
		.order_by(ProductionLine.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"name": r.name,
				"code": r.code,
				"capacity_per_day": float(r.capacity_per_day or 0),
				"is_active": bool(r.is_active),
			}
			for r in rows
		],
		request,
	)


@router.post("/lines")
def create_line(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	name = (payload.get("name") or "").strip()
	if not name:
		raise ApiError("INVALID_NAME", "نام خط تولید الزامی است", http_status=400)
	row = ProductionLine(
		business_id=business_id,
		name=name,
		code=payload.get("code"),
		capacity_per_day=Decimal(str(payload.get("capacity_per_day") or 0)),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "name": row.name}, request)


@router.get("/boms")
def list_boms(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(BillOfMaterial)
		.filter(BillOfMaterial.business_id == business_id)
		.order_by(BillOfMaterial.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"code": r.code,
				"product_name": r.product_name,
				"output_quantity": float(r.output_quantity or 1),
				"estimated_cost": float(r.estimated_cost or 0),
			}
			for r in rows
		],
		request,
	)


@router.post("/boms")
def create_bom(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	product_name = (payload.get("product_name") or "").strip()
	if not product_name:
		raise ApiError("INVALID_NAME", "نام محصول نهایی الزامی است", http_status=400)
	count = db.query(BillOfMaterial).filter(BillOfMaterial.business_id == business_id).count()
	code = (payload.get("code") or "").strip() or f"BOM-{count + 1:04d}"
	row = BillOfMaterial(
		business_id=business_id,
		code=code,
		product_name=product_name,
		output_quantity=Decimal(str(payload.get("output_quantity") or 1)),
		estimated_cost=Decimal(str(payload.get("estimated_cost") or 0)),
		notes=payload.get("notes"),
	)
	db.add(row)
	db.flush()
	for item in payload.get("items") or []:
		db.add(
			BillOfMaterialItem(
				bom_id=row.id,
				material_name=item.get("material_name") or "ماده اولیه",
				quantity=Decimal(str(item.get("quantity") or 1)),
				unit=item.get("unit"),
				unit_cost=Decimal(str(item.get("unit_cost") or 0)),
			)
		)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "code": row.code, "product_name": row.product_name}, request)


@router.get("/orders")
def list_orders(
	request: Request,
	business_id: int = Path(...),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	rows = (
		db.query(ProductionOrder)
		.filter(ProductionOrder.business_id == business_id)
		.order_by(ProductionOrder.id.desc())
		.all()
	)
	return success_response(
		[
			{
				"id": r.id,
				"order_number": r.order_number,
				"product_name": r.product_name,
				"planned_quantity": float(r.planned_quantity or 0),
				"produced_quantity": float(r.produced_quantity or 0),
				"waste_quantity": float(r.waste_quantity or 0),
				"total_cost": float(r.total_cost or 0),
				"status": r.status,
			}
			for r in rows
		],
		request,
	)


@router.post("/orders")
def create_order(
	request: Request,
	business_id: int = Path(...),
	payload: Dict[str, Any] = Body(...),
	ctx: AuthContext = Depends(get_current_user),
	_plugin=Depends(require_advanced_production_plugin_active("business_id")),
	db: Session = Depends(get_db),
) -> dict:
	product_name = (payload.get("product_name") or "").strip()
	if not product_name:
		raise ApiError("INVALID_NAME", "نام محصول الزامی است", http_status=400)
	count = db.query(ProductionOrder).filter(ProductionOrder.business_id == business_id).count()
	order_number = payload.get("order_number") or f"PO-{datetime.utcnow().strftime('%Y%m')}-{count + 1:04d}"
	row = ProductionOrder(
		business_id=business_id,
		order_number=order_number,
		bom_id=payload.get("bom_id"),
		line_id=payload.get("line_id"),
		product_name=product_name,
		planned_quantity=Decimal(str(payload.get("planned_quantity") or 1)),
		produced_quantity=Decimal(str(payload.get("produced_quantity") or 0)),
		waste_quantity=Decimal(str(payload.get("waste_quantity") or 0)),
		total_cost=Decimal(str(payload.get("total_cost") or 0)),
		status=payload.get("status") or "planned",
		created_by=ctx.get_user_id(),
	)
	db.add(row)
	db.commit()
	db.refresh(row)
	return success_response({"id": row.id, "order_number": row.order_number, "status": row.status}, request)
