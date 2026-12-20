from __future__ import annotations

import io
import json
import logging
import zipfile
from typing import Any, Dict, List, Optional
import httpx

from app.core.responses import ApiError
from app.services.legacy_import.mappers import mask_api_key

logger = logging.getLogger(__name__)

DEFAULT_ABAN_SERVER_URL = "https://aban.zarfolio.ir"
# Backward-compatible alias for callers that still use the older name.
DEFAULT_V2_SERVER_URL = DEFAULT_ABAN_SERVER_URL


class HesabixV2Client:
    """Client for the Aban API backup and business endpoints."""

    def __init__(self, server_url: str, api_key: str):
        self.raw_url = (server_url or "").strip()
        self.api_key = (api_key or "").strip()

        # The old Hesabix URL is retained as an alias for the Aban deployment.
        if not self.raw_url or "app.hesabix.ir" in self.raw_url:
            self.base_url = f"{DEFAULT_ABAN_SERVER_URL}/api/v1"
        else:
            clean = self.raw_url.rstrip("/")
            if clean.endswith("/api/v1"):
                self.base_url = clean
            else:
                self.base_url = f"{clean}/api/v1"

    def _headers(self, business_id: Optional[int] = None) -> Dict[str, str]:
        h = {
            "Authorization": f"ApiKey {self.api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "HesabixV2-SyncClient/1.0",
        }
        if business_id is not None:
            h["X-Business-ID"] = str(business_id)
        return h

    def test_connection_and_get_business(self, target_business_id: Optional[int] = None) -> Dict[str, Any]:
        with httpx.Client(timeout=10, follow_redirects=True) as client:
            try:
                resp = client.post(
                    f"{self.base_url}/businesses/list",
                    headers=self._headers(),
                    json={},
                )
            except Exception as e:
                raise ApiError(
                    "API_CONNECTION_FAILED",
                    f"خطا در برقراری ارتباط با سرور آبان: {str(e)}",
                    http_status=400,
                )

            if resp.status_code in (401, 403):
                raise ApiError(
                    "LEGACY_API_UNAUTHORIZED",
                    "کلید API آبان نامعتبر است یا دسترسی آن منقضی شده است.",
                    http_status=400,
                )
            if resp.status_code >= 400:
                raise ApiError(
                    "API_ERROR",
                    f"خطا از سرور آبان: کد {resp.status_code}",
                    http_status=400,
                )

            data = resp.json()
            items = data.get("data", {}).get("items", [])
            if not items:
                raise ApiError(
                    "NO_BUSINESS_ACCESS",
                    "هیچ کسب‌وکاری متصل به این کلید API یافت نشد.",
                    http_status=400,
                )

            # Match target_business_id if available, otherwise take first
            target_biz = None
            if target_business_id:
                for b in items:
                    if b.get("id") == target_business_id:
                        target_biz = b
                        break

            if not target_biz:
                target_biz = items[0]

            return {
                "business": target_biz,
                "businesses_count": len(items),
                "all_businesses": items,
            }

    def get_preview(self, target_business_id: Optional[int] = None) -> Dict[str, Any]:
        """Fast preview under 2 seconds without heavy full-archive download."""
        conn = self.test_connection_and_get_business(target_business_id)
        biz = conn["business"]
        bid = biz["id"]

        archive_size = 0
        with httpx.Client(timeout=8, follow_redirects=True) as client:
            try:
                r_backups = client.get(
                    f"{self.base_url}/businesses/{bid}/backups",
                    headers=self._headers(bid),
                )
                if r_backups.status_code == 200:
                    b_items = r_backups.json().get("data", {}).get("items", [])
                    if b_items:
                        latest = b_items[0]
                        archive_size = latest.get("size", 0)
            except Exception as e:
                logger.warning("Could not list remote backups for preview: %s", e)

        biz_list = []
        for b in conn.get("all_businesses", []):
            b_id = b.get("id")
            b_name = b.get("name") or b.get("legal_name") or f"کسب‌وکار {b_id}"
            biz_list.append({
                "id": b_id,
                "name": b_name,
                "legal_name": b.get("legal_name"),
            })

        return {
            "server_url": self.base_url,
            "api_key_masked": mask_api_key(self.api_key),
            "legacy_business_id": bid,
            "selected_business_id": bid,
            "business_name": biz.get("name") or biz.get("legal_name"),
            "businesses_accessible": conn["businesses_count"],
            "businesses": biz_list,
            "archive_size_bytes": archive_size,
            # Counts are omitted until the source exposes exact backup row counts.
            "counts": {},
            "manifest": {"provider": "aban_api"},
            "import_risks": [],
            "warnings": [
                f"اتصال به API آبان با موفقیت برقرار شد.",
                f"کسب‌وکار مبدأ: {biz.get('name')} (شناسه {bid})",
            ],
        }

    def download_latest_backup_bytes(self, target_business_id: int) -> bytes:
        conn = self.test_connection_and_get_business(target_business_id)
        biz = conn["business"]
        bid = biz["id"]

        with httpx.Client(timeout=180, follow_redirects=True) as client:
            r_backups = client.get(
                f"{self.base_url}/businesses/{bid}/backups",
                headers=self._headers(bid),
            )
            b_items = r_backups.json().get("data", {}).get("items", []) if r_backups.status_code == 200 else []

            # If no backups exist, trigger one
            if not b_items:
                client.post(
                    f"{self.base_url}/businesses/{bid}/backups",
                    headers=self._headers(bid),
                    json={},
                )
                import time
                time.sleep(3)
                r_backups = client.get(
                    f"{self.base_url}/businesses/{bid}/backups",
                    headers=self._headers(bid),
                )
                b_items = r_backups.json().get("data", {}).get("items", []) if r_backups.status_code == 200 else []

            if not b_items:
                raise ApiError("NO_BACKUP_AVAILABLE", "هیچ نسخه پشتیبانی در آبان برای این کسب‌وکار یافت نشد")

            latest_id = b_items[0]["id"]
            r_dl = client.get(
                f"{self.base_url}/businesses/{bid}/backups/{latest_id}/download",
                headers=self._headers(bid),
            )
            if r_dl.status_code != 200:
                raise ApiError("DOWNLOAD_FAILED", f"خطا در دانلود فایل پشتیبان: کد {r_dl.status_code}")

            return r_dl.content
