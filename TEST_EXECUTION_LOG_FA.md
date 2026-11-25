# گزارش اجرای فرمان‌های واقعی — IdeaMarket v2

تاریخ: ۲۰۲۶/۱۱/۲۵ (۴ آذر ۱۴۰۵) — محیط Linux ایزوله

| فرمان یا بررسی | نتیجه مشاهده‌شده | تفسیر |
|---|---|---|
| `node -v` | `v22.16.0` | **PASS**، اما نسخه هدف کاربر `v24.12.0` اینجا وجود نداشت |
| `npm -v` | `10.9.2` | ابزار موجود |
| `bun -v` | `command not found` | **NOT VERIFIED** برای Bun 1.4.4 |
| `docker --version` | `command not found` | امکان اجرای MySQL با Docker وجود ندارد |
| `mysql --version` | `command not found` | امکان آزمایش عملی دیتابیس نیست |
| `npm view @tanstack/react-start@1.168.60 version --fetch-retries=0` | `EAI_AGAIN` برای `registry.npmjs.org` | اتصال DNS مخزن npm ناموفق |
| `npm install --package-lock-only --offline` | `ENOTCACHED` | فایل کامل وابستگی‌ها در Cache موجود نیست؛ Lockfile تولید نشد |
| `npm run test:core` | **16 pass, 0 fail** | تست‌های مستقل/ساختاری موفق؛ بدون MySQL. با وجود `.env` محلی و بدون آن جداگانه آزمایش شد |
| `node --check scripts/*.mjs` (هر اسکریپت به‌صورت مجزا) | بدون خطای نحوی | **PASS** برای Syntax فایل‌های JS |
| `node --experimental-strip-types --check` روی سه فایل پایه TS | بدون خطای نحوی | **PASS** برای Syntax محدود، نه Typecheck کامل |
| `npm run build` | `sh: 1: vite: not found` (exit 127) | **FAIL**؛ نصب وابستگی‌ها ممکن نبود |
| `npm run typecheck` | `TS2688` برای `vite/client` و `vitest/globals` (exit 2) | **FAIL/blocked**؛ خطاهای واقعی TypeScript برنامه هنوز بررسی‌پذیر نیستند |
| `npm run start` | `Production output missing. Run the production build first.` (exit 1) | **FAIL/blocked**؛ بسته Production وجود ندارد |
| `npm run db:verify-test` | `ERR_MODULE_NOT_FOUND: mysql2` (exit 1) | **NOT VERIFIED**؛ نصب درایور و سرویس MySQL ممکن نبود |
| بررسی `src` برای Importهای خارجی | ۴۷ Package واردشده، همه در `package.json` اعلام شده‌اند | بررسی ایستا، نه تست سازگاری نسخه‌ها |
| تطبیق فایل‌های UI با ZIP v1 | `src/styles.css`، فایل‌های کامپوننت اصلی و مسیر Home یکسان هستند | **PASS** برای عدم تغییر کد UI (به‌جز اتصال گزینه Remember Me) |
| تست واقعی HTTP، Cookie، Login/Register، RBAC و CSRF | اجرا نشده | **NOT VERIFIED** |

**تعریف موفقیت تست‌های هسته:** ۱۶ تست واحد/ساختاری شامل رمزنگاری Scrypt، نقش عمومی، هش نشست، ساختار Migration، محدودسازی زمان‌دار، محتوای تنظیمات Runtime و CSRF. این تست‌ها Mock/Structural بوده و موفقیت Build یا اتصال MySQL را اثبات نمی‌کنند.

هیچ فایل `.env` واقعی یا Secret داخل آرشیو نسخه v2 قرار داده نشده است.
