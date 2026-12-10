from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import Dict, Any, List
from pydantic import BaseModel, Field

from adapters.db.session import get_db
from adapters.db.models.user import User
from adapters.db.repositories.user_repo import UserRepository
from app.core.auth_dependency import get_current_user, AuthContext
from app.core.permissions import require_app_permission, require_any_app_permission
from app.core.responses import success_response, ApiError

router = APIRouter(
	prefix="/admin/users",
	tags=["مدیریت کاربران", "مدیریت سیستم"]
)


# ========== Schemas ==========

class AppPermissionsResponse(BaseModel):
	"""پاسخ دریافت App Permissions"""
	user_id: int
	email: str | None = None
	app_permissions: Dict[str, bool] = Field(default_factory=dict)
	
	class Config:
		from_attributes = True


class UpdateAppPermissionsRequest(BaseModel):
	"""درخواست به‌روزرسانی App Permissions"""
	permissions: Dict[str, bool] = Field(
		..., 
		description="دسترسی‌های سطح اپلیکیشن"
	)
	is_general_manager: bool | None = Field(
		default=None,
		description="تغییر اختیاری وضعیت مدیر کل (فقط توسط سوپرادمین)"
	)
	
	class Config:
		json_schema_extra = {
			"example": {
				"permissions": {
					"support_operator": True,
					"system_settings": False,
					"user_management": False,
					"business_management": False
				}
			}
		}


class OperatorSummary(BaseModel):
	"""خلاصه اطلاعات اپراتور"""
	id: int
	email: str | None = None
	first_name: str | None
	last_name: str | None
	full_name: str | None
	telegram_chat_id: str | None
	is_active: bool
	created_at: str
	
	class Config:
		from_attributes = True


# ========== Endpoints ==========

@router.get(
	"/permissions-catalog",
	summary="کاتالوگ کامل دسترسی‌های اپلیکیشن، کسب‌وکار و نقش‌های شغلی",
)
@require_any_app_permission("superadmin", "user_permissions", "user_management", "workgroups_view")
async def get_permissions_catalog_endpoint(
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
):
	from app.services import workgroups_service
	return success_response(
		data={
			"app_categories": workgroups_service.get_app_permissions_catalog(),
			"business_categories": workgroups_service.get_permissions_catalog(),
			"role_presets": workgroups_service.get_system_role_presets(),
		},
		request=request,
	)


@router.get(
	"/{user_id}/app-permissions",
	summary="دریافت App Permissions کاربر",
	description="دریافت دسترسی‌های سطح اپلیکیشن یک کاربر.",
)
@require_any_app_permission("superadmin", "user_permissions", "user_management")
async def get_user_app_permissions(
	user_id: int,
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	"""دریافت App Permissions کاربر"""
	user = db.get(User, user_id)
	if not user:
		raise HTTPException(status_code=404, detail="کاربر یافت نشد")

	from app.services.workgroups_service import calculate_user_effective_app_permissions
	eff = calculate_user_effective_app_permissions(db, user.id)
	
	return success_response(
		data={
			"user_id": user.id,
			"email": user.email,
			"app_permissions": user.app_permissions or {},
			"effective_app_permissions": eff.get("effective_app_permissions", {}),
			"permission_sources": eff.get("permission_sources", {}),
			"global_workgroups": eff.get("global_workgroups", []),
			"is_superadmin": eff.get("is_superadmin", False),
		},
		request=request
	)


@router.put(
	"/{user_id}/app-permissions",
	summary="به‌روزرسانی App Permissions کاربر",
	description="به‌روزرسانی ریزدسترسی‌های سطح اپلیکیشن یک کاربر.",
)
@require_any_app_permission("superadmin", "user_permissions")
async def update_user_app_permissions(
	user_id: int,
	permissions_request: UpdateAppPermissionsRequest,
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	"""به‌روزرسانی App Permissions کاربر"""
	user = db.get(User, user_id)
	if not user:
		raise HTTPException(status_code=404, detail="کاربر یافت نشد")
	
	if user.id == ctx.get_user_id():
		raise HTTPException(
			status_code=403, 
			detail="شما نمی‌توانید دسترسی‌های خود را تغییر دهید"
		)

	from app.services.workgroups_service import APP_PERMISSIONS_CATALOG
	valid_permissions = {"superadmin", "general_manager", "مدیر کل"}
	for cat in APP_PERMISSIONS_CATALOG:
		for act in cat.get("actions", []):
			valid_permissions.add(act["key"])

	superadmin_keys = {"superadmin", "general_manager", "مدیر کل"}
	touches_superadmin = (
		permissions_request.is_general_manager is not None
		or any(k in superadmin_keys for k in permissions_request.permissions.keys())
	)
	if touches_superadmin and not ctx.is_superadmin():
		raise ApiError("FORBIDDEN", "تغییر وضعیت نقش مدیر کل (سوپرادمین) فقط توسط مدیر کل مجاز است", http_status=403)
	
	# پشتیبانی از اعطا (True) و منع صریح روی گروه‌های کاری (False)
	new_permissions = {
		k: bool(v)
		for k, v in permissions_request.permissions.items()
		if k in valid_permissions and isinstance(v, bool)
	}
	if permissions_request.is_general_manager is True:
		new_permissions["superadmin"] = True
		new_permissions["general_manager"] = True
		new_permissions["مدیر کل"] = True
	elif permissions_request.is_general_manager is False:
		for sk in superadmin_keys:
			new_permissions.pop(sk, None)
	
	user.app_permissions = new_permissions
	db.commit()
	db.refresh(user)
	try:
		from app.core.cache import get_cache
		get_cache().invalidate("users_list:*")
	except Exception:
		pass
	
	return success_response(
		data={
			"user_id": user.id,
			"email": user.email,
			"app_permissions": user.app_permissions or {},
			"is_superadmin": bool(
				(user.app_permissions or {}).get("superadmin")
				or (user.app_permissions or {}).get("general_manager")
				or (user.app_permissions or {}).get("مدیر کل")
			),
		},
		request=request,
		message="دسترسی‌ها با موفقیت به‌روزرسانی شد"
	)


# ========== Operator Management Endpoints ==========

@router.get(
	"/operators",
	summary="لیست اپراتورهای پشتیبانی",
	description="دریافت لیست تمام اپراتورهای پشتیبانی فعال",
)
@require_app_permission("superadmin")
async def list_support_operators(
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	"""لیست اپراتورهای پشتیبانی"""
	user_repo = UserRepository(db)
	operators = user_repo.get_support_operators()
	
	operators_data = []
	for op in operators:
		full_name = None
		if op.first_name or op.last_name:
			parts = [p for p in [op.first_name, op.last_name] if p]
			full_name = " ".join(parts) if parts else None
		
		operators_data.append({
			"id": op.id,
			"email": op.email,
			"first_name": op.first_name,
			"last_name": op.last_name,
			"full_name": full_name,
			"telegram_chat_id": str(op.telegram_chat_id) if op.telegram_chat_id else None,
			"is_active": op.is_active,
			"created_at": op.created_at.isoformat()
		})
	
	return success_response(
		data={"items": operators_data, "total": len(operators_data)},
		request=request
	)


@router.post(
	"/operators/{user_id}",
	summary="اضافه کردن اپراتور پشتیبانی",
	description="افزودن مجوز اپراتور پشتیبانی به یک کاربر"
)
@require_app_permission("superadmin")
async def add_support_operator(
	user_id: int,
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	"""اضافه کردن اپراتور پشتیبانی"""
	user = db.get(User, user_id)
	if not user:
		raise HTTPException(status_code=404, detail="کاربر یافت نشد")
	
	# اضافه کردن permission
	permissions = user.app_permissions or {}
	permissions['support_operator'] = True
	user.app_permissions = permissions
	
	db.commit()
	db.refresh(user)
	
	return success_response(
		data={"user_id": user.id, "email": user.email},
		request=request,
		message="کاربر به عنوان اپراتور پشتیبانی اضافه شد"
	)


@router.delete(
	"/operators/{user_id}",
	summary="حذف اپراتور پشتیبانی",
	description="لغو مجوز اپراتور پشتیبانی از یک کاربر"
)
@require_app_permission("superadmin")
async def remove_support_operator(
	user_id: int,
	request: Request,
	ctx: AuthContext = Depends(get_current_user),
	db: Session = Depends(get_db)
):
	"""حذف اپراتور پشتیبانی"""
	user = db.get(User, user_id)
	if not user:
		raise HTTPException(status_code=404, detail="کاربر یافت نشد")
	
	# حذف permission
	if user.app_permissions and 'support_operator' in user.app_permissions:
		permissions = user.app_permissions.copy()
		del permissions['support_operator']
		user.app_permissions = permissions if permissions else {}
		
		db.commit()
		db.refresh(user)
	
	return success_response(
		data={"user_id": user.id, "email": user.email},
		request=request,
		message="مجوز اپراتور پشتیبانی لغو شد"
	)

