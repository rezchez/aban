"""Models for Fixed Assets (کنترل اموال و دارایی ثابت) plugin."""

from __future__ import annotations

from datetime import datetime
from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from adapters.db.session import Base


class FixedAssetCategory(Base):
	__tablename__ = "fixed_asset_categories"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	name = Column(String(200), nullable=False)
	depreciation_method = Column(String(30), nullable=False, default="straight_line")  # straight_line, declining_balance
	useful_life_months = Column(Integer, nullable=False, default=60)
	depreciation_rate = Column(Numeric(6, 2), nullable=False, default=20)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class FixedAsset(Base):
	__tablename__ = "fixed_assets"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	category_id = Column(Integer, ForeignKey("fixed_asset_categories.id"), nullable=True)
	plaque_number = Column(String(100), nullable=False, index=True)
	name = Column(String(250), nullable=False)
	location = Column(String(250), nullable=True)
	custodian_name = Column(String(200), nullable=True)
	purchase_date = Column(DateTime, default=datetime.utcnow, nullable=False)
	purchase_cost = Column(Numeric(18, 2), nullable=False, default=0)
	salvage_value = Column(Numeric(18, 2), nullable=False, default=0)
	accumulated_depreciation = Column(Numeric(18, 2), nullable=False, default=0)
	book_value = Column(Numeric(18, 2), nullable=False, default=0)
	status = Column(String(30), nullable=False, default="active")  # active, transferred, sold, scrapped
	notes = Column(Text, nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class FixedAssetEvent(Base):
	__tablename__ = "fixed_asset_events"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	asset_id = Column(Integer, ForeignKey("fixed_assets.id"), nullable=False, index=True)
	event_type = Column(String(30), nullable=False)  # acquisition, transfer, depreciation, disposal, scrap
	amount = Column(Numeric(18, 2), nullable=False, default=0)
	description = Column(Text, nullable=True)
	created_by = Column(Integer, nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class FixedAssetSettings(Base):
	__tablename__ = "fixed_asset_settings"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, unique=True, index=True)
	is_enabled = Column(Integer, nullable=False, default=1)
	depreciation_start_rule = Column(String(30), nullable=False, default="standard_11")  # standard_11, article_149
	idle_months_threshold = Column(Integer, nullable=False, default=6)
	tax_idle_reduction_percent = Column(Numeric(6, 2), nullable=False, default=30)
	accounting_idle_reduction_percent = Column(Numeric(6, 2), nullable=False, default=0)
	code_prefix = Column(String(20), nullable=False, default="FA")
	require_custodian = Column(Integer, nullable=False, default=0)
	input_vat_account = Column(String(50), nullable=False, default="10104")
	output_vat_account = Column(String(50), nullable=False, default="20101")
	opening_equity_account = Column(String(50), nullable=True)
	disposal_gain_account = Column(String(50), nullable=False, default="60206")
	disposal_loss_account = Column(String(50), nullable=False, default="70804")
	repair_expense_account = Column(String(50), nullable=False, default="70404")
	updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
