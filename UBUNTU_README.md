# Hesabix Accounting System - Ubuntu / Linux Edition
## سیستم جامع مالی و حسابداری حسابیکس - مخصوص اوبونتو

این پکیج به صورت اختصاصی برای سیستم‌عامل **Ubuntu (20.04 / 22.04 / 24.04)** و سایر توزیع‌های لینوکس بهینه‌سازی شده است:
- تمام فایل‌های متنی و اسکریپت‌ها با انکودینگ **UTF-8** و پایان خطوط یونیکس (**LF**) ذخیره شده‌اند تا خطای `\r: command not found` پیش نیاید.
- مجوزهای فایل‌های اجرایی (`chmod +x`) برای تمام اسکریپت‌های شل (`*.sh`) لحاظ شده است.
- فایل‌های اضافه، کش‌های موقت ویندو و فایل‌های باینری مخصوص ویندوز حذف شده‌اند.

---

### ۱. پیش‌نیازهای پیشنهادی روی اوبونتو
```bash
sudo apt update
sudo apt install -y curl git unzip docker.io docker-compose-v2
```

---

### ۲. نحوه اجرای سریع با داکر (Docker)
پس از خارج کردن فایل از حالت فشرده (`unzip hesabix_ubuntu.zip`):
```bash
cd hesabix
docker compose up -d --build
```
سرویس بک‌اند روی پورت `8000` و دیتابیس PostgreSQL روی پورت `5433` در دسترس خواهند بود:
- آدرس API: `http://localhost:8000`
- مستندات Swagger: `http://localhost:8000/docs`

---

### ۳. اسکریپت استقرار سرور (Production Deployment)
برای استقرار کامل روی سرور اختصاصی یا VPS با Nginx و گواهی SSL رایگان:
```bash
sudo bash deploy.sh
```

---

### ۴. ساخت و اجرای نسخه وب فرانت‌اند (Flutter Web)
```bash
bash build_web.sh
# یا
bash run_web.sh
```

---

### ۵. ساختار پوشه‌ها
- `hesabixAPI/`: سورس‌کد بک‌اند پایتون (FastAPI + SQLAlchemy + Alembic).
- `hesabixUI/`: سورس‌کد فرانت‌اند فلاتر (Flutter Web & Linux Desktop).
- `scripts/`: اسکریپت‌های مدیریت، پیکربندی Nginx، فایروال و بهینه‌سازی اوبونتو.
- `backup/`: فایل‌های پشتیبان و سید اولیه دیتابیس.
- `plugins/`: افزونه‌های ووکامرس، وردپرس و وب‌سایت.
