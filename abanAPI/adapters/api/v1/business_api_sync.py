from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from adapters.db.session import get_db
from app.core.auth_dependency import AuthContext, get_current_user
from app.core.permissions import require_business_access_dep, require_business_management_dep
from app.core.responses import ApiError, success_response
from app.services.job_manager import JobManager
from app.services.legacy_import.preview_service import LegacyImportOptions, preview_legacy_import
from app.services.legacy_import.v2_client import (
    HesabixV2Client,
    DEFAULT_ABAN_SERVER_URL,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/businesses/{business_id}/api-sync",
    tags=["اتصال به API و دریافت اطلاعات"],
)


def is_v2_api(server_url: str, api_key: str) -> bool:
    key = (api_key or "").strip()
    url = (server_url or "").strip().lower()
    if key.startswith("hsx_") or key.startswith("ak_"):
        return True
    if "hsxn" in url or "/api/v1" in url:
        return True
    return False


class ApiSyncPreviewRequest(BaseModel):
    provider: str = Field(default="hesabix", description="سرویس مبدأ (مثلاً hesabix)")
    server_url: str = Field(default=DEFAULT_ABAN_SERVER_URL, description="آدرس API آبان")
    api_key: str = Field(..., description="کلید API جهت اتصال")
    source_business_id: Optional[int] = Field(default=None, description="شناسه کسب‌وکار مبدأ در حسابیکس")


class ApiSyncOptionsSchema(BaseModel):
    import_persons: bool = Field(default=True, description="دریافت و بروزرسانی اشخاص")
    import_products: bool = Field(default=True, description="دریافت و بروزرسانی کالاها و خدمات")
    import_banks: bool = Field(default=True, description="دریافت و بروزرسانی حساب‌های بانکی و صندوق")
    import_warehouses: bool = Field(default=True, description="دریافت و بروزرسانی انبارها")
    import_documents: bool = Field(default=True, description="دریافت و بروزرسانی اسناد و فاکتورها")
    import_files: bool = Field(default=False, description="دریافت لوگو و مهر")


class ApiSyncExecuteRequest(BaseModel):
    provider: str = Field(default="hesabix", description="سرویس مبدأ (مثلاً hesabix)")
    server_url: str = Field(default=DEFAULT_ABAN_SERVER_URL, description="آدرس API آبان")
    api_key: str = Field(..., description="کلید API جهت اتصال")
    source_business_id: Optional[int] = Field(default=None, description="شناسه کسب‌وکار مبدأ در حسابیکس")
    options: Optional[ApiSyncOptionsSchema] = Field(default=None, description="بخش‌های انتخابی برای همگام‌سازی")


@router.post(
    "/preview",
    dependencies=[Depends(require_business_access_dep)],
    summary="پیش‌نمایش اطلاعات جهت دریافت از API",
)
async def preview_api_sync(
    request: Request,
    business_id: int,
    payload: ApiSyncPreviewRequest,
    ctx: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """بررسی اتصال به API حسابیکس و شمارش داده‌های آماده دریافت و بروزرسانی."""
    if payload.provider != "hesabix":
        raise ApiError(
            "UNSUPPORTED_PROVIDER",
            f"ارائه‌دهنده '{payload.provider}' در حال حاضر پشتیبانی نمی‌شود. لطفاً hesabix را انتخاب کنید.",
            http_status=400,
        )

    # 1. اگر توکن نسخه ۲ باشد (hsx_ یا ak_)، مستقیم از کلاینت ابری v2 استفاده کن
    source_bid = payload.source_business_id or business_id
    if is_v2_api(payload.server_url, payload.api_key):
        try:
            v2 = HesabixV2Client(payload.server_url, payload.api_key)
            data = v2.get_preview(source_bid)
            return success_response(data, request=request, message="اطلاعات حسابیکس ابری با موفقیت بررسی شد")
        except ApiError:
            raise
        except Exception as exc:
            logger.exception("V2 API preview failed: %s", exc)
            raise ApiError(
                "API_CONNECTION_FAILED",
                f"خطا در اتصال به حسابیکس ابری: {str(exc)}",
                http_status=400,
            )

    # 2. در غیر این صورت، تلاش با کلاینت نسخه قدیم و fallback به v2 در صورت نیاز
    try:
        data = preview_legacy_import(payload.server_url, payload.api_key)
        return success_response(data, request=request, message="اطلاعات API با موفقیت بررسی شد")
    except ApiError as exc:
        err_code = (
            exc.detail.get("error", {}).get("code")
            if hasattr(exc, "detail") and isinstance(exc.detail, dict)
            else None
        )
        if err_code in ("LEGACY_API_UNAUTHORIZED", "API_CONNECTION_FAILED"):
            try:
                v2 = HesabixV2Client(DEFAULT_ABAN_SERVER_URL, payload.api_key)
                data = v2.get_preview(source_bid)
                return success_response(data, request=request, message="اطلاعات حسابیکس ابری با موفقیت بررسی شد")
            except Exception:
                pass
        raise
    except Exception as exc:
        logger.exception("API preview failed: %s", exc)
        raise ApiError(
            "API_CONNECTION_FAILED",
            f"خطا در اتصال به API: {str(exc)}",
            http_status=400,
        )


@router.post(
    "/execute",
    dependencies=[Depends(require_business_management_dep)],
    summary="اجرای دریافت و بروزرسانی اطلاعات از طریق API",
)
async def execute_api_sync(
    request: Request,
    business_id: int,
    payload: ApiSyncExecuteRequest,
    background: BackgroundTasks,
    ctx: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """اجرای عملیات اتصال به API و دریافت داده‌ها و بروزرسانی در کسب‌وکار آبان جاری به صورت پس‌زمینه."""
    if payload.provider != "hesabix":
        raise ApiError(
            "UNSUPPORTED_PROVIDER",
            f"ارائه‌دهنده '{payload.provider}' در حال حاضر پشتیبانی نمی‌شود. لطفاً hesabix را انتخاب کنید.",
            http_status=400,
        )

    jm = JobManager.instance()
    job_id = jm.create("API Sync queued")
    owner_id = ctx.get_user_id()
    server_url = payload.server_url
    api_key = payload.api_key

    # حالت نسخه ۲ (حسابیکس ابری / API v2)
    source_bid = payload.source_business_id or business_id
    if is_v2_api(server_url, api_key):
        def task_v2():
            from adapters.db.session import get_db_session

            with get_db_session() as task_db:
                try:
                    jm.start(job_id, "شروع ارتباط با حسابیکس ابری و دریافت نسخه پشتیبان")
                    v2 = HesabixV2Client(server_url, api_key)
                    jm.update(job_id, 25, "در حال استخراج نسخه پشتیبان از حسابیکس ابری")
                    zip_bytes = v2.download_latest_backup_bytes(source_bid)
                    jm.update(job_id, 45, "نسخه پشتیبان دریافت شد؛ در حال به‌روزرسانی داده‌ها")

                    from adapters.api.v1.business_backups import restore_backup_zip_bytes

                    res = restore_backup_zip_bytes(
                        task_db,
                        zip_bytes,
                        target_business_id=business_id,
                        user_id=owner_id,
                        mode="merge",
                        jm=jm,
                        job_id=job_id,
                    )
                    jm.succeed(job_id, res, "همگام‌سازی و بروزرسانی داده‌های کسب‌وکار از حسابیکس با موفقیت انجام شد")
                except Exception as e:
                    logger.exception("V2 API sync job %s failed: %s", job_id, e)
                    jm.fail(job_id, str(e), f"خطا در همگام‌سازی: {str(e)}")

        background.add_task(task_v2)
        return success_response(
            {"job_id": job_id},
            request=request,
            message="عملیات همگام‌سازی با حسابیکس در پس‌زمینه آغاز شد",
        )

    # حالت نسخه قدیم حسابیکس v1
    from app.services.legacy_import.importer import LegacyBusinessImporter

    opts_schema = payload.options
    options = LegacyImportOptions(
        import_persons=opts_schema.import_persons if opts_schema else True,
        import_products=opts_schema.import_products if opts_schema else True,
        import_banks=opts_schema.import_banks if opts_schema else True,
        import_warehouses=opts_schema.import_warehouses if opts_schema else True,
        import_documents=opts_schema.import_documents if opts_schema else True,
        import_files=opts_schema.import_files if opts_schema else False,
    )

    def task():
        from adapters.db.session import get_db_session

        with get_db_session() as task_db:
            try:
                jm.start(job_id, "شروع اتصال به API حسابیکس و استخراج اطلاعات")

                def on_progress(pct: int, msg: str) -> None:
                    jm.update(job_id, pct, msg)

                importer = LegacyBusinessImporter(
                    task_db,
                    owner_id,
                    server_url,
                    api_key,
                    options=options,
                    progress_callback=on_progress,
                    target_business_id=business_id,
                )
                result = importer.run()
                jm.succeed(job_id, result, "بروزرسانی اطلاعات از طریق API حسابیکس با موفقیت انجام شد")
            except Exception as e:
                from app.services.legacy_import.errors import format_legacy_import_exception

                error_msg = format_legacy_import_exception(e)
                jm.fail(job_id, error_msg, error_msg)
                logger.exception("API sync job %s failed: %s", job_id, error_msg)

    background.add_task(task)

    return success_response(
        {"job_id": job_id},
        request=request,
        message="عملیات همگام‌سازی با حسابیکس در پس‌زمینه آغاز شد",
    )
