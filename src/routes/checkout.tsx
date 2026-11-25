import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/im/Layout";
import { plans } from "@/data/sample";

export const Route = createFileRoute("/checkout")({
  validateSearch: (s: Record<string, unknown>) => ({
    plan: typeof s["plan"] === "string" ? (s["plan"] as string) : "pro",
  }),
  head: () => ({
    meta: [
      { title: "تکمیل اشتراک | ایده‌مارکت" },
      { name: "description", content: "بررسی طرح انتخاب‌شده پیش از پرداخت." },
      { property: "og:title", content: "تکمیل اشتراک | ایده‌مارکت" },
      { property: "og:description", content: "صفحه تکمیل اشتراک." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { plan: key } = Route.useSearch();
  const plan = plans.find((p) => p.key === key) ?? plans[1]!;
  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container" style={{ maxWidth: 640 }}>
          <h1 className="im-section-title">تکمیل اشتراک</h1>
          <div className="im-card" style={{ marginTop: "1rem" }}>
            <div className="im-toolbar" style={{ margin: 0 }}>
              <div>
                <p className="im-muted im-small">طرح انتخاب‌شده</p>
                <strong>{plan.name}</strong>
              </div>
              <div>
                <span className="im-plan-price" style={{ fontSize: "1.4rem" }}>
                  {plan.price}
                </span>{" "}
                <span className="im-small im-muted">{plan.period}</span>
              </div>
            </div>
          </div>
          <div className="im-alert im-alert-warning" role="note" style={{ marginTop: "1rem" }}>
            درگاه پرداخت هنوز متصل نشده است. بعد از انتخاب ارائه‌دهنده پرداخت، درخواست اشتراک در
            سرور ثبت و برای پرداخت معتبر به درگاه ارسال خواهد شد. فعال شدن اشتراک فقط پس از تأیید
            پرداخت در سمت سرور انجام می‌شود.
          </div>
          <div style={{ display: "flex", gap: ".5rem", marginTop: "1rem" }}>
            <button
              className="im-btn im-btn-primary"
              disabled
              aria-disabled="true"
              style={{ opacity: 0.6, cursor: "not-allowed" }}
            >
              ادامه به درگاه پرداخت
            </button>
            <Link to="/pricing" className="im-btn im-btn-outline">
              بازگشت
            </Link>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
