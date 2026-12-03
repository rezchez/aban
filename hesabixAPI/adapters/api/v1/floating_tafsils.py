from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Request, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import or_

from adapters.db.session import get_db
from app.core.responses import success_response, ApiError
from app.core.auth_dependency import get_current_user, AuthContext
from app.core.permissions import require_business_access
from adapters.db.models.floating_tafsil import FloatingTafsil

router = APIRouter(prefix="/businesses/{business_id}/floating-tafsils", tags=["تفضیل شناور"])


class FloatingTafsilCreate(BaseModel):
    level: int = Field(..., ge=2, le=3, description="سطح تفضیل شناور (2 یا 3)")
    code: str = Field(..., min_length=1, max_length=50, description="کد تفضیل")
    name: str = Field(..., min_length=1, max_length=255, description="عنوان تفضیل")
    description: Optional[str] = Field(default=None, description="توضیحات")
    is_active: bool = Field(default=True, description="وضعیت فعال بودن")


class FloatingTafsilUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=1, max_length=50)
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = Field(default=None)
    is_active: Optional[bool] = Field(default=None)


@router.get("", summary="لیست تفضیل‌های شناور کسب‌وکار")
@require_business_access("business_id")
async def list_floating_tafsils(
    business_id: int,
    request: Request,
    level: Optional[int] = Query(None, description="فیلتر بر اساس سطح تفضیل (۲ یا ۳)"),
    search: Optional[str] = Query(None, description="جستجو در کد و عنوان"),
    skip: int = Query(0, ge=0),
    take: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    query = db.query(FloatingTafsil).filter(FloatingTafsil.business_id == business_id)
    if level is not None:
        query = query.filter(FloatingTafsil.level == level)
    if search:
        s = f"%{search.strip()}%"
        query = query.filter(or_(FloatingTafsil.code.ilike(s), FloatingTafsil.name.ilike(s)))

    total = query.count()
    items = query.order_by(FloatingTafsil.level.asc(), FloatingTafsil.code.asc()).offset(skip).limit(take).all()

    data = [
        {
            "id": item.id,
            "business_id": item.business_id,
            "level": item.level,
            "code": item.code,
            "name": item.name,
            "description": item.description,
            "is_active": item.is_active,
            "created_at": item.created_at,
            "updated_at": item.updated_at,
        }
        for item in items
    ]

    return success_response(
        data={"items": data, "total": total, "skip": skip, "take": take},
        request=request,
        message="FLOATING_TAFSILS_FETCHED"
    )


@router.post("", summary="ایجاد تفضیل شناور جدید")
@require_business_access("business_id")
async def create_floating_tafsil(
    business_id: int,
    body: FloatingTafsilCreate,
    request: Request,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    # Check uniqueness
    existing = db.query(FloatingTafsil).filter(
        FloatingTafsil.business_id == business_id,
        FloatingTafsil.level == body.level,
        FloatingTafsil.code == body.code.strip()
    ).first()
    if existing:
        raise ApiError("DUPLICATE_CODE", "کد تفضیل در این سطح قبلا ثبت شده است", http_status=400)

    item = FloatingTafsil(
        business_id=business_id,
        level=body.level,
        code=body.code.strip(),
        name=body.name.strip(),
        description=body.description,
        is_active=body.is_active,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    return success_response(
        data={
            "id": item.id,
            "business_id": item.business_id,
            "level": item.level,
            "code": item.code,
            "name": item.name,
            "description": item.description,
            "is_active": item.is_active,
        },
        request=request,
        message="FLOATING_TAFSIL_CREATED"
    )


@router.put("/{item_id}", summary="ویرایش تفضیل شناور")
@require_business_access("business_id")
async def update_floating_tafsil(
    business_id: int,
    item_id: int,
    body: FloatingTafsilUpdate,
    request: Request,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    item = db.query(FloatingTafsil).filter(
        FloatingTafsil.id == item_id,
        FloatingTafsil.business_id == business_id
    ).first()
    if not item:
        raise ApiError("NOT_FOUND", "تفضیل مورد نظر یافت نشد", http_status=404)

    if body.code is not None and body.code.strip() != item.code:
        dup = db.query(FloatingTafsil).filter(
            FloatingTafsil.business_id == business_id,
            FloatingTafsil.level == item.level,
            FloatingTafsil.code == body.code.strip(),
            FloatingTafsil.id != item.id
        ).first()
        if dup:
            raise ApiError("DUPLICATE_CODE", "کد تفضیل تکراری است", http_status=400)
        item.code = body.code.strip()

    if body.name is not None:
        item.name = body.name.strip()
    if body.description is not None:
        item.description = body.description
    if body.is_active is not None:
        item.is_active = body.is_active

    db.commit()
    db.refresh(item)

    return success_response(
        data={
            "id": item.id,
            "business_id": item.business_id,
            "level": item.level,
            "code": item.code,
            "name": item.name,
            "description": item.description,
            "is_active": item.is_active,
        },
        request=request,
        message="FLOATING_TAFSIL_UPDATED"
    )
