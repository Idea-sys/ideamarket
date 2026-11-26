import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@/components/im/Layout";
import { getCurrentUserFn } from "@/server/auth.functions";
import {
  getSubscriptionPlansFn,
  getMySubscriptionFn,
  requestPaidSubscriptionFn,
  startBusinessTrialFn,
} from "@/server/subscriptions.functions";
import { formatPlanMoney, PLAN_FEATURES } from "@/lib/subscription-policy";

export const Route = createFileRoute("/checkout")({
  validateSearch: (s: Record<string, unknown>) => ({
    plan: typeof s["plan"] === "string" ? s["plan"] : "pro",
  }),
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "business") throw redirect({ to: "/login" });
  },
  loader: async () => {
    const [plans, subscription] = await Promise.all([
      getSubscriptionPlansFn(),
      getMySubscriptionFn(),
    ]);
    return { plans, subscription };
  },
  head: () => ({
    meta: [
      { title: "ثبت درخواست اشتراک | ایده‌مارکت" },
      { name: "description", content: "ثبت درخواست اشتراک بدون دریافت وجه." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { plan: code } = Route.useSearch();
  const initial = Route.useLoaderData();
  const client = useQueryClient();
  const subscription = useQuery({
    queryKey: ["business-subscription"],
    queryFn: getMySubscriptionFn,
    initialData: initial.subscription,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const plan = initial.plans.find((item) => item.code === code);
  const isTrial = code === "trial-pro";
  const canSubmit =
    plan?.enabled &&
    (isTrial
      ? subscription.data?.canStartTrial
      : code !== "free" && !subscription.data?.pending && !subscription.data?.active);

  async function apply() {
    if (!plan || !canSubmit || busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const updated = isTrial
        ? await startBusinessTrialFn()
        : code === "pro" || code === "enterprise"
          ? await requestPaidSubscriptionFn({ data: { code } })
          : null;
      if (!updated) throw new Error("طرح نامعتبر است.");
      client.setQueryData(["business-subscription"], updated);
      setSuccess(
        isTrial
          ? "دوره آزمایشی رایگان فعال شد."
          : "درخواست ثبت شد؛ هنوز پرداخت یا فعال‌سازی اشتراک پولی انجام نشده است.",
      );
      await Promise.allSettled([
        client.invalidateQueries({ queryKey: ["business-subscription"] }),
        client.invalidateQueries({ queryKey: ["business-insights"] }),
      ]);
    } catch {
      setError("ثبت درخواست انجام نشد. وضعیت طرح و درخواست‌های قبلی را در داشبورد بررسی کنید.");
      await subscription.refetch();
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container" style={{ maxWidth: 680 }}>
          <h1 className="im-section-title">
            {isTrial ? "شروع دوره آزمایشی" : "درخواست اشتراک کسب‌وکار"}
          </h1>
          {!plan ? (
            <div className="im-card" role="alert">
              طرح انتخاب‌شده وجود ندارد. <Link to="/pricing">بازگشت به فهرست طرح‌ها</Link>
            </div>
          ) : (
            <>
              <div className="im-card" style={{ marginTop: "1rem" }}>
                <h2 className="im-card-title">{plan.title}</h2>
                <p className="im-plan-price">{formatPlanMoney(plan.amount, plan.currency)}</p>
                <p className="im-muted">
                  مدت: {plan.durationDays ? `${plan.durationDays} روز` : "نامحدود"}
                </p>
                <ul>
                  {PLAN_FEATURES[plan.code].map((feature) => (
                    <li key={feature}>✓ {feature}</li>
                  ))}
                </ul>
              </div>
              <div className="im-alert im-alert-warning" role="note" style={{ marginTop: "1rem" }}>
                {isTrial
                  ? "این دوره رایگان است و پرداختی ایجاد نمی‌کند؛ با پایان مهلت، دسترسی حرفه‌ای خودکار قطع می‌شود."
                  : "درگاه پرداخت فعال نیست. این فرم فقط درخواست اشتراک را در MySQL با وضعیت «در انتظار پرداخت» ثبت می‌کند؛ هیچ مبلغی دریافت و هیچ اشتراک پولی فعال نمی‌شود."}
              </div>
              {subscription.data?.pending && (
                <p className="im-muted">
                  یک درخواست در انتظار پرداخت داری: {subscription.data.pending.title}. ابتدا آن را
                  از داشبورد لغو کن.
                </p>
              )}
              {subscription.data?.active && (
                <p className="im-muted">
                  اشتراک فعلی: {subscription.data.active.title}. تا پایان دوره نمی‌توانی اشتراک
                  دیگری ثبت کنی.
                </p>
              )}
              {isTrial && subscription.data?.usedTrial && (
                <p className="im-muted">این حساب قبلاً دوره آزمایشی را استفاده کرده است.</p>
              )}
              {!plan.enabled && (
                <p role="note" className="im-muted">
                  انتخاب این طرح در حال حاضر غیرفعال است.
                </p>
              )}
              {error && (
                <p role="alert" className="im-error">
                  {error}
                </p>
              )}
              {success && (
                <p role="status" className="im-alert">
                  {success}
                </p>
              )}
              <div
                style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginTop: "1.5rem" }}
              >
                {code !== "free" && (
                  <button
                    type="button"
                    className="im-btn im-btn-primary"
                    disabled={!canSubmit || busy}
                    onClick={() => void apply()}
                  >
                    {busy
                      ? "در حال ثبت..."
                      : isTrial
                        ? "فعال‌کردن دوره رایگان"
                        : "ثبت درخواست بدون پرداخت"}
                  </button>
                )}
                <Link to="/business" className="im-btn im-btn-outline">
                  داشبورد کسب‌وکار
                </Link>
                <Link to="/pricing" className="im-btn im-btn-ghost">
                  بازگشت به طرح‌ها
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </PageShell>
  );
}
