#!/usr/bin/env python3
"""
پنل مدیریت دسکتاپ آبان (حسابیکس).

معماری فعلی پروژه:
  * بک‌اند FastAPI روی 127.0.0.1:8000 (سرویس aban-backend.service)
  * فرانت‌اند Flutter Web به‌صورت استاتیک از /var/www/aban.zarfolio.ir
    توسط Nginx سرو می‌شود (دیگر نیازی به سرویس 8080 نیست)
  * Nginx مسیرهای /api و /ws و /docs را به بک‌اند پروکسی می‌کند

این پنل وضعیت سرویس‌ها، سلامت دامنه، تست کپچا و لاگ‌ها را نشان می‌دهد.
"""

from __future__ import annotations

import json
import os
import re
import socket
import subprocess
import sys
import threading
import urllib.error
import urllib.request

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
from gi.repository import Gtk, Gdk, GLib, Pango  # noqa: E402


PROJECT_ROOT = os.environ.get("ABAN_PROJECT_ROOT", "/home/zf/website/aban")
BACKEND_UNIT = "aban-backend.service"
NGINX_UNIT = "nginx.service"
UMBRELLA_UNIT = "aban-hesabix.service"
BOOT_TIMER_UNIT = "aban-hesabix.timer"
SITE_URL = os.environ.get("ABAN_SITE_URL", "https://aban.zarfolio.ir")
WEB_ROOT = "/var/www/aban.zarfolio.ir"
BUILD_DIR = os.path.join(PROJECT_ROOT, "hesabixUI", "hesabix_ui", "build", "web")


APP_CSS = b"""
window {
    background-color: #0f172a;
    color: #e2e8f0;
}
.header-box {
    background-color: #1e293b;
    border-bottom: 1px solid #334155;
    padding: 14px 18px;
}
.title-label {
    font-size: 16px;
    font-weight: 700;
    color: #f8fafc;
}
.subtitle-label {
    font-size: 12px;
    color: #94a3b8;
}
.card {
    background-color: #1e293b;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 14px;
}
.card-title {
    font-size: 14px;
    font-weight: 700;
    color: #f1f5f9;
}
.card-meta {
    font-size: 12px;
    color: #94a3b8;
}
.badge-active {
    background-color: #14532d;
    color: #86efac;
    border: 1px solid #16a34a;
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 12px;
    font-weight: 700;
}
.badge-inactive {
    background-color: #334155;
    color: #cbd5e1;
    border: 1px solid #475569;
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 12px;
    font-weight: 700;
}
.badge-failed {
    background-color: #7f1d1d;
    color: #fca5a5;
    border: 1px solid #dc2626;
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 12px;
    font-weight: 700;
}
.badge-busy {
    background-color: #78350f;
    color: #fde68a;
    border: 1px solid #d97706;
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 12px;
    font-weight: 700;
}
.info-strip {
    background-color: #162032;
    border: 1px solid #263449;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 12px;
    color: #cbd5e1;
}
.log-frame {
    background-color: #020617;
    border: 1px solid #334155;
    border-radius: 8px;
}
textview.log-view, textview.log-view text {
    background-color: #020617;
    color: #e2e8f0;
    font-family: monospace;
    font-size: 12px;
}
button.action-start {
    background-image: none;
    background-color: #15803d;
    color: #ffffff;
    border: 1px solid #16a34a;
}
button.action-start:hover {
    background-color: #16a34a;
}
button.action-stop {
    background-image: none;
    background-color: #b91c1c;
    color: #ffffff;
    border: 1px solid #dc2626;
}
button.action-stop:hover {
    background-color: #dc2626;
}
button.action-restart {
    background-image: none;
    background-color: #1d4ed8;
    color: #ffffff;
    border: 1px solid #2563eb;
}
button.action-restart:hover {
    background-color: #2563eb;
}
button.action-neutral {
    background-image: none;
    background-color: #334155;
    color: #f8fafc;
    border: 1px solid #475569;
}
button.action-neutral:hover {
    background-color: #475569;
}
"""


def _run_cmd(args: list[str], timeout: int = 10) -> tuple[int, str, str]:
    try:
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except Exception as exc:  # noqa: BLE001
        return 1, "", str(exc)


def _systemd_state(unit: str) -> str:
    code, out, _ = _run_cmd(["systemctl", "is-active", unit], timeout=5)
    val = out.splitlines()[0].strip() if out else ""
    if val:
        return val
    return "active" if code == 0 else "inactive"


def _port_open(port: int) -> bool:
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1.0):
            return True
    except OSError:
        return False


def _http_status(url: str, *, method: str = "GET", payload: dict | None = None, timeout: float = 4.0) -> int | None:
    data = None
    headers = {"User-Agent": "AbanControlPanel/1.0"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    try:
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return int(resp.status)
    except urllib.error.HTTPError as err:
        return int(err.code)
    except Exception:  # noqa: BLE001
        return None


def _captcha_check() -> tuple[bool, str]:
    """بررسی واقعی مسیر کپچا از طریق دامنه (همان مسیری که کاربران استفاده می‌کنند)."""
    url = f"{SITE_URL}/api/v1/auth/captcha"
    data = json.dumps({}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "AbanControlPanel/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(body)
            except json.JSONDecodeError:
                return False, f"پاسخ غیر JSON از کپچا (HTTP {resp.status})"
            payload = parsed.get("data") or {}
            if parsed.get("success") and payload.get("image_base64"):
                return True, f"کپچا سالم است (HTTP {resp.status})"
            return False, f"پاسخ کپچا ناقص است (HTTP {resp.status})"
    except urllib.error.HTTPError as err:
        return False, f"خطای HTTP {err.code} از مسیر کپچا"
    except Exception as exc:  # noqa: BLE001
        return False, f"عدم دسترسی به مسیر کپچا: {exc}"


def _read_build_version() -> str:
    path = os.path.join(BUILD_DIR, "version.json")
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return str(data.get("build") or data.get("version") or "?")
    except Exception:  # noqa: BLE001
        return "نامشخص"


def _read_journal_logs(filter_mode: str, lines: int = 220) -> str:
    if filter_mode == "backend":
        units = ["-u", BACKEND_UNIT]
    elif filter_mode == "nginx":
        units = ["-u", NGINX_UNIT]
    else:
        units = ["-u", BACKEND_UNIT, "-u", NGINX_UNIT, "-u", UMBRELLA_UNIT]

    cmd = ["journalctl", *units, "-n", str(lines), "--no-pager", "-o", "short-iso"]
    code, out, err = _run_cmd(cmd, timeout=6)
    if code != 0 and not out:
        return f"[خطا در خواندن لاگ‌ها]: {err or 'نامشخص'}"
    if not out:
        return "هنوز لاگی برای نمایش ثبت نشده است."

    if filter_mode == "errors":
        err_re = re.compile(
            r"(error|exception|traceback|failed|failure|critical|fatal|err\b|status=1|"
            r"address already in use|connection refused|timeout|warn|warning)",
            re.IGNORECASE,
        )
        filtered = [ln for ln in out.splitlines() if err_re.search(ln)]
        if not filtered:
            return "در ۲۲۰ خط اخیر خطا یا هشداری ثبت نشده است."
        return "\n".join(filtered)
    return out


class ServiceCard(Gtk.Box):
    def __init__(self, title: str, unit: str, subtitle: str, actions, on_action) -> None:
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=10)
        self.unit = unit
        self.on_action = on_action
        self.get_style_context().add_class("card")

        top = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8)
        title_box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=2)

        lbl_title = Gtk.Label(label=title)
        lbl_title.set_xalign(0)
        lbl_title.get_style_context().add_class("card-title")

        lbl_sub = Gtk.Label(label=subtitle)
        lbl_sub.set_xalign(0)
        lbl_sub.get_style_context().add_class("card-meta")

        title_box.pack_start(lbl_title, False, False, 0)
        title_box.pack_start(lbl_sub, False, False, 0)

        self.badge = Gtk.Label(label="در حال بررسی...")
        self.badge.set_valign(Gtk.Align.START)
        self.badge.get_style_context().add_class("badge-busy")

        top.pack_start(title_box, True, True, 0)
        top.pack_end(self.badge, False, False, 0)
        self.pack_start(top, False, False, 0)

        self.lbl_health = Gtk.Label(label="وضعیت: در حال بررسی...")
        self.lbl_health.set_xalign(0)
        self.lbl_health.set_line_wrap(True)
        self.lbl_health.get_style_context().add_class("card-meta")
        self.pack_start(self.lbl_health, False, False, 0)

        btns = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8)
        self.buttons: list[Gtk.Button] = []
        for label, action, css_class in actions:
            btn = Gtk.Button(label=label)
            btn.get_style_context().add_class(css_class)
            btn.connect("clicked", lambda _b, a=action: self.on_action(a, self.unit))
            btns.pack_start(btn, True, True, 0)
            self.buttons.append(btn)
        self.pack_start(btns, False, False, 0)

    def set_busy(self, busy: bool) -> None:
        for btn in self.buttons:
            btn.set_sensitive(not busy)

    def update_status(self, state: str, health_text: str) -> None:
        ctx = self.badge.get_style_context()
        for cls in ("badge-active", "badge-inactive", "badge-failed", "badge-busy"):
            ctx.remove_class(cls)

        if state == "active":
            self.badge.set_text("فعال ✅")
            ctx.add_class("badge-active")
        elif state in ("activating", "reloading", "deactivating"):
            self.badge.set_text("در حال تغییر...")
            ctx.add_class("badge-busy")
        elif state == "failed":
            self.badge.set_text("خطا ❌")
            ctx.add_class("badge-failed")
        else:
            self.badge.set_text("غیرفعال ⛔")
            ctx.add_class("badge-inactive")

        self.lbl_health.set_text(health_text)


class AbanControlWindow(Gtk.Window):
    def __init__(self) -> None:
        super().__init__(title="مدیریت آبان (حسابیکس)")
        self.set_default_size(1020, 760)
        self.set_position(Gtk.WindowPosition.CENTER)

        self._busy = False
        self._refreshing = False
        self._filter_mode = "all"
        self._last_log_text = ""

        root = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=0)
        self.add(root)

        # Header
        header = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=12)
        header.get_style_context().add_class("header-box")

        h_titles = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=2)
        lbl_h = Gtk.Label(label="مدیریت آبان — بک‌اند، Nginx و وب استاتیک")
        lbl_h.set_xalign(0)
        lbl_h.get_style_context().add_class("title-label")

        lbl_sub = Gtk.Label(
            label=f"دامنه: {SITE_URL}  |  وب: {WEB_ROOT}  |  اجرای خودکار: ۱۲۰ ثانیه پس از بوت"
        )
        lbl_sub.set_xalign(0)
        lbl_sub.get_style_context().add_class("subtitle-label")
        h_titles.pack_start(lbl_h, False, False, 0)
        h_titles.pack_start(lbl_sub, False, False, 0)
        header.pack_start(h_titles, True, True, 0)

        self.btn_restart_all = Gtk.Button(label="ری‌استارت بک‌اند + Nginx")
        self.btn_restart_all.get_style_context().add_class("action-restart")
        self.btn_restart_all.connect("clicked", self._on_restart_all)

        btn_open_site = Gtk.Button(label="باز کردن سایت")
        btn_open_site.get_style_context().add_class("action-start")
        btn_open_site.connect("clicked", self._on_open_site)

        header.pack_end(btn_open_site, False, False, 0)
        header.pack_end(self.btn_restart_all, False, False, 0)
        root.pack_start(header, False, False, 0)

        # Body
        body = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        body.set_border_width(14)
        root.pack_start(body, True, True, 0)

        cards_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=12)
        cards_row.set_homogeneous(True)

        self.backend_card = ServiceCard(
            title="بک‌اند (FastAPI / Uvicorn)",
            unit=BACKEND_UNIT,
            subtitle="aban-backend.service  |  پورت 8000",
            actions=[
                ("شروع", "start", "action-start"),
                ("توقف", "stop", "action-stop"),
                ("ری‌استارت", "restart", "action-restart"),
            ],
            on_action=self._run_service_action,
        )
        self.nginx_card = ServiceCard(
            title="وب‌سرور (Nginx)",
            unit=NGINX_UNIT,
            subtitle="nginx.service  |  پورت 80 → /var/www/aban.zarfolio.ir",
            actions=[
                ("ری‌استارت", "restart", "action-restart"),
                ("ریلود", "reload", "action-neutral"),
            ],
            on_action=self._run_service_action,
        )
        cards_row.pack_start(self.backend_card, True, True, 0)
        cards_row.pack_start(self.nginx_card, True, True, 0)
        body.pack_start(cards_row, False, False, 0)

        self.info_strip = Gtk.Label(label="در حال بررسی وضعیت دامنه، نسخهٔ وب و تایمر بوت...")
        self.info_strip.set_xalign(0)
        self.info_strip.set_line_wrap(True)
        self.info_strip.get_style_context().add_class("info-strip")
        body.pack_start(self.info_strip, False, False, 0)

        # Logs toolbar
        log_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8)
        lbl_logs = Gtk.Label(label="لاگ‌های زنده:")
        lbl_logs.get_style_context().add_class("card-title")
        log_bar.pack_start(lbl_logs, False, False, 0)

        self.combo_filter = Gtk.ComboBoxText()
        self.combo_filter.append("all", "همه (بک‌اند + Nginx)")
        self.combo_filter.append("backend", "فقط بک‌اند")
        self.combo_filter.append("nginx", "فقط Nginx")
        self.combo_filter.append("errors", "فقط خطاها و هشدارها")
        self.combo_filter.set_active_id("all")
        self.combo_filter.connect("changed", self._on_filter_changed)
        log_bar.pack_start(self.combo_filter, False, False, 0)

        self.chk_auto = Gtk.CheckButton(label="به‌روزرسانی خودکار")
        self.chk_auto.set_active(True)
        log_bar.pack_start(self.chk_auto, False, False, 0)

        self.chk_scroll = Gtk.CheckButton(label="اسکرول خودکار")
        self.chk_scroll.set_active(True)
        log_bar.pack_start(self.chk_scroll, False, False, 0)

        btn_captcha = Gtk.Button(label="تست کپچا")
        btn_captcha.get_style_context().add_class("action-neutral")
        btn_captcha.connect("clicked", self._on_test_captcha)

        btn_copy = Gtk.Button(label="کپی لاگ")
        btn_copy.get_style_context().add_class("action-neutral")
        btn_copy.connect("clicked", self._on_copy_logs)

        btn_refresh = Gtk.Button(label="تازه‌سازی")
        btn_refresh.get_style_context().add_class("action-neutral")
        btn_refresh.connect("clicked", lambda *_: self._trigger_refresh(force_logs=True))

        log_bar.pack_end(btn_refresh, False, False, 0)
        log_bar.pack_end(btn_copy, False, False, 0)
        log_bar.pack_end(btn_captcha, False, False, 0)
        body.pack_start(log_bar, False, False, 0)

        # Log text area
        self.log_scroll = Gtk.ScrolledWindow()
        self.log_scroll.set_policy(Gtk.PolicyType.AUTOMATIC, Gtk.PolicyType.AUTOMATIC)
        self.log_scroll.get_style_context().add_class("log-frame")

        self.log_view = Gtk.TextView()
        self.log_view.set_editable(False)
        self.log_view.set_cursor_visible(False)
        self.log_view.set_wrap_mode(Gtk.WrapMode.WORD_CHAR)
        self.log_view.set_left_margin(10)
        self.log_view.set_right_margin(10)
        self.log_view.set_top_margin(8)
        self.log_view.set_bottom_margin(8)
        self.log_view.get_style_context().add_class("log-view")

        self.log_buffer = self.log_view.get_buffer()
        self.tag_err = self.log_buffer.create_tag("err", foreground="#f87171", weight=Pango.Weight.BOLD)
        self.tag_warn = self.log_buffer.create_tag("warn", foreground="#fbbf24")
        self.tag_ok = self.log_buffer.create_tag("ok", foreground="#4ade80")
        self.tag_info = self.log_buffer.create_tag("info", foreground="#cbd5e1")

        self.log_scroll.add(self.log_view)
        body.pack_start(self.log_scroll, True, True, 0)

        self.lbl_footer = Gtk.Label(label="آماده")
        self.lbl_footer.set_xalign(0)
        self.lbl_footer.get_style_context().add_class("card-meta")
        body.pack_start(self.lbl_footer, False, False, 0)

        self._trigger_refresh(force_logs=True)
        GLib.timeout_add(3000, self._on_poll_timer)

    # ------------------------------------------------------------------ actions
    def _on_poll_timer(self) -> bool:
        if self.chk_auto.get_active():
            self._trigger_refresh(force_logs=False)
        return True

    def _on_filter_changed(self, _combo) -> None:
        self._filter_mode = self.combo_filter.get_active_id() or "all"
        self._last_log_text = ""
        self._trigger_refresh(force_logs=True)

    def _on_open_site(self, _btn) -> None:
        subprocess.Popen(["xdg-open", SITE_URL], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def _on_copy_logs(self, _btn) -> None:
        clip = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)
        start, end = self.log_buffer.get_bounds()
        clip.set_text(self.log_buffer.get_text(start, end, False), -1)
        self.lbl_footer.set_text("لاگ‌ها در کلیپ‌بورد کپی شدند.")

    def _on_test_captcha(self, _btn) -> None:
        self.lbl_footer.set_text("در حال تست مسیر کپچا از طریق دامنه...")

        def worker() -> None:
            ok, detail = _captcha_check()
            GLib.idle_add(self._on_captcha_result, ok, detail)

        threading.Thread(target=worker, daemon=True).start()

    def _on_captcha_result(self, ok: bool, detail: str) -> None:
        self.lbl_footer.set_text(("✅ " if ok else "❌ ") + detail)
        return False

    def _set_busy(self, busy: bool, msg: str | None = None) -> None:
        self._busy = busy
        self.backend_card.set_busy(busy)
        self.nginx_card.set_busy(busy)
        self.btn_restart_all.set_sensitive(not busy)
        if msg:
            self.lbl_footer.set_text(msg)

    def _run_service_action(self, action: str, unit: str) -> None:
        if self._busy:
            return
        verb = {"start": "شروع", "stop": "توقف", "restart": "ری‌استارت", "reload": "ریلود"}.get(action, action)
        self._set_busy(True, f"در حال اجرای «{verb}» روی {unit}...")

        def worker() -> None:
            code, _out, err = _run_cmd(["pkexec", "systemctl", action, unit], timeout=90)
            GLib.idle_add(self._on_action_done, action, unit, code, err)

        threading.Thread(target=worker, daemon=True).start()

    def _on_restart_all(self, _btn) -> None:
        if self._busy:
            return
        self._set_busy(True, "در حال ری‌استارت بک‌اند و Nginx...")

        def worker() -> None:
            code, _out, err = _run_cmd(
                ["pkexec", "systemctl", "restart", BACKEND_UNIT, NGINX_UNIT],
                timeout=90,
            )
            GLib.idle_add(self._on_action_done, "restart", "بک‌اند + Nginx", code, err)

        threading.Thread(target=worker, daemon=True).start()

    def _on_action_done(self, action: str, target: str, code: int, err: str) -> None:
        if code == 0:
            self._set_busy(False, f"عملیات {action} روی {target} با موفقیت انجام شد.")
        elif code in (126, 127):
            self._set_busy(False, "عملیات توسط کاربر لغو شد یا احراز هویت انجام نشد.")
        else:
            self._set_busy(False, f"خطا در {action} ({target}): {err or f'exit {code}'}")
        self._last_log_text = ""
        self._trigger_refresh(force_logs=True)

    # ------------------------------------------------------------------ refresh
    def _trigger_refresh(self, force_logs: bool = False) -> None:
        if self._refreshing:
            return
        self._refreshing = True
        filter_mode = self._filter_mode

        def worker() -> None:
            b_state = _systemd_state(BACKEND_UNIT)
            n_state = _systemd_state(NGINX_UNIT)
            _, timer_enabled, _ = _run_cmd(["systemctl", "is-enabled", BOOT_TIMER_UNIT], timeout=3)

            b_port = _port_open(8000)
            b_http = _http_status("http://127.0.0.1:8000/api/v1/health") if b_port else None
            n_port = _port_open(80)
            domain_health = _http_status(f"{SITE_URL}/api/v1/health", timeout=6)
            version = _read_build_version()
            web_root_ok = os.path.isfile(os.path.join(WEB_ROOT, "index.html"))
            project_link = os.path.realpath(PROJECT_ROOT)

            logs = _read_journal_logs(filter_mode, lines=220)
            GLib.idle_add(
                self._apply_refresh,
                b_state,
                b_port,
                b_http,
                n_state,
                n_port,
                domain_health,
                version,
                web_root_ok,
                project_link,
                timer_enabled or "unknown",
                logs,
                force_logs,
            )

        threading.Thread(target=worker, daemon=True).start()

    def _apply_refresh(
        self,
        b_state: str,
        b_port: bool,
        b_http: int | None,
        n_state: str,
        n_port: bool,
        domain_health: int | None,
        version: str,
        web_root_ok: bool,
        project_link: str,
        timer_enabled: str,
        logs: str,
        force_logs: bool,
    ) -> None:
        self._refreshing = False

        if b_http == 200:
            b_health = "پورت 8000 باز | /api/v1/health: 200 OK ✅"
        elif b_port:
            b_health = f"پورت 8000 باز | پاسخ HTTP: {b_http or 'در حال راه‌اندازی...'}"
        else:
            b_health = "پورت 8000 بسته (بک‌اند در دسترس نیست)"
        self.backend_card.update_status(b_state, b_health)

        if n_port and web_root_ok:
            n_health = f"پورت 80 باز | ریشهٔ وب: {WEB_ROOT} ✅"
        elif n_port:
            n_health = f"پورت 80 باز | اما index.html در {WEB_ROOT} نیست ❌"
        else:
            n_health = "پورت 80 بسته (Nginx در دسترس نیست)"
        self.nginx_card.update_status(n_state, n_health)

        if domain_health == 200:
            domain_txt = "سالم ✅"
        elif domain_health is None:
            domain_txt = "بدون پاسخ (Arvan/شبکه) ❌"
        else:
            domain_txt = f"HTTP {domain_health} ❌"

        timer_txt = "فعال" if timer_enabled == "enabled" else timer_enabled
        self.info_strip.set_text(
            f"دامنه: {domain_txt}   |   نسخهٔ وب: {version}   |   "
            f"تایمر بوت: {timer_txt}   |   مسیر پروژه: {project_link}"
        )

        if force_logs or logs != self._last_log_text:
            self._last_log_text = logs
            self._render_logs(logs)

    def _render_logs(self, logs: str) -> None:
        self.log_buffer.set_text("")
        err_re = re.compile(r"(error|exception|traceback|failed|failure|critical|fatal|status=1)", re.IGNORECASE)
        warn_re = re.compile(r"(warning|warn\b|deactivating|reloading)", re.IGNORECASE)
        ok_re = re.compile(r"(application startup complete|uvicorn running|started |200\b|success)", re.IGNORECASE)

        for line in logs.splitlines():
            tag = self.tag_info
            if err_re.search(line):
                tag = self.tag_err
            elif warn_re.search(line):
                tag = self.tag_warn
            elif ok_re.search(line):
                tag = self.tag_ok
            end_iter = self.log_buffer.get_end_iter()
            self.log_buffer.insert_with_tags(end_iter, line + "\n", tag)

        if self.chk_scroll.get_active():
            GLib.idle_add(self._scroll_to_bottom)

    def _scroll_to_bottom(self) -> bool:
        adj = self.log_scroll.get_vadjustment()
        adj.set_value(max(0.0, adj.get_upper() - adj.get_page_size()))
        return False


def main() -> int:
    css_provider = Gtk.CssProvider()
    css_provider.load_from_data(APP_CSS)
    screen = Gdk.Screen.get_default()
    if screen is not None:
        Gtk.StyleContext.add_provider_for_screen(
            screen, css_provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
        )

    win = AbanControlWindow()
    win.connect("destroy", Gtk.main_quit)
    win.show_all()
    Gtk.main()
    return 0


if __name__ == "__main__":
    sys.exit(main())
