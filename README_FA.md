# راهنمای اجرای IdeaMarket — نسخه Stabilization v2

> **وضعیت انتشار:** این نسخه هنوز Production-ready نیست. تا زمانی که وابستگی‌ها نصب، Build و MySQL و تست‌های End-to-End اجرا نشوند، از آن برای کاربران واقعی استفاده نکنید.

## فناوری‌ها و پیش‌نیازها

- Windows PowerShell، **Node.js 24.12.0** (محیط هدف کاربر) و **Bun 1.4.4**.
- MySQL 8 یا نسخه سازگار با آن و دسترسی به ساخت Database و اجرای Migration.
- اینترنت برای اولین نصب. در محیط تولید این بسته، DNS مخزن npm در دسترس نبود؛ **`bun.lock` جدید هنوز تولید نشده است**.
- بک‌اند مستقل در TanStack Start/Nitro روی Node.js اجرا می‌شود، بدون Express/NestJS/Yii2/Supabase.

## ۱. استخراج و نصب

ZIP را استخراج و در PowerShell به پوشه `ideamarket` بروید. از مسیر همان پوشه اجرا کنید:

```powershell
node --version
bun --version
bun install
```

`bun install` باید پس از اتصال اینترنت فایل `bun.lock` را ایجاد کند. **Lockfile تولیدشده را در Git ثبت کنید و سپس** نصب پاک با `bun install --frozen-lockfile` را آزمایش کنید. فعلاً در این ZIP فایل Lockfile معتبر جدید وجود ندارد؛ موفقیت نصب تکرارپذیر هنوز تأیید نشده است.

## ۲. آماده‌سازی MySQL

ترجیحاً در محیط توسعه از MySQL Workbench یا یک ترمینال دارای دسترسی مدیر برای ایجاد دیتابیس استفاده کنید. نمونه SQL صرفاً برای توسعه محلی است؛ به‌جای `CHANGE_ME_STRONG_PASSWORD` رمز امن منحصربه‌فرد بگذارید و آن را در Git یا چت منتشر نکنید.

```sql
CREATE DATABASE ideamarket CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE ideamarket_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'ideamarket'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON ideamarket.* TO 'ideamarket'@'127.0.0.1';
GRANT ALL PRIVILEGES ON ideamarket_test.* TO 'ideamarket'@'127.0.0.1';
```

دسترسی‌ها و رمز بالا نمونه **محیط توسعه** هستند؛ تنظیمات Production باید محدودتر و به‌صورت اختصاصی مدیریت شوند.

## ۳. متغیرهای محیطی

```powershell
Copy-Item .env.example .env
notepad .env
```

در `.env` مقادیر `DB_HOST`، `DB_PORT`، `DB_USER`، `DB_PASSWORD`، `DB_NAME` و `DB_CONNECTION_LIMIT` را تنظیم کنید. فایل `.env` واقعی در ZIP نیست و نباید Commit شود. متغیرهای دیتابیس را با `VITE_` در مرورگر منتشر نکنید.

## ۴. اول صحت MySQL را در دیتابیس **آزمایشی** بررسی کنید

ابتدا در `.env` مقدار `DB_NAME=ideamarket_test` را وارد کنید. سپس:

```powershell
bun run db:migrate
bun run db:migrate
bun run db:verify-test
bun run test:core
```

اجرای دوم Migration باید بدون ایجاد جدول تکراری از روی Hash فایل‌ها عبور کند. ابزار `db:verify-test` تنها اگر نام دیتابیس با `_test` تمام شود یا با `test_` شروع شود، اقدام به نوشتن داده آزمایشی می‌کند. تست، User و Profile و Session موقت می‌سازد، آن را می‌خواند، نشست را باطل می‌کند و با `ROLLBACK` حذف می‌کند؛ سپس نبود رکورد را کنترل می‌کند. این تست را با دیتابیس واقعی اجرا نکنید.

Migration پایه ۱۸ جدول دارد؛ فایل `002_auth_rate_limits.sql` یک جدول امنیتی اضافه می‌کند و ابزار مهاجرت جدول ثبت نسخه‌های `schema_migrations` را نیز می‌سازد. در پایان **۲۰ جدول** مورد انتظار است.

## ۵. محیط توسعه و حساب مدیر

برای دیتابیس اصلی، `DB_NAME=ideamarket` را در `.env` بگذارید و سپس:

```powershell
bun run db:migrate
bun run db:provision-admin
bun run dev
```

ساخت مدیر با سؤال درباره ایمیل و رمز پنهان در ترمینال تعاملی انجام می‌شود. رمز باید حداقل ۱۲ کاراکتر باشد. ثبت‌نام عمومی اجازه ایجاد نقش Admin ندارد. پنل `/admin` به نشست معتبر Admin نیاز دارد، اما عملیات داخل پنل هنوز عمدتاً نمایشی هستند.

## ۶. Build و اجرای Production محلی

```powershell
bun run typecheck
bun run test
bun run build
bun run start
```

دستور آخر از طریق `scripts/start.mjs` خروجی `.output/server/index.mjs` را با Node.js اجرا و **صرف‌نظر از مقدار `NODE_ENV` در فایل توسعه، حالت Production را فعال می‌کند**. نشانی معمول محلی با `PORT=3000` برابر `http://localhost:3000` است، مگر آنکه پیکربندی آن را تغییر داده باشید. تست کنید: `/`، `/login`، `/register`، و نقش‌های مجاز در مسیرهای محافظت‌شده.

> برای آزمایش کوکی `Secure` و ورود در حالت Production روی مرورگر، بهتر است HTTPS محلی یا دامنه آزمایشی HTTPS داشته باشید. در محیط HTTP ممکن است مرورگر کوکی امن را نپذیرد؛ نباید به‌خاطر تست، امنیت Cookie را در Production خاموش کرد.

## ۷. نگهداری محدودسازی تلاش‌های Authentication

برای Login حداکثر ۱۰ و برای Register حداکثر ۴ تلاش به‌ازای ایمیل و بازه ۱۵ دقیقه‌ای اعمال شده است. شمارنده در MySQL ذخیره می‌شود، نه حافظه یک پردازه. برای پاک‌کردن رکوردهای منقضی‌شده می‌توانید به‌صورت دوره‌ای اجرا کنید:

```powershell
bun run db:prune-auth-limits
```

محدودسازی فعلی صرفاً «به‌ازای ایمیل» است. این نسخه محدودسازی مستقل بر اساس IP، مقابله با تلاش انبوه روی ایمیل‌های متعدد یا حفاظت سمت لبه ندارد؛ چنین حفاظت‌هایی باید پیش از انتشار عمومی بازبینی شوند. تأیید واقعی عملکرد آن به اجرای MySQL نیاز دارد.

## ۸. قابلیت‌های هنوز ناقص

- Password Recovery نیازمند سرویس ایمیل واقعی است؛ هیچ ایمیلی فرستاده نمی‌شود.
- صفحه‌های Idea / Explore / Dashboard / Admin هنوز داده‌های نمایشی دارند.
- پرداخت و اشتراک واقعی و عملیات Marketplace خارج از محدوده این مرحله‌اند.
- نصب Frozen، TypeScript، Build، Runtime، Migration و Authentication End-to-End هنوز در این محیط **تأیید نشده‌اند**.

گزارش کامل و جدول پذیرش: `IDEAMARKET_STABILIZATION_REPORT_FA.md`.
