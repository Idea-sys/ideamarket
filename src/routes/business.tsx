import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn, updateProfileNameFn, type SessionUser } from "@/server/auth.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CURRENT_USER_QUERY_KEY } from "@/hooks/use-current-user";
import { persianMembershipDate } from "@/lib/profile-format";
import { useState, type FormEvent } from "react";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import {
  CategoryFilter,
  EmptyState,
  ErrorState,
  FormField,
  IdeaCard,
  Pagination,
  SearchBar,
} from "@/components/im/ui";
import { getIdeaCategoriesFn, getPublicIdeasFn, getSavedIdeasFn } from "@/server/ideas.functions";
import {
  cancelMyPendingSubscriptionFn,
  getBusinessInsightsFn,
  getMySubscriptionFn,
} from "@/server/subscriptions.functions";
import { persianIdeaDate } from "@/lib/idea-format";
import { statusText } from "@/lib/subscription-policy";

export const Route = createFileRoute("/business")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "business") throw redirect({ to: "/login" });
    return { currentUser: user };
  },
  loader: async () => {
    const [categories, initialIdeas, saved, subscription] = await Promise.all([
      getIdeaCategoriesFn(),
      getPublicIdeasFn({ data: { search: "", categoryId: null, sort: "popular", page: 1 } }),
      getSavedIdeasFn(),
      getMySubscriptionFn(),
    ]);
    return { categories, initialIdeas, saved, subscription };
  },
  head: () => ({
    meta: [
      { title: "داشبورد کسب‌وکار | ایده‌مارکت" },
      { name: "description", content: "کشف ایده‌های پرطرفدار و شاخص‌های علاقه مخاطبان." },
      { property: "og:title", content: "داشبورد کسب‌وکار | ایده‌مارکت" },
      { property: "og:description", content: "داشبورد مخصوص کسب‌وکارها." },
    ],
  }),
  component: BusinessDashboard,
});

const sidebar = [
  { label: "نمای کلی", href: "#overview", active: true },
  { label: "کشف ایده", href: "#discover" },
  { label: "ذخیره‌شده‌ها", href: "#saved" },
  { label: "آمار حرفه‌ای", href: "#analytics" },
  { label: "اشتراک", href: "#plan" },
  { label: "تنظیمات", href: "#settings" },
];

function BusinessDashboard() {
  const { currentUser } = Route.useRouteContext();
  const {
    categories,
    initialIdeas,
    saved: initialSaved,
    subscription: initialSubscription,
  } = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [companyName, setCompanyName] = useState(currentUser.displayName);
  const [nameDraft, setNameDraft] = useState(currentUser.displayName);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["business-approved-ideas", q, cat, page],
    queryFn: () =>
      getPublicIdeasFn({
        data: {
          search: q,
          categoryId: cat ? String(cat) : null,
          sort: "popular",
          page,
        },
      }),
    initialData: !q && !cat && page === 1 ? initialIdeas : undefined,
  });
  const savedIdeas = useQuery({
    queryKey: ["saved-ideas"],
    queryFn: getSavedIdeasFn,
    initialData: initialSaved,
  });
  const subscription = useQuery({
    queryKey: ["business-subscription"],
    queryFn: getMySubscriptionFn,
    initialData: initialSubscription,
  });
  const insights = useQuery({
    queryKey: ["business-insights"],
    queryFn: getBusinessInsightsFn,
    enabled: Boolean(subscription.data?.premium),
  });
  const [cancelling, setCancelling] = useState(false);
  const [planError, setPlanError] = useState("");
  const [planSuccess, setPlanSuccess] = useState("");
  const visibleIdeas = list.data?.items ?? [];
  const max = Math.max(1, ...visibleIdeas.map((idea) => idea.interests));
  const meanInterests = visibleIdeas.length
    ? (visibleIdeas.reduce((sum, idea) => sum + idea.interests, 0) / visibleIdeas.length).toFixed(1)
    : "—";

  async function cancelPending() {
    if (!subscription.data?.pending || cancelling) return;
    setCancelling(true);
    setPlanError("");
    setPlanSuccess("");
    try {
      const next = await cancelMyPendingSubscriptionFn({
        data: { id: subscription.data.pending.id },
      });
      queryClient.setQueryData(["business-subscription"], next);
      setPlanSuccess("درخواست اشتراک با موفقیت لغو شد.");
      await queryClient.invalidateQueries({ queryKey: ["business-subscription"] });
    } catch {
      setPlanError("لغو درخواست انجام نشد. وضعیت اشتراک را تازه کنید.");
      await subscription.refetch();
    } finally {
      setCancelling(false);
    }
  }

  async function saveBusinessName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError("");
    setSaveSuccess("");
    try {
      const { displayName } = await updateProfileNameFn({ data: { displayName: nameDraft } });
      setCompanyName(displayName);
      setNameDraft(displayName);
      queryClient.setQueryData<SessionUser | null>(CURRENT_USER_QUERY_KEY, (previous) =>
        previous ? { ...previous, displayName } : previous,
      );
      setSaveSuccess("نام کسب‌وکار با موفقیت ذخیره شد.");
      await queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY });
    } catch {
      setSaveError("نام کسب‌وکار ذخیره نشد؛ لطفاً دوباره تلاش کنید.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title={companyName} items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <p className="im-small im-muted">
            حساب کسب‌وکار: {companyName} · عضو از {persianMembershipDate(currentUser.createdAt)} ·{" "}
            <span dir="ltr">{currentUser.email}</span>
          </p>
          <div className="im-alert im-alert-warning" role="note">
            درخواست پلن‌های پولی فعلاً بدون پرداخت ثبت می‌شود و دسترسی پولی ایجاد نمی‌کند. دوره
            آزمایشی رایگان قابل فعال‌سازی است.
          </div>
          <div id="overview" className="im-grid im-grid-4">
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های منتشرشده</p>
              <p className="im-stat">{list.data?.total.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">
                ایده‌های ذخیره‌شده (سقف طرح: {subscription.data?.saveLimit ?? 10})
              </p>
              <p className="im-stat">{savedIdeas.data?.length.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">میانگین علاقه خرید در صفحه فعلی</p>
              <p className="im-stat">{meanInterests}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">طرح فعلی</p>
              <p className="im-stat" style={{ fontSize: "1.2rem" }}>
                {subscription.data?.active?.title ?? "رایگان"}
              </p>
            </div>
          </div>

          <div id="discover" className="im-card">
            <h2 className="im-card-title">شاخص علاقه مخاطبان</h2>
            <div style={{ marginBottom: "1rem" }}>
              <SearchBar
                value={q}
                onChange={(value) => {
                  setQ(value);
                  setPage(1);
                }}
              />
            </div>
            <div style={{ marginBottom: "1rem" }}>
              <CategoryFilter
                value={cat}
                items={categories}
                onChange={(value) => {
                  setCat(value);
                  setPage(1);
                }}
              />
            </div>
            {list.isError ? (
              <ErrorState text="دریافت ایده‌ها ناموفق بود." onRetry={() => void list.refetch()} />
            ) : visibleIdeas.length ? (
              <div className="im-table-wrap">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th>ایده</th>
                      <th>دسته</th>
                      <th>لایک</th>
                      <th>علاقه خرید</th>
                      <th style={{ minWidth: 140 }}>شاخص</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleIdeas.map((i) => (
                      <tr key={i.id}>
                        <td>{i.title}</td>
                        <td>{i.category_name}</td>
                        <td>{i.likes}</td>
                        <td>{i.interests}</td>
                        <td>
                          <div style={{ background: "var(--muted)", borderRadius: 99, height: 8 }}>
                            <div
                              style={{
                                width: `${(i.interests / max) * 100}%`,
                                background: "var(--primary)",
                                height: 8,
                                borderRadius: 99,
                              }}
                            />
                          </div>
                        </td>
                        <td>
                          <Link
                            to="/ideas/$id"
                            params={{ id: String(i.id) }}
                            className="im-btn im-btn-ghost im-btn-sm"
                          >
                            جزئیات
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="نتیجه‌ای یافت نشد" />
            )}
          </div>

          {list.data && list.data.totalPages > 1 && (
            <Pagination page={page} total={list.data.totalPages} onChange={setPage} />
          )}
          <div id="saved">
            <h2 className="im-card-title">ایده‌های ذخیره‌شده (حداکثر ۱۰۰ مورد اخیر)</h2>
            {savedIdeas.isError ? (
              <ErrorState
                text="دریافت ایده‌های ذخیره‌شده ناموفق بود."
                onRetry={() => void savedIdeas.refetch()}
              />
            ) : savedIdeas.data?.length ? (
              <div className="im-grid im-grid-3">
                {savedIdeas.data.map((idea) => (
                  <IdeaCard key={idea.id} idea={idea} />
                ))}
              </div>
            ) : (
              <div className="im-card im-muted">هنوز ایده‌ای ذخیره نکرده‌اید.</div>
            )}
          </div>

          <div id="analytics" className="im-card">
            <h2 className="im-card-title">آمار حرفه‌ای (۳۰ روز گذشته)</h2>
            {!subscription.data?.premium ? (
              <div>
                <p className="im-muted">
                  این گزارش اضافه فقط در دوره آزمایشی یا اشتراک حرفه‌ای فعال نمایش داده می‌شود.
                </p>
                <Link
                  to="/checkout"
                  search={{ plan: "trial-pro" }}
                  className="im-btn im-btn-outline im-btn-sm"
                >
                  بررسی دوره آزمایشی
                </Link>
              </div>
            ) : insights.isError ? (
              <ErrorState
                text="دریافت گزارش حرفه‌ای ناموفق بود."
                onRetry={() => void insights.refetch()}
              />
            ) : insights.isPending ? (
              <p role="status" className="im-muted">
                در حال دریافت آمار...
              </p>
            ) : insights.data?.length ? (
              <div className="im-table-wrap">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th>ایده</th>
                      <th>لایک</th>
                      <th>نظر</th>
                      <th>علاقه به خرید</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insights.data.map((item) => (
                      <tr key={item.id}>
                        <td>{item.title}</td>
                        <td>{item.likes}</td>
                        <td>{item.comments}</td>
                        <td>{item.interests}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="im-muted">در ۳۰ روز گذشته ایده عمومی برای تحلیل وجود ندارد.</p>
            )}
          </div>
          <div id="plan" className="im-card">
            <h2 className="im-card-title">وضعیت اشتراک واقعی</h2>
            {subscription.isError && (
              <ErrorState
                text="دریافت اشتراک انجام نشد."
                onRetry={() => void subscription.refetch()}
              />
            )}
            {subscription.data?.active ? (
              <p>
                طرح فعال: <strong>{subscription.data.active.title}</strong> · پایان:{" "}
                {subscription.data.active.expiresAt
                  ? persianIdeaDate(subscription.data.active.expiresAt)
                  : "نامشخص"}
              </p>
            ) : (
              <p>
                طرح پیش‌فرض: <strong>رایگان</strong> (۱۰ ایده ذخیره‌شده)
              </p>
            )}
            {subscription.data?.pending && (
              <div className="im-alert im-alert-warning" style={{ marginTop: ".75rem" }}>
                <p>
                  درخواست باز: {subscription.data.pending.title} ·{" "}
                  {statusText(subscription.data.pending.effectiveStatus)}
                </p>
                <p className="im-small">بدون پرداخت و بدون فعال‌سازی اشتراک پولی</p>
                <button
                  className="im-btn im-btn-outline im-btn-sm"
                  disabled={cancelling}
                  onClick={() => void cancelPending()}
                >
                  {cancelling ? "در حال لغو..." : "لغو درخواست در انتظار"}
                </button>
              </div>
            )}
            {!subscription.data?.usedTrial && subscription.data?.canStartTrial && (
              <p className="im-small">یک دوره آزمایشی رایگان حرفه‌ای برای این حساب در دسترس است.</p>
            )}
            {planError && (
              <p className="im-error" role="alert">
                {planError}
              </p>
            )}
            {planSuccess && (
              <p className="im-alert" role="status">
                {planSuccess}
              </p>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem", marginTop: ".75rem" }}>
              <Link to="/pricing" className="im-btn im-btn-primary im-btn-sm">
                مشاهده طرح‌ها
              </Link>
              {subscription.data?.canStartTrial && (
                <Link
                  to="/checkout"
                  search={{ plan: "trial-pro" }}
                  className="im-btn im-btn-outline im-btn-sm"
                >
                  شروع دوره آزمایشی
                </Link>
              )}
            </div>
            {!!subscription.data?.history.length && (
              <div className="im-table-wrap" style={{ marginTop: "1rem" }}>
                <h3 className="im-card-title">تاریخچه اشتراک</h3>
                <table className="im-table">
                  <thead>
                    <tr>
                      <th>طرح</th>
                      <th>وضعیت</th>
                      <th>تاریخ ثبت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscription.data.history.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.title}</td>
                        <td>{statusText(entry.effectiveStatus)}</td>
                        <td>{persianIdeaDate(entry.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <form id="settings" className="im-card" onSubmit={saveBusinessName}>
            <h2 className="im-card-title">تنظیمات حساب کسب‌وکار</h2>
            <div className="im-grid im-grid-2">
              <FormField id="biz-name" label="نام شرکت">
                <input
                  id="biz-name"
                  name="Business[name]"
                  className="im-input"
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  minLength={2}
                  maxLength={180}
                  required
                  disabled={saving}
                />
              </FormField>
              <FormField id="biz-email" label="ایمیل تماس">
                <input
                  id="biz-email"
                  name="Business[email]"
                  type="email"
                  dir="ltr"
                  className="im-input"
                  value={currentUser.email}
                  readOnly
                />
              </FormField>
              <FormField id="biz-field" label="حوزه فعالیت">
                <input
                  id="biz-field"
                  name="Business[industry]"
                  className="im-input"
                  placeholder="در فاز بعد فعال می‌شود"
                  disabled
                />
              </FormField>
              <FormField id="biz-site" label="وب‌سایت">
                <input
                  id="biz-site"
                  name="Business[website]"
                  dir="ltr"
                  className="im-input"
                  placeholder="در فاز بعد فعال می‌شود"
                  disabled
                />
              </FormField>
            </div>
            {saveError && (
              <p className="im-error" role="alert">
                {saveError}
              </p>
            )}
            {saveSuccess && (
              <p className="im-small" role="status">
                {saveSuccess}
              </p>
            )}
            <p className="im-small im-muted">
              ویرایش ایمیل، حوزه فعالیت و وب‌سایت نیازمند مراحل تکمیلی و تأیید ایمیل است.
            </p>
            <button className="im-btn im-btn-primary" type="submit" disabled={saving}>
              {saving ? "در حال ذخیره..." : "ذخیره نام کسب‌وکار"}
            </button>
          </form>
        </div>
      </div>
    </PageShell>
  );
}
