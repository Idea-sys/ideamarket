import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/im/Layout";
import { getSubscriptionPlansFn } from "@/server/subscriptions.functions";
import { formatPlanMoney, PLAN_FEATURES } from "@/lib/subscription-policy";

export const Route = createFileRoute("/pricing")({
  loader: () => getSubscriptionPlansFn(),
  head: () => ({
    meta: [
      { title: "طرح‌های کسب‌وکار | ایده‌مارکت" },
      {
        name: "description",
        content: "طرح‌های واقعی ثبت‌شده در دیتابیس و وضعیت راه‌اندازی پرداخت.",
      },
    ],
  }),
  component: Pricing,
});

function Pricing() {
  const plans = Route.useLoaderData();
  const mainPlans = plans.filter((p) => p.code !== "trial-pro");
  const trial = plans.find((p) => p.code === "trial-pro" && p.enabled);
  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title" style={{ textAlign: "center" }}>
            اشتراک کسب‌وکارها
          </h1>
          <p className="im-section-sub" style={{ textAlign: "center" }}>
            پلن‌ها مستقیماً از MySQL خوانده می‌شوند. دسترسی رایگان برای همه کسب‌وکارهای فعال برقرار
            است.
          </p>
          <div className="im-alert im-alert-warning" role="note" style={{ marginBottom: "1.5rem" }}>
            قیمت‌های پولی فعلاً پیشنهادی و آزمایشی هستند. درگاه پرداخت متصل نشده و ثبت درخواست،
            پرداخت یا فعال‌شدن اشتراک پولی محسوب نمی‌شود.
          </div>
          {!mainPlans.length && (
            <div className="im-card" role="alert">
              هنوز هیچ طرحی در دیتابیس تعریف نشده است. Migration شماره ۰۰۴ را روی دیتابیس آزمایشی
              اجرا کنید.
            </div>
          )}
          <div className="im-grid im-grid-3">
            {mainPlans.map((plan) => (
              <article
                className={`im-card im-plan${plan.code === "pro" ? " featured" : ""}`}
                key={plan.id}
              >
                <h2 className="im-card-title">{plan.title}</h2>
                <p>
                  <strong className="im-plan-price">
                    {formatPlanMoney(plan.amount, plan.currency)}
                  </strong>
                  <span className="im-small im-muted">
                    {" "}
                    {plan.durationDays
                      ? `/ ${plan.durationDays.toLocaleString("fa-IR")} روز`
                      : "/ بدون انقضا"}
                  </span>
                </p>
                <ul>
                  {PLAN_FEATURES[plan.code].map((feature) => (
                    <li key={feature}>✓ {feature}</li>
                  ))}
                </ul>
                {plan.code === "free" ? (
                  <Link
                    to="/business"
                    className="im-btn im-btn-outline im-btn-block"
                    style={{ marginTop: "auto" }}
                  >
                    ورود به داشبورد کسب‌وکار
                  </Link>
                ) : plan.enabled ? (
                  <Link
                    to="/checkout"
                    search={{ plan: plan.code }}
                    className="im-btn im-btn-primary im-btn-block"
                    style={{ marginTop: "auto" }}
                  >
                    ثبت درخواست بدون پرداخت
                  </Link>
                ) : (
                  <p className="im-small im-muted" role="note">
                    این طرح فعلاً قابل سفارش نیست.
                  </p>
                )}
              </article>
            ))}
          </div>
          {trial && (
            <div className="im-card" style={{ marginTop: "1.5rem" }}>
              <h2 className="im-card-title">🎁 دوره آزمایشی حرفه‌ای</h2>
              <p className="im-muted">
                {trial.durationDays} روز استفاده رایگان از آمار حرفه‌ای و ظرفیت ۱۰۰ ایده ذخیره‌شده؛
                فقط یک بار برای هر حساب کسب‌وکار.
              </p>
              <Link to="/checkout" search={{ plan: "trial-pro" }} className="im-btn im-btn-outline">
                بررسی شرایط دوره آزمایشی
              </Link>
            </div>
          )}
          <p className="im-small im-muted" style={{ marginTop: "1.5rem" }}>
            ارتباط مستقیم با ایده‌پرداز، خروجی Excel، تیم‌های چندنفره و درگاه پرداخت در این مرحله
            فعال نیستند و به‌عنوان امکانات موجود فروخته نمی‌شوند.
          </p>
        </div>
      </section>
    </PageShell>
  );
}
