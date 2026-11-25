# گزارش تثبیت فنی IdeaMarket — نسخه v2

**تاریخ:** ۲۵ نوامبر ۲۰۲۶  |  **دامنه کار:** Dependency/Runtime/MySQL/Authentication Stabilization

## ۱. خلاصه تصمیم و نتیجه

این نسخه روی کد **`ideamarket-development-v1.zip`** ساخته شده است، نه نسخه اولیه Lovable. نسخه اصلی و ZIP v1 دست‌نخورده مانده‌اند. هدف حفظ UI و اصلاح نقاط قابل بررسیِ زیرساخت بوده است؛ **توسعه قابلیت‌های تجاری، Marketplace یا Payment انجام نشده است.**

**وضعیت کلی: تکمیل بخشی از اصلاحات کد؛ اعتبارسنجی یکپارچه ناتمام. پروژه هنوز آماده فاز بعدی یا استقرار عمومی نیست.** در محیط اجرا دسترسی DNS به Registry بسته‌ها (`EAI_AGAIN`) ناموفق و Bun، MySQL و Docker نصب نبودند. هیچ نتیجه‌ای برای نصب، Build، Runtime، دیتابیس و احراز هویت End-to-End به‌عنوان PASS ثبت نشده است.

## ۲. محیط و نسخه‌ها

| مورد | هدف / مقدار | وضعیت واقعی آزمون |
|---|---|---|
| سیستم کاربر | Windows | تست روی Linux ایزوله انجام شد |
| Node.js کاربر | 24.12.0 | فقط Node.js **22.16.0** در دسترس بود |
| Package Manager هدف | Bun **1.4.4** | Bun در محیط اجرا وجود نداشت |
| npm ابزار جایگزین | 10.9.2 | موجود، ولی Registry در دسترس نبود |
| MySQL | MySQL 8+ | سرویس و کلاینت در دسترس نبود |
| React / DOM | 19.2.8 | نسخه تنظیم‌شده، نصب و تست‌نشده |
| TanStack Start | 1.168.60 | نسخه تنظیم‌شده، نصب و تست‌نشده |
| TanStack Router / Plugin | 1.170.41 / 1.168.42 | نسخه‌های تنظیم‌شده |
| Vite / Nitro | 8.1.5 / 3.0.260603-beta | نسخه‌های تنظیم‌شده |
| TypeScript | 5.9.3 | نسخه از Bun lock اولیه، در این پروژه نصب نشد |
| mysql2 | 3.24.6 | نسخه موجود در NPM، اما نصب نشد |

نسخه‌های مستقیم ۷۳ بسته در `package.json` به نسخه‌های **حل‌شده در Bun lock اصلی** پین شدند و برای `mysql2` مقدار `3.24.6` قرار گرفت. این کار تنها drift نسخه‌های *مستقیم* را کاهش می‌دهد و **جای Lockfile کامل و نصب Frozen را نمی‌گیرد**.

**Lockfile:** فایل `bun.lock` قدیمی مربوط به وابستگی‌های پیش از حذف Lovable/Supabase است و با نسخه فعلی سازگار نیست؛ آن را به‌دروغ به‌عنوان Lockfile جدید ارائه نکردیم. ساخت `bun.lock` جدید نیازمند اجرای `bun install` با دسترسی به Registry و سپس `bun install --frozen-lockfile` است. وضعیت فعلی: **NOT IMPLEMENTED / NOT VERIFIED**.

## ۳. مشکلات واقعی شناسایی‌شده

1. **وابستگی‌های نصب‌شده وجود نداشتند**؛ `vite build` و `tsc` از نبود ماژول‌ها متوقف شدند. با خطای `EAI_AGAIN` امکان نصب مجدد و تثبیت Lockfile وجود نداشت.
2. **اسکریپت Production از `.env` توسعه استفاده می‌کرد**؛ اگر `NODE_ENV=development` باقی می‌ماند، Cookie نشست در Production می‌توانست بدون `Secure` ساخته شود.
3. **گزینه Remember Me در فرم صرفاً ظاهری بود**؛ انتخاب آن به Backend ارسال نمی‌شد و تفاوتی در طول عمر Session ایجاد نمی‌کرد.
4. **برای Login/Register هیچ Rate Limit عملی در کد v1 وجود نداشت.**
5. **Migration اولیه فقط ۱۸ جدول داشت؛** داده‌ای برای محدودسازی تلاش‌ها نگهداری نمی‌شد. اجرای ناتمام DDL در MySQL می‌توانست جدول‌های بدون رکورد نسخه Migration بر جای بگذارد و اجرای مجدد را پیچیده کند.
6. **مدیر اولیه** از قبل اسکریپت تعاملی داشت، اما وجود ایمیل تکراری پیش از INSERT به‌صورت روشن بررسی نمی‌شد.
7. **تست عملی دیتابیس** و ابزار آزمایش امن اتصال، خواندن/نوشتن و Rollback وجود نداشت. همچنین تست v1 به‌اشتباه نبودن `.env` محلی را شرط موفقیت می‌گرفت، درحالی‌که اجرای MySQL به وجود همین فایل نیاز دارد.
8. **قابلیت‌های بازیابی رمز و Marketplace** خارج از دامنه این مرحله همچنان ناقص‌اند.

بررسی Importهای کد `src` نشان داد Package حذف‌شده‌ای که همچنان در کد اجرایی Import شود وجود ندارد. ارجاعات متنی به Yii2 در چند Comment قدیمی باقی مانده‌اند؛ این‌ها Import/Runtime نیستند و برای حفظ دامنه کار فعلاً اصلاح نشدند.

## ۴. تغییرات واقعی و علت آن‌ها

### فایل‌های تغییرکرده نسبت به ZIP v1

| فایل | تغییر | دلیل |
|---|---|---|
| `package.json` | قفل‌کردن نسخه‌های مستقیم، اعلام Bun هدف و بازه Node، اسکریپت‌های جدید | کاهش drift و فراهم‌کردن راه اجرای یکسان در Windows |
| `src/server/auth.functions.ts` | Rate Limit پیش از تأیید رمز، Session کوتاه/Remember Me، Cookie امن، حذف Cookie در `finally` خروج | کاهش ریسک تلاش پرتعداد و رفع ناسازگاری فرم و نشست |
| `src/server/db.server.ts` | `connectTimeout` برای Pool | جلوگیری از انتظار نامحدود برای اتصال |
| `src/routes/login.tsx` | ارسال واقعی مقدار Checkbox `rememberMe` | رفع گزینه نمایشی بدون تغییر طراحی |
| `scripts/migrate.mjs` | Timeout و تشخیص جدول‌های ثبت‌نشده/احتمال Migration نیمه‌کاره، بستن اتصال حتی هنگام خطای آزادسازی Lock | جلوگیری از اعمال خطرناک Migration روی Schema نامشخص |
| `scripts/provision-admin.mjs` | Timeout/UTC، بررسی ایمیل موجود پیش از INSERT | کاهش خطای ساخت ناخواسته Admin تکراری |
| `tests/core/migrations.test.ts` | آزمایش ساختار Migration دوم | افزایش پوشش ساختاری |
| `tests/core/runtime.test.ts` | سازگار با Production Launcher جدید؛ اجازه وجود `.env` محلی با حفظ `.gitignore` | رفع شکست تست‌ها بعد از راه‌اندازی MySQL |
| `.env.example` | حذف `NODE_ENV=development` از نمونه و توضیح رفتار حالت اجرا | جلوگیری از اثر احتمالی متغیر توسعه بر Build و Session |
| `README.md` | راهنمای کوتاه با پیوند به مستندات جدید | رفع دستورالعمل‌های قدیمی |

### فایل‌های جدید

| فایل | کاربرد |
|---|---|
| `scripts/start.mjs` | اجرای Production مستقل با `NODE_ENV=production` و بررسی خروجی Build |
| `src/server/rate-limit-key.ts` | محاسبه کلید هش‌شده ۱۵ دقیقه‌ای برای تلاش‌های ورود/ثبت‌نام |
| `src/server/rate-limit.server.ts` | شمارنده MySQL با `INSERT ... ON DUPLICATE KEY UPDATE` و حد تلاش |
| `db/migrations/002_auth_rate_limits.sql` | جدول ۱۹ام اصلی برای Rate Limit، جدا از Migration پایه |
| `scripts/prune-auth-rate-limits.mjs` | پاکسازی فقط رکوردهای منقضی‌شده |
| `scripts/verify-mysql.mjs` | بررسی واقعی Pool، جدول‌ها، کاربر، Profile، Session، Revocation و Rollback روی دیتابیس آزمایشی |
| `tests/core/auth-stabilization.test.ts` | شش آزمایش مستقل و ساختاری برای ایمنی تغییرات احراز هویت |
| `README_FA.md` | راهنمای اجرای Windows/PowerShell/MySQL/Admin/Production |
| `TEST_EXECUTION_LOG_FA.md` | ثبت فرامین و خروجی واقعی |
| `IDEAMARKET_STABILIZATION_REPORT_FA.md` | همین گزارش و جدول پذیرش |

**فایل حذف‌شده در v2:** هیچ فایل کاری ضروری حذف نشد. `.env` واقعی، `node_modules` و Lockfile نامعتبر در ورودی v1 هم حضور نداشتند.

### ملاحظات امنیتی

- Session Token به شکل تصادفی ۳۲ بایتی ایجاد و تنها SHA-256 آن در جدول `sessions` نگهداری می‌شود؛ `HttpOnly`, `SameSite=lax` و `Secure` در Production تنظیم شده‌اند.
- بدون Remember Me طول عمر Session در DB حداکثر **۱۲ ساعت** و Cookie مرورگر از نوع Session است. با Remember Me عمر DB و Cookie **۳۰ روز** است. این رفتار در تست یکپارچه Browser/MySQL هنوز تأیید نشده است.
- در Logout، Session در DB باطل می‌شود؛ پاک‌کردن Cookie در بلاک `finally` انجام می‌شود. اگر MySQL قطع شود، ابطال سمت سرور نمی‌تواند تأیید شود و خطا به درخواست بازمی‌گردد.
- Rate Limit جدید در هر بازه ۱۵ دقیقه برای یک ایمیل: **۱۰ تلاش ورود و ۴ تلاش ثبت‌نام**. شمارنده مشترک در MySQL است. محدودسازی **صرفاً براساس ایمیل** است و ممکن است موجب قفل موقت هدفمند حساب یا فشار روی دیتابیس با ایمیل‌های متعدد شود؛ پیش از انتشار عمومی به بررسی IP/edge و پایش نیاز دارد.
- ثبت‌نام عمومی هنوز `admin` را نمی‌پذیرد. مسیرهای Admin/Dashboard/Business همچنان `beforeLoad` سمت سرور دارند؛ هیچ Endpoint مدیریتی جدیدی ایجاد نشده است.
- CSRF middleware موجود در `src/start.ts` حفظ شده است؛ این مرحله فقط حضور/سازگاری ساختاری آن را آزموده است، نه درخواست واقعی جعلی از مرورگر.
- بازیابی رمز عبور هنوز **NOT IMPLEMENTED** است و هیچ ایمیل جعلی ارسال نمی‌شود.

## ۵. نتایج تست واقعی

در این محیط:

```text
node: v22.16.0
npm: 10.9.2
Bun: unavailable
MySQL: unavailable
Docker: unavailable
npm registry: EAI_AGAIN
npm run test:core: 16 tests / 16 pass / 0 fail
npm run build: exit 127, vite not found
npm run typecheck: exit 2, missing vite/client and vitest/globals
npm run start: exit 1, production output missing
npm run db:verify-test: exit 1, mysql2 not installed
```

Syntax بررسی‌شده با Node برای اسکریپت‌های JS و چند فایل TypeScript انتخابی موفق بود؛ این آزمون **جای TypeScript Typecheck و Build را نمی‌گیرد**. گزارش فرمان‌ها و خطاها در `TEST_EXECUTION_LOG_FA.md` ثبت شده است.

### وضعیت معیارهای پذیرش

| معیار | وضعیت | مدرک / مانع |
|---|---|---|
| نصب وابستگی‌ها | **NOT VERIFIED** | NPM Registry دچار DNS error، Bun موجود نیست |
| Lockfile جدید و Frozen Install | **NOT IMPLEMENTED** | بدون دانلود و حل درخت کامل وابستگی‌ها معتبر نیست |
| TypeScript Typecheck | **FAIL** | فرمان اجرا شد ولی Typeهای Vite/Vitest نصب نبودند؛ خطای کد قابل تفکیک نیست |
| Production Build | **FAIL** | `vite: not found` |
| Node.js Runtime Production | **FAIL** | `.output` وجود ندارد |
| سرو صفحات اصلی از HTTP | **NOT VERIFIED** | Runtime وجود ندارد |
| اتصال MySQL و Pool | **NOT VERIFIED** | سرویس و درایور نصب نیست |
| Migration واقعی + اجرای تکراری | **NOT VERIFIED** | MySQL موجود نیست؛ تست ایستا موفق |
| Register Individual | **NOT VERIFIED** | نیازمند MySQL و Runtime |
| Register Business | **NOT VERIFIED** | نیازمند MySQL و Runtime |
| Login / Logout | **NOT VERIFIED** | نیازمند MySQL و Runtime |
| Session: ایجاد، انقضا، ابطال | **NOT VERIFIED** | فقط Primitiveها و قرارداد کد آزموده شده‌اند |
| Authorization واقعی | **NOT VERIFIED** | Guardها در کدند، درخواست نقش‌های واقعی تست نشده‌اند |
| Provision Admin واقعی | **NOT VERIFIED** | اجرای DB و ورودی تعاملی انجام نشده |
| CSRF در HTTP | **NOT VERIFIED** | middleware در کد حضور دارد، تست درخواستی انجام نشده |
| Rate Limiting واقعی | **NOT VERIFIED** | کد و Migration نوشته شد، DB لازم است |
| Secrets داخل ZIP | **PASS** | ZIP ساخته‌شده بدون `.env`، Private Key و Node modules |
| عدم بازطراحی UI | **PASS** | CSS، کامپوننت‌های اصلی، Home و Admin با v1 بایت‌به‌بایت یکسان‌اند؛ فقط Checkbox Login عملی شده است |
| تست‌های مستقل | **PASS** | ۱۶ موفق از ۱۶ اجراشده |

**ملاک PASS تنها اجرای واقعی همان بررسی است.** تست ایستای Schema یا وجود Guard، جایگزین موفقیت End-to-End نیست.

## ۶. کارهای باقی‌مانده و شرط ورود به مرحله بعد

1. روی Windows با Bun 1.4.4 و Node 24.12.0، `bun install` و سپس `bun install --frozen-lockfile` انجام شود و Lockfile جدید ثبت شود.
2. `bun run typecheck` و `bun run build` بدون خطا اجرا و مشکلات واقعی ناشی از وابستگی‌ها برطرف شوند.
3. خروجی Node.js اجرا و HTTP صفحه اصلی، Login و Register و فایل‌های Static آزمایش شوند.
4. MySQL 8 روی دیتابیس **آزمایشی** راه‌اندازی و Migrationهای 001 و 002 اجرا و دوباره اجرا شوند.
5. ورود/ثبت‌نام فرد و کسب‌وکار، Session، Logout، Remember Me، Admin Provisioning، CSRF و نقش‌ها با HTTP و MySQL واقعی بررسی شوند.
6. برای انتشار عمومی Rate Limit چندبعدی، محافظت از Secretها، HTTPS و Backup ارزیابی شوند.

**نتیجه:** کدنویسی بخشی از تثبیت انجام شده، اما به‌دلیل نبود Build/Database واقعی، هنوز برای شروع فاز اتصال قابلیت‌های تجاری توصیه نمی‌شود. اقدام بعدی پس از دسترسی به محیط Windows و اینترنت: **نصب قابل‌تکرار، Build و راه‌اندازی MySQL آزمایشی**.
