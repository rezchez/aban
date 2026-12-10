"""Models for Advanced Production (تولید پیشرفته - BOM و سفارش ساخت) plugin."""

from __future__ import annotations

from datetime import datetime
from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from adapters.db.session import Base


class ProductionLine(Base):
	__tablename__ = "production_lines"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	name = Column(String(200), nullable=False)
	code = Column(String(50), nullable=True)
	capacity_per_day = Column(Numeric(14, 2), nullable=False, default=0)
	is_active = Column(Integer, nullable=False, default=1)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class BillOfMaterial(Base):
	__tablename__ = "production_boms"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	code = Column(String(100), nullable=False, index=True)
	product_name = Column(String(250), nullable=False)
	output_quantity = Column(Numeric(14, 4), nullable=False, default=1)
	estimated_cost = Column(Numeric(18, 2), nullable=False, default=0)
	notes = Column(Text, nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class BillOfMaterialItem(Base):
	__tablename__ = "production_bom_items"

	id = Column(Integer, primary_key=True, index=True)
	bom_id = Column(Integer, ForeignKey("production_boms.id"), nullable=False, index=True)
	material_name = Column(String(250), nullable=False)
	quantity = Column(Numeric(14, 4), nullable=False, default=1)
	unit = Column(String(50), nullable=True)
	unit_cost = Column(Numeric(18, 2), nullable=False, default=0)


class ProductionOrder(Base):
	__tablename__ = "production_orders"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	order_number = Column(String(100), nullable=False, index=True)
	bom_id = Column(Integer, ForeignKey("production_boms.id"), nullable=True)
	line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=True)
	product_name = Column(String(250), nullable=False)
	planned_quantity = Column(Numeric(14, 4), nullable=False, default=1)
	produced_quantity = Column(Numeric(14, 4), nullable=False, default=0)
	waste_quantity = Column(Numeric(14, 4), nullable=False, default=0)
	total_cost = Column(Numeric(18, 2), nullable=False, default=0)
	status = Column(String(30), nullable=False, default="planned")  # planned, in_progress, completed, cancelled
	created_by = Column(Integer, nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
