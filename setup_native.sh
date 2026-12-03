#!/usr/bin/env bash
set -e

# ==============================================================================
# Hesabix Native (No Docker) Setup Script for Ubuntu
# اسکریپت نصب و راه‌اندازی بومی حسابیکس بدون داکر روی اوبونتو
# ==============================================================================

echo "=========================================================="
echo "    Hesabix Native Setup (بدون داکر)                      "
echo "=========================================================="

if [ "$EUID" -ne 0 ]; then
  echo "خطا: لطفاً این اسکریپت را با دسترسی root (sudo) اجرا کنید:"
  echo "  sudo bash setup_native.sh"
  exit 1
fi

REAL_USER="${SUDO_USER:-$USER}"
REAL_HOME=$(eval echo "~$REAL_USER")
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$SCRIPT_DIR/hesabixAPI"

echo "۱. به‌روزرسانی مخازن و نصب پیش‌نیازها..."
apt update
apt install -y postgresql postgresql-contrib libpq-dev \
  python3.12 python3.12-venv python3-pip \
  build-essential libffi-dev libgobject-2.0-0 libpango-1.0-0 libpangocairo-1.0-0 libcairo2 \
  curl git unzip

echo "۲. فعال‌سازی و راه‌اندازی سرویس PostgreSQL..."
systemctl enable --now postgresql

echo "۳. پیکربندی کاربر و پایگاه‌داده حسابیکس..."
sudo -u postgres psql <<'SQL'
DO $do$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_user WHERE usename = 'hesabix') THEN
    CREATE USER hesabix WITH PASSWORD 'root' SUPERUSER;
  ELSE
    ALTER USER hesabix WITH PASSWORD 'root' SUPERUSER;
  END IF;
END
$do$;
SQL

sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = 'hesabix'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE DATABASE hesabix OWNER hesabix;"

sudo -u postgres psql -d hesabix -c "GRANT ALL ON SCHEMA public TO hesabix;" || true

echo "۴. تنظیم فایل .env بک‌اند..."
cat > "$API_DIR/.env" <<'EOF'
APP_NAME=Hesabix API
ENVIRONMENT=development
DEBUG=true
API_V1_PREFIX=/api/v1
APP_VERSION=0.1.0

# Database Settings
DB_USER=hesabix
DB_PASSWORD=root
DB_HOST=localhost
DB_PORT=5432
DB_NAME=hesabix
SQLALCHEMY_ECHO=false
DB_POOL_SIZE=10
DB_MAX_OVERFLOW=10
DB_POOL_TIMEOUT=30
DB_POOL_RECYCLE=1800

LOG_LEVEL=INFO
REDIS_ENABLED=false
EOF
chown "$REAL_USER:$REAL_USER" "$API_DIR/.env"

echo "۵. ساخت Virtualenv پایتون و نصب وابستگی‌ها..."
su - "$REAL_USER" -c "
  cd '$API_DIR'
  if [ ! -d '.venv' ]; then
    python3.12 -m venv .venv
  fi
  source .venv/bin/activate
  pip install --upgrade pip setuptools wheel
  pip install -e .
"

echo "۶. اجرای مایگریشن‌های دیتابیس (Alembic)..."
su - "$REAL_USER" -c "
  cd '$API_DIR'
  source .venv/bin/activate
  alembic upgrade head
"

echo "۷. بررسی یا نصب Flutter (برای فرانت‌اند)..."
if ! command -v flutter >/dev/null 2>&1; then
  echo "در حال نصب Flutter از طریق Snap..."
  snap install flutter --classic || true
fi

echo ""
echo "=========================================================="
echo "✓ نصب و پیکربندی با موفقیت انجام شد!"
echo "=========================================================="
echo "برای اجرای سرویس‌ها بدون داکر:"
echo "  - اجرای بک‌اند:      bash start_backend.sh"
echo "  - اجرای فرانت‌اند:    bash start_frontend.sh"
echo "  - اجرای همزمان:       bash dev.sh"
echo "=========================================================="
