from __future__ import annotations

from datetime import datetime
from sqlalchemy import String, Integer, DateTime, Boolean, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from adapters.db.session import Base


class FloatingTafsil(Base):
    """
    مدل تفضیل شناور سطوح ۲ و ۳ (مراکز، مدارس، سال‌های تحصیلی، قراردادها و...)
    """
    __tablename__ = "floating_tafsils"
    __table_args__ = (
        UniqueConstraint("business_id", "level", "code", name="uq_floating_tafsils_business_level_code"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    business_id: Mapped[int] = mapped_column(Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    level: Mapped[int] = mapped_column(Integer, nullable=False, default=2, index=True, comment="سطح تفضیل شناور: 2 یا 3")
    code: Mapped[str] = mapped_column(String(50), nullable=False, index=True, comment="کد تفضیل شناور")
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True, comment="نام / عنوان تفضیل شناور")
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="توضیحات تکمیلی")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    business = relationship("Business")
