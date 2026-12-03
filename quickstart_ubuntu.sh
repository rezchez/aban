#!/usr/bin/env bash
set -e

# ==============================================================================
# Hesabix Ubuntu Quickstart
# راهنمای اجرای سریع حسابیکس روی اوبونتو / لینوکس
# ==============================================================================

echo "=========================================================="
echo "    Hesabix Accounting System - Ubuntu Quickstart         "
echo "=========================================================="

# تنظیم مجوز دسترسی فایل‌های اسکریپت
chmod +x *.sh scripts/*.sh 2>/dev/null || true

echo ""
echo "لطفاً نحوه اجرا را انتخاب کنید:"
echo "  [1] اجرای سریع با Docker (FastAPI Backend + PostgreSQL)"
echo "  [2] استقرار کامل و سروری با Nginx و دامنه‌ها (deploy.sh)"
echo "  [3] اجرای رابط کاربری تحت وب (Flutter Web)"
echo "  [4] اجرای فقط بک‌اند به صورت Native (Python virtualenv)"
echo ""
read -p "گزینه مورد نظر را وارد کنید [1-4] (پیش‌فرض: 1): " choice
choice=${choice:-1}

case "$choice" in
    1)
        echo "در حال اجرای کانتینرهای داکر..."
        docker compose up -d --build
        echo ""
        echo "کانتینرها با موفقیت راه‌اندازی شدند."
        echo "آدرس سرویس API: http://localhost:8000"
        echo "مستندات Swagger: http://localhost:8000/docs"
        ;;
    2)
        echo "در حال اجرای اسکریپت جامع استقرار..."
        sudo bash deploy.sh
        ;;
    3)
        echo "در حال اجرای نسخه وب حسابیکس..."
        bash run_web.sh
        ;;
    4)
        echo "در حال راه‌اندازی محیط پایتون برای بک‌اند..."
        cd hesabixAPI
        if [ ! -d "venv" ]; then
            python3 -m venv venv
        fi
        source venv/bin/activate
        pip install -r requirements.txt
        uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
        ;;
    *)
        echo "گزینه نامعتبر است."
        exit 1
        ;;
esac
