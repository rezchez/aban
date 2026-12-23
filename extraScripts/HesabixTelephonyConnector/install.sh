#!/usr/bin/env bash
# Bootstrap نصب Aban Telephony Connector روی Issabel/Asterisk
# یک خطی (با sudo):
#   curl -fsSL https://source.hesabix.ir/aban/arc/raw/branch/master/extraScripts/AbanTelephonyConnector/install.sh | sudo bash
# یک خطی (بدون sudo — ورود مستقیم root، مثلاً Debian/Issabel):
#   curl -fsSL https://source.hesabix.ir/aban/arc/raw/branch/master/extraScripts/AbanTelephonyConnector/install.sh | bash
# پیش‌فرض API را عوض کنید (اختیاری):
#   curl -fsSL .../install.sh | ABAN_API_URL=https://my-api.example.com bash
set -euo pipefail

RAW_BASE="${ABAN_PBX_RAW_BASE:-https://source.hesabix.ir/aban/arc/raw/branch/master/extraScripts/AbanTelephonyConnector}"
INSTALL_DIR="${ABAN_PBX_DIR:-/opt/AbanTelephonyConnector}"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  if command -v sudo >/dev/null 2>&1; then
    echo "با root اجرا کنید: curl ... | sudo bash" >&2
  else
    echo "با کاربر root اجرا کنید (sudo در این سیستم نیست): curl ... | bash" >&2
  fi
  exit 1
fi

echo "==> نصب Aban PBX Connector"
echo "    نیازمندی: Python ≥3.8 (روی Issabel/Rocky8 در صورت نیاز python39 خودکار نصب می‌شود)"
mkdir -p "$INSTALL_DIR/bin" "$INSTALL_DIR/app" "$INSTALL_DIR/systemd"

download() {
  local url="$1" out="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --connect-timeout 20 --max-time 120 "$url" -o "$out"
  elif command -v wget >/dev/null 2>&1; then
    wget -q -O "$out" "$url"
  else
    echo "curl یا wget لازم است. ابتدا یکی را نصب کنید، سپس دوباره اجرا کنید." >&2
    exit 1
  fi
}

# اول خود CLI را بیاور تا تشخیص OS و نصب پیش‌نیازها را انجام دهد
echo "==> دریافت aban-pbx…"
download "${RAW_BASE}/bin/aban-pbx" "$INSTALL_DIR/bin/aban-pbx"
chmod +x "$INSTALL_DIR/bin/aban-pbx"
ln -sfn "$INSTALL_DIR/bin/aban-pbx" /usr/local/bin/aban-pbx

export ABAN_PBX_DIR="$INSTALL_DIR"
export ABAN_PBX_RAW_BASE="$RAW_BASE"
# اگر از قبل تنظیم شده، برای پیش‌فرض ویزارد حفظ می‌شود
export ABAN_API_URL="${ABAN_API_URL:-https://hsxn.hesabix.ir}"

# نصب کامل (شامل تشخیص توزیع + پیش‌نیازها + ویزارد)
# ورودی ترمینال را وصل می‌کنیم تا ویزارد با curl|bash هم کار کند
if [[ -r /dev/tty ]]; then
  exec /usr/local/bin/aban-pbx install </dev/tty
else
  exec /usr/local/bin/aban-pbx install
fi
