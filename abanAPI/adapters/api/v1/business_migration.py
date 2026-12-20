from __future__ import annotations

import io
import logging
from typing import Any, Dict, List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from adapters.db.models.business_migration_log import BusinessMigrationLog
from adapters.db.session import get_db
from app.core.auth_dependency import AuthContext, get_current_user
from app.core.permissions import require_business_access_dep, require_business_management_dep
from app.core.responses import ApiError, success_response
from app.services.migration_service import (
    analyze_migration,
    execute_migration,
    generate_excel_migration_template,
    get_migration_profiles,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/businesses/{business_id}/migration", tags=["مهاجرت و استقرار داده‌ها"])


@router.get("/profiles", dependencies=[Depends(require_business_access_dep)])
async def list_profiles(
    request: Request,
    business_id: int,
    ctx: AuthContext = Depends(get_current_user),
):
    """دریافت فهرست نرم‌افزارهای مبدأ پشتیبانی‌شده برای مهاجرت اطلاعات."""
    profiles = get_migration_profiles()
    return success_response(profiles, request=request)


@router.get("/template", dependencies=[Depends(require_business_access_dep)])
async def download_template(
    business_id: int,
    ctx: AuthContext = Depends(get_current_user),
):
    """دانلود فایل اکسل استاندارد مهاجرت به حسابیکس."""
    excel_bytes = generate_excel_migration_template()
    filename = "Hesabix_Migration_Template.xlsx"
    encoded_filename = quote("قالب_استاندارد_مهاجرت_به_حسابیکس.xlsx")

    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"; filename*=UTF-8\'\'{encoded_filename}'
        },
    )


@router.post("/analyze", dependencies=[Depends(require_business_management_dep)])
async def analyze_backup_file(
    request: Request,
    business_id: int,
    file: UploadFile = File(...),
    source_system: str = Form("universal_excel"),
    fiscal_year_id: int = Form(...),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """تحلیل هوشمند فایل بکاپ/اکسل و مقایسه آن با رکوردهای موجود کسب‌وکار (Pre-flight Analysis)."""
    file_bytes = await file.read()
    if not file_bytes:
        raise ApiError("EMPTY_FILE", "فایل بارگذاری شده خالی است", http_status=400)

    try:
        summary = analyze_migration(
            db=db,
            business_id=business_id,
            fiscal_year_id=fiscal_year_id,
            file_bytes=file_bytes,
            filename=file.filename or "migration_file",
            source_system=source_system,
        )
        return success_response(summary, request=request)
    except Exception as e:
        logger.exception(f"Migration analysis failed: {e}")
        raise ApiError("ANALYSIS_FAILED", f"خطا در تحلیل فایل مهاجرت: {str(e)}", http_status=400)


@router.post("/execute", dependencies=[Depends(require_business_management_dep)])
async def run_migration(
    request: Request,
    business_id: int,
    file: UploadFile = File(...),
    source_system: str = Form("universal_excel"),
    fiscal_year_id: int = Form(...),
    is_incremental: bool = Form(True),
    auto_create_opening_balance: bool = Form(False),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """اجرای عملیات استقرار اطلاعات به همراه پشتیبانی از حالت افزایشی (ادامه بکاپ قبل)."""
    file_bytes = await file.read()
    if not file_bytes:
        raise ApiError("EMPTY_FILE", "فایل بارگذاری شده خالی است", http_status=400)

    user_id = ctx.get_user_id()
    result = execute_migration(
        db=db,
        user_id=user_id,
        business_id=business_id,
        fiscal_year_id=fiscal_year_id,
        file_bytes=file_bytes,
        filename=file.filename or "migration_file",
        source_system=source_system,
        is_incremental=is_incremental,
        auto_create_opening_balance=auto_create_opening_balance,
    )
    return success_response(result, request=request)


@router.get("/history", dependencies=[Depends(require_business_access_dep)])
async def migration_history(
    request: Request,
    business_id: int,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """تاریخچه عملیات مهاجرت انجام‌شده برای این کسب‌وکار."""
    logs = (
        db.query(BusinessMigrationLog)
        .filter(BusinessMigrationLog.business_id == business_id)
        .order_by(BusinessMigrationLog.created_at.desc())
        .limit(50)
        .all()
    )
    items = []
    for l in logs:
        items.append({
            "id": l.id,
            "source_system": l.source_system,
            "file_name": l.file_name,
            "status": l.status,
            "is_incremental": l.is_incremental,
            "stats": l.stats or {},
            "error_message": l.error_message,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        })
    return success_response(items, request=request)
