# Aban (آبان) — سامانه جامع مالی و حسابداری ابری

**آبان (Aban)** یک سامانه جامع و مدرن حسابداری و مدیریت مالی برای کسب‌وکارهای کوچک و متوسط است که از یک بک‌اند پرقدرت با **FastAPI + PostgreSQL** و رابط کاربری **Flutter** (وب، دسکتاپ و موبایل) تشکیل شده است.

- **وب‌سایت و سامانه اصلی:** [https://aban.zarfolio.ir](https://aban.zarfolio.ir)
- **مستندات API (Swagger):** [https://aban.zarfolio.ir/docs](https://aban.zarfolio.ir/docs)
- **مخزن گیت‌هاب:** [https://github.com/rezchez/aban](https://github.com/rezchez/aban.git)

---

## ویژگی‌های کلیدی

- **حسابداری کامل:** ثبت و مدیریت اسناد حسابداری، فاکتورهای خرید و فروش، برگشت از فروش/خرید، دریافت و پرداخت، مدیریت چک‌ها، خزانه‌داری و انبارداری
- **چندکسب‌وکاره و چندکاربره:** مدیریت هم‌زمان چندین کسب‌وکار با سطوح دسترسی پیشرفته (RBAC)
- **دستیار هوشمند مالی (AI):** تحلیل مالی، پاسخ‌گویی هوشمند و اجرای ابزارهای حسابداری
- **تقویم شمسی و چندزبانه‌بودن:** پشتیبانی کامل از تقویم جلالی (شمسی) و میلادی همراه با رابط کاربری فارسی و انگلیسی
- **امکانات مالیاتی و ارتباطی:** پشتیبانی از سامانه مودیان، گزارش‌های مالیاتی، اعلان‌های لحظه‌ای و چت زنده (WebSocket)
- **امنیت بالا:** احراز هویت با JWT و API Key، رمزنگاری کلیدهای حساس و ارتباط امن HTTPS

---

## معماری و فناوری‌ها

### بک‌اند (Backend)
- **Python 3.11 / 3.12** و **FastAPI**
- **PostgreSQL 16** به‌عنوان پایگاه‌داده اصلی
- **SQLAlchemy** (ORM) و **Alembic** (مدیریت Migrationها)
- **Uvicorn** اجراشده روی `127.0.0.1:8000` (تحت سرویس `aban-backend.service`)

### فرانت‌اند (Frontend)
- **Flutter Web** با طراحی واکنش‌گرا و Material Design
- خروجی استاتیک وب در مسیر `/var/www/aban.zarfolio.ir`

### زیرساخت و وب‌سرور (Infrastructure)
- **Nginx:** سرو فایل‌های استاتیک فرانت‌اند از `/var/www/aban.zarfolio.ir` و Reverse Proxy برای مسیرهای `/api`، `/ws` و `/docs` به سمت بک‌اند (`127.0.0.1:8000`)
- **SSL/TLS:** گواهی امن با Let's Encrypt روی دامنه `aban.zarfolio.ir`
- **Systemd:** مدیریت سرویس‌های `aban-backend.service` و `nginx.service`

---

## پیش‌نیازهای سیستم

### سیستم‌عامل
- **Ubuntu 22.04 LTS** یا بالاتر (پیشنهادی: **Ubuntu 24.04 LTS**)
- **Debian 12** یا بالاتر

### حداقل سخت‌افزار
- **CPU:** 2 هسته (پیشنهادی: 4 هسته یا بیشتر)
- **RAM:** 8 GB (پیشنهادی: 12 GB یا بیشتر)
- **فضای دیسک:** حداقل 10 GB فضای آزاد (پیشنهادی: 20 GB)

### نرم‌افزارهای موردنیاز
- Git
- Python 3.11+ و `venv`
- PostgreSQL
- Nginx
- Flutter SDK (برای بیلد نسخه وب و کلاینت‌ها)
- Certbot (برای دریافت و تمدید SSL)

---

## راه‌اندازی و توسعه محلی

### ۱. دریافت سورس پروژه
```bash
git clone https://github.com/rezchez/aban.git
cd aban
```

### ۲. راه‌اندازی بومی روی اوبونتو (بدون داکر)
```bash
sudo bash setup_native.sh
```

سپس در دو ترمینال جداگانه بک‌اند و فرانت‌اند را اجرا کنید:
```bash
# اجرای بک‌اند (پورت 8000)
bash start_backend.sh

# اجرای فرانت‌اند Flutter Web (پورت 8080)
bash start_frontend.sh
```

همچنین می‌توانید از اسکریپت `run_local.sh` برای مدیریت سریع بک‌اند استفاده کنید:
```bash
bash run_local.sh migrate        # اعمال migrationهای دیتابیس
bash run_local.sh serve          # اجرای سرور توسعه با reload
bash run_local.sh serve-workers  # اجرای چند worker
bash run_local.sh test           # اجرای تست‌ها
```

### ۳. اجرا با Docker Compose
```bash
docker compose up -d --build
```
پس از اجرا:
- **آدرس API:** `http://localhost:8000`
- **مستندات Swagger:** `http://localhost:8000/docs`
- **بررسی سلامت سرویس:** `http://localhost:8000/api/v1/health`
- **پورت PostgreSQL:** `127.0.0.1:5433`

---

## استقرار و مدیریت روی سرور (`aban.zarfolio.ir`)

### ساخت نسخه وب (Flutter Web)
```bash
bash build_web.sh
```

### استقرار و به‌روزرسانی خودکار
```bash
# نصب و راه‌اندازی کامل روی سرور
sudo bash deploy.sh

# به‌روزرسانی پروژه روی سرور
sudo bash update.sh
```

### مدیریت سرویس‌ها (Systemd)
```bash
# وضعیت و لاگ سرویس بک‌اند آبان
systemctl status aban-backend.service
systemctl restart aban-backend.service
journalctl -u aban-backend.service -f

# وضعیت Nginx
systemctl status nginx.service
```

### پنل کنترل دسکتاپ آبان
برای بررسی وضعیت سرویس‌ها، سلامت دامنه `https://aban.zarfolio.ir`، تست کپچا و مشاهده لاگ‌ها می‌توانید از پنل گرافیکی GTK استفاده کنید:
```bash
python3 scripts/aban_control_ui.py
```

---

## نکات امنیتی

- **SSL/TLS:** در محیط عملیاتی (`aban.zarfolio.ir`) همیشه از HTTPS استفاده کنید.
- **مدیریت فایل `.env`:** تنظیمات و کلیدهای حساس را فقط در فایل `.env` (خارج از Git، با مجوز `600`) نگهداری کنید و هیچ‌گاه کلیدهای API را داخل کد منبع قرار ندهید.
- **بکاپ‌گیری منظم:** برای پایگاه‌داده PostgreSQL زمان‌بندی پشتیبان‌گیری منظم تنظیم کنید.

---

## مجوز (License)

این پروژه تحت مجوز **GNU General Public License v3.0 (GPL-3.0)** منتشر شده است.

---

**Aban (آبان)** — سامانه جامع حسابداری و مدیریت مالی ابری | [aban.zarfolio.ir](https://aban.zarfolio.ir)
