from __future__ import annotations

from typing import Any, Dict, List, Optional, Set, Tuple, TYPE_CHECKING

if TYPE_CHECKING:
	from adapters.api.v1.schemas import QueryInfo, SortItem


def effective_sort_specs(
	query_info: Any,
	*,
	allowed: Optional[Set[str]] = None,
	default_when_empty: Optional[Tuple[str, bool]] = None,
	max_levels: int = 8,
) -> List[Tuple[str, bool]]:
	"""
	تعیین ترتیب نهایی مرتب‌سازی از روی QueryInfo.

	قانون اولویت:
	1) اگر sort ارسال شده و پس از اعتبارسنجی حداقل یک عضو معتبر دارد → همان.
	2) وگرنه اگر sort_by معتبر است → یک سطح از sort_by / sort_desc.
	3) وگرنه اگر default_when_empty داده شده → همان.
	4) در غیر این صورت لیست خالی (بدون مرتب‌سازی اضافه در لایهٔ عمومی).
	"""
	def _is_allowed(name: str) -> bool:
		if not name or not isinstance(name, str):
			return False
		n = name.strip()
		if not n:
			return False
		if allowed is None:
			return True
		return n in allowed

	def _from_sort_list(raw: Optional[List[Any]]) -> List[Tuple[str, bool]]:
		if not raw:
			return []
		seen: Set[str] = set()
		out: List[Tuple[str, bool]] = []
		for item in raw[:max_levels]:
			if item is None:
				continue
			by = (getattr(item, "by", None) or (item.get("by") if isinstance(item, dict) else "") or "").strip()
			if not _is_allowed(by):
				continue
			if by in seen:
				continue
			seen.add(by)
			desc = getattr(item, "desc", False) if hasattr(item, "desc") else (item.get("desc", False) if isinstance(item, dict) else False)
			out.append((by, bool(desc)))
		return out

	multi = _from_sort_list(getattr(query_info, "sort", None))
	if multi:
		return multi

	sb = getattr(query_info, "sort_by", None)
	if sb and isinstance(sb, str):
		name = sb.strip()
		if _is_allowed(name):
			return [(name, bool(getattr(query_info, "sort_desc", False)))]

	if default_when_empty is not None:
		dn, dd = default_when_empty
		if _is_allowed(dn):
			return [(dn, dd)]
	return []


def query_info_for_sort(
	data: Optional[Dict[str, Any]] = None,
	*,
	default_sort_desc: bool = False,
) -> Any:
	"""
	ساخت QueryInfo فقط برای تعیین مرتب‌سازی.

	take/skip عمداً از ورودی خوانده نمی‌شود تا سقف صفحه‌بندی لیست (مثلاً 100)
	خروودی اکسل/PDF با take بزرگ را با ValidationError خراب نکند.
	"""
	from adapters.api.v1.schemas import QueryInfo
	d = data or {}
	raw_sort = d.get("sort")
	payload: Dict[str, Any] = {
		"sort_by": d.get("sort_by"),
		"sort_desc": bool(d.get("sort_desc", default_sort_desc)),
		"sort": raw_sort if isinstance(raw_sort, list) else None,
	}
	try:
		return QueryInfo.model_validate(payload)
	except Exception:
		return QueryInfo(
			sort_by=d.get("sort_by") if isinstance(d.get("sort_by"), str) else None,
			sort_desc=bool(d.get("sort_desc", default_sort_desc)),
		)
