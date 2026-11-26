# IdeaMarket — راهنمای نسخه دانشگاهی / Release Candidate

> آخرین بازنگری: ۲۶ نوامبر ۲۰۲۶. این مخزن یک پلتفرم آزمایشی دانشگاهی است، نه سرویس تجاری آماده دریافت پول. برای انتشار عمومی به بازبینی امنیت، حریم خصوصی، زیرساخت، پشتیبان‌گیری و درگاه پرداخت معتبر نیاز است.

## فناوری و معماری

- React + TypeScript + TanStack Start + Nitro روی Node.js، دیتابیس MySQL 8+.
- رابط فارسی راست‌به‌چپ با طراحی موجود Lovable؛ داده‌های عملیاتی مهم در MySQL هستند.
- محیط آزمایش Windows: Bun 1.4.4، Node.js 24.x، WampServer/MySQL؛ برای توسعه به `bun run dev` نیاز است.
- برنامه و دیتابیس باید از یک پوشه پروژه اجرا شوند. فایل `.env`، تصاویر خصوصی و رمزها را در Git یا فایل‌های تحویلی منتشر نکنید.

## قابلیت‌های قابل ارائه

| حوزه | رفتار فعلی |
|---|---|
| حساب‌ها | ثبت‌نام Individual / Business، ورود و خروج، پروفایل‌های متناسب با نقش و Session واقعی |
| ایده‌ها | ارسال توسط Individual، ذخیره تصویر خصوصی، تأیید یا رد توسط Admin، نمایش فقط ایده‌های عمومی |
| تعاملات | لایک، نظر، ذخیره ایده و علاقه به خرید با کنترل نقش؛ **علاقه به خرید قرارداد یا سفارش نیست** |
| گزارش تخلف | گزارش ایده/نظر، تصمیم و بازیابی توسط Admin، ثبت Audit Log |
| اشتراک Business | پلن‌های MySQL، Trial یک‌باره و زمان‌دار، درخواست اشتراک پولی، گزارش تحلیلی مجاز و سقف ذخیره |
| پرداخت | فقط ثبت **درخواست در انتظار پرداخت**؛ هیچ پرداخت واقعی انجام یا تأیید نمی‌شود |

## نصب و اجرای محیط آزمایشی

ابتدا MySQL را روشن کنید و `.env` محلی را با مقادیر اختصاصی تنظیم کنید. از `.env.example` الگو بگیرید. رمزها را داخل دستورهای چت کپی نکنید.

```powershell
cd "C:\Users\acer\Desktop\ideamarket"
bun install --frozen-lockfile
$env:DB_NAME = "ideamarket_test"
bun run db:migrate
bun run dev
```

`db:migrate` فقط بر روی دیتابیس موردنظر اجرا شود؛ اجرای Migration روی دیتابیس واقعی نیازمند Backup و برنامه بازگشت است. از اجرای کورکورانه Migration شکست‌خورده خودداری کنید.

## بررسی خودکار پیش از تحویل

```powershell
cd "C:\Users\acer\Desktop\ideamarket"
$env:DB_NAME = "ideamarket_test"
bun run build
bun run typecheck
bun run test:core
bun run test
bun run lint
node --env-file-if-exists=.env scripts/release-preflight.mjs test
node --env-file-if-exists=.env scripts/audit-readonly.mjs
```

در PowerShell دوم و با **سرور روشن روی دیتابیس تست**:

```powershell
node scripts/release-smoke.mjs http://localhost:3000/
```

`release-preflight` فقط تنظیمات و وجود خروجی Build را می‌سنجد؛ `release-smoke` فقط درخواست‌های GET بدون کوکی به سرور محلی می‌فرستد؛ `audit-readonly` فقط روی دیتابیس نام‌گذاری‌شده تست و داخل تراکنش خواندنی کار می‌کند. هیچ‌یک جایگزین تست ورود نقش‌ها، تست هم‌زمانی واقعی، ممیزی امنیت یا Backup/Restore عملی نیستند.

## اجرای آزمایشی نسخه Build

`bun run start` از خروجی `.output` استفاده می‌کند و `NODE_ENV=production` را فعال می‌کند. کوکی‌های امن در HTTP محلی ممکن است رفتار متفاوتی داشته باشند؛ آزمون واقعی Session در محیط HTTPS انجام شود. دستور `release-preflight` تضمین نمی‌کند نسخه Production روی اینترنت ایمن است.

## راه‌های دسترسی و سطح مجوز

- `/`: صفحه اصلی؛ `/ideas`: فهرست ایده‌های تأییدشده؛ `/ideas/:id`: جزئیات مجاز.
- `/login`, `/register`, `/pricing`: صفحه‌های عمومی.
- `/dashboard`: حساب Individual، `/business`: Business و `/admin`: Admin.
- `/checkout`: درخواست پلن برای Business؛ بدون تراکنش بانکی.
- `GET /api/idea-image/:id`: تصویر بر اساس وضعیت ایده و مجوز نشست؛ تصویر خصوصی در مسیر عمومی فایل ذخیره نمی‌شود.

## محدودیت‌های صریح

1. درگاه پرداخت، تأیید Callback و Reconciliation واقعی هنوز پیاده‌سازی نشده؛ پذیرش پول ممنوع است.
2. بازیابی رمز با ارسال ایمیل واقعی فعال نیست.
3. ارتباط مستقیم قراردادی/پیام‌رسانی میان کسب‌وکار و ایده‌پرداز هنوز فعال نیست.
4. فرایند GDPR/حریم خصوصی، نگهداری قانونی داده‌ها و بررسی OWASP مستقل هنوز تکمیل نشده است.
5. انتشار عمومی به HTTPS معتبر، مدیریت رمزها، تنظیم Proxy، مانیتورینگ، مدیریت Backup و آزمون بازیابی نیاز دارد.

گزارش مسیر توسعه در `roadmap.md` و چک‌لیست نسخه نهایی در `IDEAMARKET_PHASE7C_RELEASE_CHECKLIST_FA.md` (در بسته مستندات جداگانه) آمده است.
