# -*- coding: utf-8 -*-
"""مدل‌های پایگاه داده برای گروه‌های کاری دسترسی و اعضای آن‌ها (Permission Workgroups & Members)"""

from __future__ import annotations
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import Integer, String, Text, Boolean, JSON, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from adapters.db.session import Base


class PermissionWorkgroup(Base):
    """مدل گروه کاری و دسته مجوزهای اشتراکی"""
    __tablename__ = "permission_workgroups"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    business_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    slug: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    icon: Mapped[str] = mapped_column(String(32), default="👥", nullable=False)
    color: Mapped[str] = mapped_column(String(32), default="#0F4C81", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    # ساختار ماتریس دسترسی به ریزترین جزییات
    permissions: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    # روابط
    members: Mapped[list[PermissionWorkgroupMember]] = relationship(
        "PermissionWorkgroupMember",
        back_populates="workgroup",
        cascade="all, delete-orphan",
        lazy="selectin"
    )

    def to_dict(self, include_members: bool = False) -> Dict[str, Any]:
        raw_perms = dict(self.permissions or {})
        app_perms = raw_perms.get("_app_permissions") if isinstance(raw_perms.get("_app_permissions"), dict) else {}
        data = {
            "id": self.id,
            "business_id": self.business_id,
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "icon": self.icon,
            "color": self.color,
            "is_active": self.is_active,
            "permissions": raw_perms,
            "app_permissions": app_perms,
            "created_by_user_id": self.created_by_user_id,
            "members_count": len(self.members) if self.members is not None else 0,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_members and self.members is not None:
            data["members"] = [m.to_dict() for m in self.members]
        return data


class PermissionWorkgroupMember(Base):
    """عضویت کاربر در گروه کاری (با پشتیبانی از تاریخ انقضا و تعلیق عضویت)"""
    __tablename__ = "permission_workgroup_members"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    workgroup_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("permission_workgroups.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    business_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("businesses.id", ondelete="CASCADE"), nullable=True, index=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    # دسترسی مدت‌دار: تاریخ انقضای عضویت؛ None = بدون انقضا (نامحدود)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    assigned_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    # روابط
    workgroup: Mapped[PermissionWorkgroup] = relationship(
        "PermissionWorkgroup", back_populates="members"
    )

    __table_args__ = (
        UniqueConstraint("workgroup_id", "user_id", "business_id", name="uq_workgroup_user_business"),
    )

    @property
    def is_expired(self) -> bool:
        if not self.expires_at:
            return False
        return datetime.utcnow() > self.expires_at

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "workgroup_id": self.workgroup_id,
            "user_id": self.user_id,
            "business_id": self.business_id,
            "is_active": self.is_active and not self.is_expired,
            "is_suspended": not self.is_active,
            "is_expired": self.is_expired,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "assigned_by_user_id": self.assigned_by_user_id,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
