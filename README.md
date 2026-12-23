<div align="center">

<img src="abanAPI/assets/logo-blue.png" alt="Aban Logo" width="110" />

# آبان (Aban) — سامانه جامع مالی و حسابداری ابری

**پلتفرم مدرن، متن‌باز و مقیاس‌پذیر حسابداری و مدیریت مالی برای کسب‌وکارهای کوچک و متوسط**

مجهز به بک‌اند پرقدرت **FastAPI + PostgreSQL** و **فرانت‌اند دوحالته**: نسخه جدید **Next.js 16** برای وب و نسخه چندپلتفرمی **Flutter / Dart** برای وب، دسکتاپ و موبایل.

<br />

[![Backend](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%2016-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Frontend Next.js](https://img.shields.io/badge/Web%20(New)-Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Frontend Flutter](https://img.shields.io/badge/Cross--Platform-Flutter%20%2F%20Dart-02569B?style=flat-square&logo=flutter&logoColor=white)](https://flutter.dev/)
[![License](https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square)](https://www.gnu.org/licenses/gpl-3.0.html)

<br />

[🌐 سامانه اصلی](https://aban.zarfolio.ir) · [📚 مستندات API (Swagger)](https://aban.zarfolio.ir/docs) · [💻 مخزن گیت‌هاب](https://github.com/rezchez/aban)

</div>

---

## معرفی پروژه

**آبان (Aban)** یک سامانه جامع حسابداری ابری است که تمامی نیازهای مالی، فروش، خرید، انبارداری، خزانه‌داری، چک و گزارش‌گیری کسب‌وکارها را پوشش می‌دهد.

برای پاسخ‌گویی به نیازهای مختلف کاربران و توسعه‌دهندگان، لایه فرانت‌اند آبان به‌صورت **دوحالته (Dual-Mode)** طراحی و توسعه داده می‌شود:

1. **نسخه جدید وب (`frontend/`) — Next.js 16 + React 19 + TypeScript + Tailwind CSS:**  
   رابط کاربری مدرن، سبک، سریع و بهینه برای مرورگر (سرو روی پورت `3005`) با تجربه کاربری روان و معماری App Router و Turbopack.
2. **نسخه چندپلتفرمی (`abanUI/aban_ui/`) — Flutter & Dart 3.9+:**  
   کلاینت کامل و یکپارچه برای **وب، اندروید، iOS، ویندوز، لینوکس و macOS** با پشتیبانی کامل از امکانات بومی دستگاه (اسکنر بارکد، چاپ و PDF، اعلان‌ها و ذخیره‌سازی امن).

---

## مقایسه دو نسخه فرانت‌اند

| ویژگی | نسخه جدید وب (`frontend/`) | نسخه چندپلتفرمی (`abanUI/aban_ui/`) |
| :--- | :--- | :--- |
| **فناوری اصلی** | Next.js 16 (App Router) · React 19 · TypeScript | Flutter · Dart ^3.9.2 · Material Design |
| **استایل و UI** | Tailwind CSS 3 · Lucide Icons | ویجت‌های اختصاصی Flutter · `fl_chart` · `data_table_2` |
| **پلتفرم‌های هدف** | وب (مرورگرهای مدرن دسکتاپ و موبایل) | Web · Android · iOS · Windows · Linux · macOS |
| **پورت توسعه محلی** | `3005` (`http://localhost:3005`) | `8080` (`http://localhost:8080`) |
| **مدیر پکیج / ابزار اجرا** | `bun` یا `npm` (همراه با Turbopack) | `flutter` CLI |
| **مناسب برای** | بارگذاری فوق‌سریع وب، SEO، توسعه مدرن وب | اپلیکیشن موبایل/دسکتاپ، چاپ مستقیم، اسکنر بارکد و سخت‌افزار |
| **وضعیت** | در حال مهاجرت و تکمیل ماژول‌ها | نسخه کامل و فعال چندپلتفرمی |

---

## تصاویر و اسکرین‌شات‌ها

> **راهنمای افزودن تصاویر:** فایل‌های اسکرین‌شات خود را در مسیر `docs/screenshots/` با نام‌های زیر قرار دهید تا به‌صورت خودکار در گیت‌هاب نمایش داده شوند.

### نسخه جدید وب (Next.js 16)

| داشبورد و مدیریت کسب‌وکار | فاکتور فروش و لیست اشخاص |
| :---: | :---: |
| ![Next.js Dashboard](docs/screenshots/nextjs-dashboard.png) | ![Next.js Sales](docs/screenshots/nextjs-sales.png) |
| *نمای کلی داشبورد، شاخص‌های مالی و ناوبری سریع* | *مدیریت فاکتورها، مشتریان و کالاها با جداول واکنش‌گرا* |

| بانکداری و خزانه‌داری | گزارش‌های مالی و صفحه ورود |
| :---: | :---: |
| ![Next.js Banking](docs/screenshots/nextjs-banking.png) | ![Next.js Login](docs/screenshots/nextjs-login.png) |
| *مدیریت حساب‌های بانکی، صندوق و تراکنش‌ها* | *احراز هویت امن و انتخاب کسب‌وکار* |

### نسخه چندپلتفرمی (Flutter / Dart)

| نسخه وب و دسکتاپ (Flutter) | نسخه موبایل (Android / iOS) |
| :---: | :---: |
| ![Flutter Desktop Dashboard](docs/screenshots/flutter-desktop.png) | ![Flutter Mobile UI](docs/screenshots/flutter-mobile.png) |
| *محیط کامل حسابداری در دسکتاپ و وب با تقویم شمسی* | *رابط کاربری بهینه برای موبایل همراه با اسکنر بارکد و اعلان‌ها* |

---

## ویژگی‌های کلیدی

- **حسابداری کامل:** ثبت و مدیریت اسناد حسابداری، فاکتورهای خرید و فروش، برگشت از فروش/خرید، دریافت و پرداخت، مدیریت چک‌ها، خزانه‌داری و انبارداری.
- **چندکسب‌وکاره و چندکاربره (RBAC):** مدیریت هم‌زمان چندین کسب‌وکار با سطوح دسترسی پیشرفته و مجوزهای دقیق برای هر کاربر.
- **دستیار هوشمند مالی (AI):** تحلیل مالی، پاسخ‌گویی هوشمند و اجرای ابزارهای حسابداری.
- **تقویم شمسی و چندزبانه‌بودن:** پشتیبانی کامل از تقویم جلالی (شمسی) و میلادی همراه با رابط کاربری فارسی (RTL) و انگلیسی.
- **امکانات مالیاتی و ارتباطی:** پشتیبانی از سامانه مودیان، گزارش‌های مالیاتی، اعلان‌های لحظه‌ای و چت زنده (WebSocket).
- **چاپ و بارکد:** تولید و چاپ PDF فاکتورها، QR Code و لیبل بارکد (در نسخه Flutter).
- **امنیت بالا:** احراز هویت با JWT و API Key، رمزنگاری کلیدهای حساس و ارتباط امن HTTPS.

---

## معماری سیستم

```mermaid
flowchart LR
    subgraph Clients["فرانت‌اند دوحالته (Dual-Mode Frontend)"]
        NEXT["Next.js 16\n(frontend/ · Port 3005)\nوب مدرن و سریع"]
        FLUTTER["Flutter / Dart\n(abanUI/aban_ui/ · Port 8080)\nWeb · Mobile · Desktop"]
    end

    NGINX["Nginx\nReverse Proxy + SSL/TLS"]
    API["FastAPI Backend\n(abanAPI/ · Port 8000)\nREST API + WebSocket"]
    DB[("PostgreSQL 16\nSQLAlchemy + Alembic")]

    NEXT --> NGINX
    FLUTTER --> NGINX
    NGINX --> API
    API --> DB
```

### فناوری‌ها

- **بک‌اند (`abanAPI/`):** Python 3.11/3.12 · FastAPI · PostgreSQL 16 · SQLAlchemy · Alembic · Uvicorn
- **فرانت‌اند جدید (`frontend/`):** Next.js 16 (Turbopack) · React 19 · TypeScript 5 · Tailwind CSS 3 · Lucide React
- **فرانت‌اند چندپلتفرمی (`abanUI/aban_ui/`):** Flutter · Dart ^3.9.2 · GoRouter · Dio · FL Chart · PDF/Printing
- **زیرساخت:** Nginx · Let's Encrypt (SSL/TLS) · Systemd (`aban-backend.service`) · Docker Compose

---

## ساختار پروژه

```text
aban/
├── abanAPI/                  # بک‌اند FastAPI، مدل‌های SQLAlchemy، Migrationهای Alembic
├── frontend/                 # فرانت‌اند جدید وب با Next.js 16 + React 19 + Tailwind
│   └── src/app/              # مسیرها: login, businesses, business, persons, products, sales, banking, reports, user
├── abanUI/
│   └── aban_ui/              # فرانت‌اند چندپلتفرمی Flutter / Dart (Web, Android, iOS, Desktop)
├── docs/                     # مستندات فنی و مسیر اسکرین‌شات‌ها (docs/screenshots/)
├── plugins/                  # افزونه‌ها و یکپارچه‌سازی‌های جانبی
├── docker-compose.yml        # اجرای سریع با Docker
├── run_aban_local.sh         # اجرای هم‌زمان PostgreSQL + Backend + Next.js
├── start_backend.sh          # اجرای مستقل بک‌اند (پورت 8000)
├── start_frontend.sh         # اجرای مستقل فرانت‌اند Flutter Web (پورت 8080)
├── build_web.sh              # بیلد نسخه وب Flutter
├── deploy.sh                 # نصب و استقرار خودکار روی سرور
└── update.sh                 # به‌روزرسانی خودکار سرور
```

---

## پیش‌نیازهای سیستم

- **سیستم‌عامل:** Ubuntu 22.04 LTS یا بالاتر (پیشنهادی: **Ubuntu 24.04 LTS**) / Debian 12+
- **سخت‌افزار:** حداقل 2 هسته CPU، 8 GB رم و 10 GB فضای دیسک (پیشنهادی: 4 هسته CPU، 12 GB رم و 20 GB دیسک)
- **نرم‌افزارها:**
  - Git
  - Python 3.11+ و `venv`
  - PostgreSQL 16
  - **Node.js 20+ / Bun** (برای اجرای فرانت‌اند Next.js)
  - **Flutter SDK** (برای اجرای و بیلد فرانت‌اند Flutter)
  - Nginx و Certbot (برای محیط عملیاتی)

---

## راه‌اندازی و توسعه محلی

### ۱. دریافت سورس پروژه

```bash
git clone https://github.com/rezchez/aban.git
cd aban
```

### ۲. راه‌اندازی بک‌اند (مشترک برای هر دو فرانت‌اند)

برای راه‌اندازی بومی روی اوبونتو (بدون داکر):

```bash
sudo bash setup_native.sh
```

سپس اجرای بک‌اند روی پورت `8000`:

```bash
bash start_backend.sh
```

یا استفاده از اسکریپت کمکی `run_local.sh`:

```bash
bash run_local.sh migrate        # اعمال migrationهای دیتابیس
bash run_local.sh serve          # اجرای سرور توسعه با reload
bash run_local.sh serve-workers  # اجرای چند worker
bash run_local.sh test           # اجرای تست‌ها
```

### ۳. اجرای فرانت‌اند — انتخاب حالت دلخواه

#### حالت الف: نسخه جدید وب (Next.js 16 — پورت `3005`)

```bash
cd frontend
cp .env.local.example .env.local   # در صورت نیاز آدرس API را تنظیم کنید

# با Bun (پیشنهادی)
bun install
bun run dev

# یا با npm
npm install
npm run dev
```

سپس به آدرس `http://localhost:3005` مراجعه کنید.

> برای اجرای هم‌زمان PostgreSQL، بک‌اند و Next.js در یک دستور می‌توانید از `run_aban_local.sh` استفاده کنید (مسیرهای محیطی فایل را متناسب با سیستم خود تنظیم کنید):
> ```bash
> bash run_aban_local.sh          # شروع سرویس‌ها
> bash run_aban_local.sh --stop   # توقف کامل سرویس‌ها
> ```

#### حالت ب: نسخه چندپلتفرمی (Flutter / Dart — پورت `8080`)

```bash
# اجرای Flutter Web روی پورت 8080
bash start_frontend.sh
```

سپس به آدرس `http://localhost:8080` مراجعه کنید.

### ۴. اجرا با Docker Compose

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

### ساخت خروجی نسخه وب

- **Flutter Web:**
  ```bash
  bash build_web.sh
  ```
- **Next.js:**
  ```bash
  cd frontend && bun run build && bun run start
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

---

## نکات امنیتی

- **SSL/TLS:** در محیط عملیاتی (`aban.zarfolio.ir`) همیشه از HTTPS استفاده کنید.
- **مدیریت فایل‌های محیطی (`.env` / `.env.local`):** تنظیمات و کلیدهای حساس را فقط خارج از Git و با مجوز `600` نگهداری کنید و هیچ‌گاه کلیدهای API را داخل کد منبع قرار ندهید.
- **بکاپ‌گیری منظم:** برای پایگاه‌داده PostgreSQL زمان‌بندی پشتیبان‌گیری منظم تنظیم کنید.

---

## مجوز (License)

این پروژه تحت مجوز **GNU General Public License v3.0 (GPL-3.0)** منتشر شده است.

---

<div align="center">

**Aban (آبان)** — سامانه جامع حسابداری و مدیریت مالی ابری · [aban.zarfolio.ir](https://aban.zarfolio.ir)

</div>
