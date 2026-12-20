from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Request, Query, Body, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from adapters.db.session import get_db
from app.core.responses import success_response, ApiError
from app.core.auth_dependency import get_current_user, AuthContext
from app.core.permissions import require_business_access
from adapters.db.models.business import Business
from app.services.tafsil_reports_service import (
    get_detailed_tafsil_report,
    get_cumulative_tafsil_report,
    export_detailed_tafsil_excel,
    export_cumulative_tafsil_excel,
    get_tafsil1_items,
)

router = APIRouter(prefix="/businesses/{business_id}/reports", tags=["گزارش‌های تفضیلی"])


def _resolve_tafsil1_params(
    body: Optional[Any],
    person_id: Optional[int] = None,
    bank_account_id: Optional[int] = None,
    cash_register_id: Optional[int] = None,
    petty_cash_id: Optional[int] = None,
    tafsil1_keys: Optional[List[str]] = None,
):
    p_ids = list(body.person_ids) if body and body.person_ids else ([person_id] if person_id else [])
    b_ids = list(body.bank_account_ids) if body and body.bank_account_ids else ([bank_account_id] if bank_account_id else [])
    c_ids = list(body.cash_register_ids) if body and body.cash_register_ids else ([cash_register_id] if cash_register_id else [])
    pt_ids = list(body.petty_cash_ids) if body and body.petty_cash_ids else ([petty_cash_id] if petty_cash_id else [])

    keys = (body.tafsil1_keys if body and body.tafsil1_keys else tafsil1_keys) or []
    for k in keys:
        if not k:
            continue
        k_str = str(k).strip()
        if ":" in k_str:
            t, sid = k_str.split(":", 1)
            try:
                iid = int(sid)
                if t == "person":
                    p_ids.append(iid)
                elif t in ("bank", "bank_account"):
                    b_ids.append(iid)
                elif t in ("cash", "cash_register"):
                    c_ids.append(iid)
                elif t in ("petty", "petty_cash"):
                    pt_ids.append(iid)
            except ValueError:
                pass
        else:
            try:
                p_ids.append(int(k_str))
            except ValueError:
                pass

    return (
        list(set(p_ids)) if p_ids else None,
        list(set(b_ids)) if b_ids else None,
        list(set(c_ids)) if c_ids else None,
        list(set(pt_ids)) if pt_ids else None,
    )


class DetailedTafsilReportRequest(BaseModel):
    fiscal_year_id: Optional[int] = None
    account_ids: Optional[List[int]] = None
    account_code: Optional[str] = None
    person_ids: Optional[List[int]] = None
    bank_account_ids: Optional[List[int]] = None
    cash_register_ids: Optional[List[int]] = None
    petty_cash_ids: Optional[List[int]] = None
    tafsil1_keys: Optional[List[str]] = None
    tafsil2_ids: Optional[List[int]] = None
    tafsil3_ids: Optional[List[int]] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    search: Optional[str] = None
    sort_by: Optional[str] = None
    sort_desc: bool = False
    skip: int = 0
    take: int = 50
    filters: Optional[List[Dict[str, Any]]] = None


class CumulativeTafsilReportRequest(BaseModel):
    fiscal_year_id: Optional[int] = None
    account_ids: Optional[List[int]] = None
    account_code: Optional[str] = None
    person_ids: Optional[List[int]] = None
    bank_account_ids: Optional[List[int]] = None
    cash_register_ids: Optional[List[int]] = None
    petty_cash_ids: Optional[List[int]] = None
    tafsil1_keys: Optional[List[str]] = None
    tafsil2_ids: Optional[List[int]] = None
    tafsil3_ids: Optional[List[int]] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    search: Optional[str] = None
    group_by: str = "all"  # "all", "account_t1", "account_t2", "account_t3", "account"
    skip: int = 0
    take: int = 50
    filters: Optional[List[Dict[str, Any]]] = None


@router.get("/tafsil1-items", summary="فهرست کلیه تفضیل‌های سطح ۱ (اشخاص، بانک‌ها، صندوق‌ها، تنخواه‌گردان‌ها)")
@require_business_access("business_id")
async def get_tafsil1_items_endpoint(
    business_id: int,
    request: Request,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    items = get_tafsil1_items(db, business_id)
    return success_response(
        data=items,
        request=request,
        message="TAFSIL1_ITEMS_FETCHED"
    )



@router.api_route("/detailed-tafsil", methods=["GET", "POST"], summary="گزارش دفتر تفصیلی (مطابق با اکسل)")
@require_business_access("business_id")
async def detailed_tafsil_report(
    business_id: int,
    request: Request,
    body: Optional[DetailedTafsilReportRequest] = Body(default=None),
    fiscal_year_id: Optional[int] = Query(None),
    account_id: Optional[int] = Query(None),
    person_id: Optional[int] = Query(None),
    tafsil2_id: Optional[int] = Query(None),
    tafsil3_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort_desc: bool = Query(False),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    # ترکیب پارامترهای query و body (بدون اجبار هدر سال مالی تا در صورت عدم انتخاب، کلیه دوره‌ها بازگردند)
    fy_id = body.fiscal_year_id if body and body.fiscal_year_id is not None else fiscal_year_id
    if fy_id is not None and fy_id <= 0:
        fy_id = None

    acc_ids = body.account_ids if body and body.account_ids else ([account_id] if account_id else None)
    if acc_ids:
        acc_ids = [int(aid) for aid in acc_ids if aid is not None and int(aid) > 0]
        if not acc_ids:
            acc_ids = None

    acc_code = body.account_code if body and body.account_code else None
    if acc_code:
        acc_code = str(acc_code).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        if acc_code in ("0", ""):
            acc_code = None

    p_ids, b_ids, c_ids, pt_ids = _resolve_tafsil1_params(body, person_id=person_id)
    t2_ids = body.tafsil2_ids if body and body.tafsil2_ids else ([tafsil2_id] if tafsil2_id else None)
    t3_ids = body.tafsil3_ids if body and body.tafsil3_ids else ([tafsil3_id] if tafsil3_id else None)
    d_from = body.date_from if body and body.date_from else date_from
    d_to = body.date_to if body and body.date_to else date_to
    s_term = body.search if body and body.search else search
    s_sort_desc = body.sort_desc if body else sort_desc
    s_skip = body.skip if body else skip
    s_take = body.take if body else take

    data = get_detailed_tafsil_report(
        db,
        business_id,
        fiscal_year_id=fy_id,
        account_ids=acc_ids,
        account_code=acc_code,
        person_ids=p_ids,
        bank_account_ids=b_ids,
        cash_register_ids=c_ids,
        petty_cash_ids=pt_ids,
        tafsil2_ids=t2_ids,
        tafsil3_ids=t3_ids,
        date_from=d_from,
        date_to=d_to,
        search=s_term,
        column_filters=body.filters if body else None,
        sort_desc=s_sort_desc,
        skip=s_skip,
        take=s_take,
    )
    print(f"[DEBUG DETAILED TAFSIL] biz={business_id}, fy_id={fy_id}, acc_ids={acc_ids}, acc_code={acc_code}, d_from={d_from}, d_to={d_to}, total={data.get('pagination', {}).get('total')}, items={len(data.get('items', []))}", flush=True)

    return success_response(
        data=data,
        request=request,
        message="DETAILED_TAFSIL_REPORT_FETCHED"
    )


@router.post("/detailed-tafsil/export/excel", summary="خروجی اکسل دفتر تفصیلی (مطابق با اکسل ارسالی)")
@require_business_access("business_id")
async def export_detailed_tafsil_excel_endpoint(
    business_id: int,
    request: Request,
    body: Optional[Dict[str, Any]] = Body(default={}),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    biz = db.get(Business, business_id)
    biz_name = biz.name if biz else f"Business_{business_id}"

    filters = dict(body or {})
    fy_id = filters.get("fiscal_year_id")
    if fy_id is not None:
        try:
            if int(fy_id) <= 0:
                filters["fiscal_year_id"] = None
        except Exception:
            pass

    if "tafsil1_keys" in filters or "person_ids" in filters:
        class _Dummy:
            pass
        d = _Dummy()
        d.person_ids = filters.get("person_ids")
        d.bank_account_ids = filters.get("bank_account_ids")
        d.cash_register_ids = filters.get("cash_register_ids")
        d.petty_cash_ids = filters.get("petty_cash_ids")
        d.tafsil1_keys = filters.get("tafsil1_keys")
        p_ids, b_ids, c_ids, pt_ids = _resolve_tafsil1_params(d)
        filters["person_ids"] = p_ids
        filters["bank_account_ids"] = b_ids
        filters["cash_register_ids"] = c_ids
        filters["petty_cash_ids"] = pt_ids

    excel_buffer = export_detailed_tafsil_excel(
        db,
        business_id,
        biz_name,
        filters=filters,
    )

    filename = f"Detailed_Tafsil_{business_id}.xlsx"
    return Response(
        content=excel_buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.api_route("/cumulative-tafsil", methods=["GET", "POST"], summary="گزارش دفتر تجمعی حساب‌ها و تفضیل‌ها")
@require_business_access("business_id")
async def cumulative_tafsil_report(
    business_id: int,
    request: Request,
    body: Optional[CumulativeTafsilReportRequest] = Body(default=None),
    fiscal_year_id: Optional[int] = Query(None),
    account_id: Optional[int] = Query(None),
    person_id: Optional[int] = Query(None),
    tafsil2_id: Optional[int] = Query(None),
    tafsil3_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    group_by: str = Query("all"),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    # ترکیب پارامترهای query و body (بدون اجبار هدر سال مالی تا در صورت عدم انتخاب، کلیه دوره‌ها بازگردند)
    fy_id = body.fiscal_year_id if body and body.fiscal_year_id is not None else fiscal_year_id
    if fy_id is not None and fy_id <= 0:
        fy_id = None

    acc_ids = body.account_ids if body and body.account_ids else ([account_id] if account_id else None)
    if acc_ids:
        acc_ids = [int(aid) for aid in acc_ids if aid is not None and int(aid) > 0]
        if not acc_ids:
            acc_ids = None

    acc_code = body.account_code if body and body.account_code else None
    if acc_code:
        acc_code = str(acc_code).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        if acc_code in ("0", ""):
            acc_code = None

    p_ids, b_ids, c_ids, pt_ids = _resolve_tafsil1_params(body, person_id=person_id)
    t2_ids = body.tafsil2_ids if body and body.tafsil2_ids else ([tafsil2_id] if tafsil2_id else None)
    t3_ids = body.tafsil3_ids if body and body.tafsil3_ids else ([tafsil3_id] if tafsil3_id else None)
    d_from = body.date_from if body and body.date_from else date_from
    d_to = body.date_to if body and body.date_to else date_to
    s_term = body.search if body and body.search else search
    grp = body.group_by if body and body.group_by else group_by
    s_skip = body.skip if body else skip
    s_take = body.take if body else take

    data = get_cumulative_tafsil_report(
        db,
        business_id,
        fiscal_year_id=fy_id,
        account_ids=acc_ids,
        account_code=acc_code,
        person_ids=p_ids,
        bank_account_ids=b_ids,
        cash_register_ids=c_ids,
        petty_cash_ids=pt_ids,
        tafsil2_ids=t2_ids,
        tafsil3_ids=t3_ids,
        date_from=d_from,
        date_to=d_to,
        search=s_term,
        column_filters=body.filters if body else None,
        group_by=grp,
        skip=s_skip,
        take=s_take,
    )
    print(f"[DEBUG CUMULATIVE TAFSIL] biz={business_id}, fy_id={fy_id}, acc_ids={acc_ids}, acc_code={acc_code}, d_from={d_from}, d_to={d_to}, grp={grp}, total={data.get('pagination', {}).get('total')}, items={len(data.get('items', []))}", flush=True)

    return success_response(
        data=data,
        request=request,
        message="CUMULATIVE_TAFSIL_REPORT_FETCHED"
    )


@router.post("/cumulative-tafsil/export/excel", summary="خروجی اکسل دفتر تجمعی")
@require_business_access("business_id")
async def export_cumulative_tafsil_excel_endpoint(
    business_id: int,
    request: Request,
    body: Optional[Dict[str, Any]] = Body(default={}),
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    biz = db.get(Business, business_id)
    biz_name = biz.name if biz else f"Business_{business_id}"
    filters = dict(body or {})
    fy_id = filters.get("fiscal_year_id")
    if fy_id is not None:
        try:
            if int(fy_id) <= 0:
                filters["fiscal_year_id"] = None
        except Exception:
            pass

    if "tafsil1_keys" in filters or "person_ids" in filters:
        class _Dummy:
            pass
        d = _Dummy()
        d.person_ids = filters.get("person_ids")
        d.bank_account_ids = filters.get("bank_account_ids")
        d.cash_register_ids = filters.get("cash_register_ids")
        d.petty_cash_ids = filters.get("petty_cash_ids")
        d.tafsil1_keys = filters.get("tafsil1_keys")
        p_ids, b_ids, c_ids, pt_ids = _resolve_tafsil1_params(d)
        filters["person_ids"] = p_ids
        filters["bank_account_ids"] = b_ids
        filters["cash_register_ids"] = c_ids
        filters["petty_cash_ids"] = pt_ids

    excel_buffer = export_cumulative_tafsil_excel(
        db,
        business_id,
        biz_name,
        filters=filters,
    )

    filename = f"Cumulative_Tafsil_{business_id}.xlsx"
    return Response(
        content=excel_buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )
