"""توابع مشترک استخراج سلسله‌مراتب حساب‌ها (گروه / کل / معین / تفصیلی)."""
from __future__ import annotations

from typing import Any, Dict, Iterable, List, Optional, Set


def get_ancestor_chain(
    account_id: int,
    accounts_map: Dict[int, Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """زنجیرهٔ اجداد از ریشه تا حساب (شامل خود حساب)."""
    if account_id not in accounts_map:
        return []

    chain: List[Dict[str, Any]] = []
    current_id: Optional[int] = account_id
    visited: Set[int] = set()

    while current_id and current_id in accounts_map:
        if current_id in visited:
            break
        visited.add(current_id)
        chain.append(accounts_map[current_id])
        current_id = accounts_map[current_id]["parent_id"]

    chain.reverse()
    return chain


def compute_branch_max_depths(
    accounts_map: Dict[int, Dict[str, Any]],
) -> Dict[int, int]:
    """حداکثر عمق هر شاخه از ریشه‌های آن."""
    children: Dict[int, List[int]] = {}
    roots: List[int] = []

    for acc_id, acc in accounts_map.items():
        parent_id = acc["parent_id"]
        if parent_id is None or parent_id not in accounts_map:
            roots.append(acc_id)
        else:
            children.setdefault(parent_id, []).append(acc_id)

    branch_max: Dict[int, int] = {}
    memo: Dict[int, int] = {}

    def max_depth(node_id: int, visiting: Set[int]) -> int:
        if node_id in memo:
            return memo[node_id]
        if node_id in visiting:
            return 1
        visiting.add(node_id)
        kids = children.get(node_id, [])
        if not kids:
            result = 1
        else:
            result = 1 + max(max_depth(child_id, visiting) for child_id in kids)
        visiting.remove(node_id)
        memo[node_id] = result
        return result

    for root_id in roots:
        branch_max[root_id] = max_depth(root_id, set())

    return branch_max


def get_group_offset(
    chain: List[Dict[str, Any]],
    branch_max_depths: Dict[int, int],
) -> int:
    """
    آفست سطح گروه در نمودار حساب:
    - نمودار ۴ سطحی (گروه/کل/معین/تفصیل): ۱
    - نمودار ۳ سطحی (کل/معین/تفصیل): ۰
    """
    if not chain:
        return 0
    root_id = chain[0]["id"]
    return 1 if branch_max_depths.get(root_id, len(chain)) >= 4 else 0


def find_general_account(
    account_id: int,
    accounts_map: Dict[int, Dict[str, Any]],
    branch_max_depths: Optional[Dict[int, int]] = None,
) -> Optional[Dict[str, Any]]:
    """پیدا کردن حساب کل بر اساس عمق درخت (سطح ۲ در نمودار ۴ سطحی، سطح ۱ در نمودار ۳ سطحی)."""
    chain = get_ancestor_chain(account_id, accounts_map)
    if not chain:
        return None

    if branch_max_depths is None:
        branch_max_depths = compute_branch_max_depths(accounts_map)

    general_idx = get_group_offset(chain, branch_max_depths)
    if len(chain) > general_idx:
        return chain[general_idx]
    return None


def find_subsidiary_account(
    account_id: int,
    accounts_map: Dict[int, Dict[str, Any]],
    general_account: Optional[Dict[str, Any]] = None,
    branch_max_depths: Optional[Dict[int, int]] = None,
) -> Optional[Dict[str, Any]]:
    """پیدا کردن حساب معین بر اساس عمق درخت (سطح ۳ در نمودار ۴ سطحی، سطح ۲ در نمودار ۳ سطحی)."""
    chain = get_ancestor_chain(account_id, accounts_map)
    if not chain:
        return None

    if branch_max_depths is None:
        branch_max_depths = compute_branch_max_depths(accounts_map)

    subsidiary_idx = get_group_offset(chain, branch_max_depths) + 1
    if len(chain) > subsidiary_idx:
        return chain[subsidiary_idx]
    return None


def find_detail_account(
    account_id: int,
    accounts_map: Dict[int, Dict[str, Any]],
    subsidiary_account: Optional[Dict[str, Any]] = None,
    branch_max_depths: Optional[Dict[int, int]] = None,
) -> Optional[Dict[str, Any]]:
    """
    پیدا کردن حساب تفصیلی:
    - اگر حساب ثبت‌شده زیر سطح معین باشد، خود آن حساب تفصیلی است
    - اگر حساب در سطح کل یا معین باشد، تفصیلی ندارد
    """
    if account_id not in accounts_map:
        return None

    chain = get_ancestor_chain(account_id, accounts_map)
    if not chain:
        return None

    if branch_max_depths is None:
        branch_max_depths = compute_branch_max_depths(accounts_map)

    subsidiary_idx = get_group_offset(chain, branch_max_depths) + 1
    if len(chain) > subsidiary_idx + 1:
        return accounts_map.get(account_id)
    return None


def collect_descendant_account_ids(
    root_ids: Iterable[int],
    accounts_map: Dict[int, Dict[str, Any]],
) -> List[int]:
    """جمع‌آوری شناسه‌های حساب‌های انتخاب‌شده به‌همراه تمام زیرمجموعه‌های آن‌ها (کل → معین → تفصیلی)."""
    children: Dict[int, List[int]] = {}
    for acc_id, acc in accounts_map.items():
        parent_id = acc.get("parent_id")
        if parent_id is not None:
            children.setdefault(parent_id, []).append(acc_id)

    result: Set[int] = set()
    stack: List[int] = [int(rid) for rid in root_ids if int(rid) in accounts_map]

    while stack:
        current = stack.pop()
        if current in result:
            continue
        result.add(current)
        for child_id in children.get(current, []):
            if child_id not in result:
                stack.append(child_id)

    # Also keep any valid integer IDs passed in even if missing from accounts_map
    for rid in root_ids:
        result.add(int(rid))

    return sorted(result)


def resolve_account_levels(
    account_id: int,
    accounts_map: Dict[int, Dict[str, Any]],
    branch_max_depths: Optional[Dict[int, int]] = None,
) -> Dict[str, Any]:
    """استخراج یکجای کل، معین و تفصیلی یک حساب."""
    if branch_max_depths is None:
        branch_max_depths = compute_branch_max_depths(accounts_map)

    general = find_general_account(account_id, accounts_map, branch_max_depths)
    subsidiary = find_subsidiary_account(account_id, accounts_map, general, branch_max_depths)
    detail = find_detail_account(account_id, accounts_map, subsidiary, branch_max_depths)

    return {
        "general_account_id": general["id"] if general else None,
        "general_account_code": general["code"] if general else "",
        "general_account_name": general["name"] if general else "",
        "subsidiary_account_id": subsidiary["id"] if subsidiary else None,
        "subsidiary_account_code": subsidiary["code"] if subsidiary else "",
        "subsidiary_account_name": subsidiary["name"] if subsidiary else "",
        "detail_account_id": detail["id"] if detail else None,
        "detail_account_code": detail["code"] if detail else "",
        "detail_account_name": detail["name"] if detail else "",
    }
