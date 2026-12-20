"""Models for Office Automation (اتوماسیون اداری) plugin."""

from __future__ import annotations

from datetime import datetime
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from adapters.db.session import Base


class OfficeDepartment(Base):
	__tablename__ = "office_departments"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	name = Column(String(200), nullable=False)
	code = Column(String(50), nullable=True)
	parent_id = Column(Integer, ForeignKey("office_departments.id"), nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class OfficePosition(Base):
	__tablename__ = "office_positions"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	department_id = Column(Integer, ForeignKey("office_departments.id"), nullable=True)
	title = Column(String(200), nullable=False)
	user_id = Column(Integer, nullable=True, index=True)
	holder_name = Column(String(200), nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class OfficeLetter(Base):
	__tablename__ = "office_letters"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	letter_number = Column(String(100), nullable=False, index=True)
	letter_type = Column(String(30), nullable=False, default="internal")  # internal, incoming, outgoing
	subject = Column(String(300), nullable=False)
	body = Column(Text, nullable=True)
	priority = Column(String(30), nullable=False, default="normal")  # normal, urgent, immediate
	status = Column(String(30), nullable=False, default="draft")  # draft, sent, in_progress, archived, overdue
	sender_position_id = Column(Integer, ForeignKey("office_positions.id"), nullable=True)
	receiver_position_id = Column(Integer, ForeignKey("office_positions.id"), nullable=True)
	external_party = Column(String(250), nullable=True)
	due_date = Column(DateTime, nullable=True)
	created_by = Column(Integer, nullable=True)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
	updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class OfficeLetterReferral(Base):
	__tablename__ = "office_letter_referrals"

	id = Column(Integer, primary_key=True, index=True)
	business_id = Column(Integer, nullable=False, index=True)
	letter_id = Column(Integer, ForeignKey("office_letters.id"), nullable=False, index=True)
	from_position_id = Column(Integer, ForeignKey("office_positions.id"), nullable=True)
	to_position_id = Column(Integer, ForeignKey("office_positions.id"), nullable=True)
	referral_type = Column(String(30), nullable=False, default="action")  # action, cc, info
	note = Column(Text, nullable=True)
	is_read = Column(Integer, nullable=False, default=0)
	created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
