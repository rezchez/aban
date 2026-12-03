# Aban Accounting System — Ubuntu / Linux Edition
## سیستم جامع مالی و حسابداری آبان — نسخه اوبونتو و لینوکس

این مجموعه برای اجرا و استقرار روی **Ubuntu (22.04 / 24.04)** و سایر توزیع‌های لینوکس بهینه‌سازی شده است:
- تمام فایل‌های متنی و اسکریپت‌ها با انکودینگ **UTF-8** و پایان خطوط یونیکس (**LF**) ذخیره شده‌اند تا خطای `\r: command not found` رخ ندهد.
- مجوزهای اجرایی (`chmod +x`) برای اسکریپت‌های شل (`*.sh`) تنظیم شده است.

---

### ۱. پیش‌نیازهای پیشنهادی روی اوبونتو
```bash
sudo apt update
sudo apt install -y curl git unzip docker.io docker-compose-v2
```

---

### ۲. نحوه اجرای سریع با داکر (Docker)
```bash
git clone https://github.com/rezchez/aban.git
cd aban
docker compose up -d --build
```
سرویس بک‌اند روی پورت `8000` و دیتابیس PostgreSQL روی پورت `5433` در دسترس خواهند بود:
- آدرس API: `http://localhost:8000`
- مستندات Swagger: `http://localhost:8000/docs`

---

### ۳. راه‌اندازی بومی (بدون داکر) و استقرار سرور
برای نصب بومی در محیط توسعه:
```bash
sudo bash setup_native.sh
```

برای استقرار کامل روی سرور دامنه `aban.zarfolio.ir` همراه با Nginx و SSL:
```bash
sudo bash deploy.sh
```

---

### ۴. ساخت و اجرای نسخه وب فرانت‌اند (Flutter Web)
```bash
bash build_web.sh
# یا برای اجرای سریع وب
bash run_web.sh
```

---

### ۵. اجزای پروژه
- **بک‌اند (API):** سرویس FastAPI + SQLAlchemy + Alembic + PostgreSQL (`aban-backend.service`).
- **فرانت‌اند (UI):** اپلیکیشن Flutter برای وب (`/var/www/aban.zarfolio.ir`)، اندروید و دسکتاپ.
- **اسکریپت‌های مدیریت (`scripts/`):** تنظیمات Nginx، بهینه‌سازی PostgreSQL، ابزارهای بروزرسانی و پنل مدیریت دسکتاپ آبان (`scripts/aban_control_ui.py`).
- **افزونه‌ها (`plugins/`):** افزونه‌های اتصال و یکپارچه‌سازی با سرویس‌های جانبی.
