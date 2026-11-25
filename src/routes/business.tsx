import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn, updateProfileNameFn, type SessionUser } from "@/server/auth.functions";
import { useQueryClient } from "@tanstack/react-query";
import { CURRENT_USER_QUERY_KEY } from "@/hooks/use-current-user";
import { persianMembershipDate } from "@/lib/profile-format";
import { useMemo, useState, type FormEvent } from "react";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { CategoryFilter, EmptyState, FormField, IdeaCard, SearchBar } from "@/components/im/ui";
import { categoryName, ideas } from "@/data/sample";

export const Route = createFileRoute("/business")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "business") throw redirect({ to: "/login" });
    return { currentUser: user };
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
  { label: "اشتراک", href: "#plan" },
  { label: "تنظیمات", href: "#settings" },
];

function BusinessDashboard() {
  const { currentUser } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [companyName, setCompanyName] = useState(currentUser.displayName);
  const [nameDraft, setNameDraft] = useState(currentUser.displayName);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | null>(null);
  const list = useMemo(
    () =>
      ideas
        .filter((i) => (!cat || i.category_id === cat) && (!q || i.title.includes(q)))
        .sort((a, b) => b.interests - a.interests),
    [q, cat],
  );
  const max = Math.max(...ideas.map((i) => i.interests));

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
            اطلاعات کشف ایده و اشتراک در این صفحه هنوز نمایشی هستند؛ نام و ایمیل حساب واقعی است.
          </div>
          <div id="overview" className="im-grid im-grid-4">
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های جدید این هفته</p>
              <p className="im-stat">—</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های ذخیره‌شده</p>
              <p className="im-stat">—</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">میانگین علاقه خرید</p>
              <p className="im-stat">—</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">طرح فعلی</p>
              <p className="im-stat" style={{ fontSize: "1.2rem" }}>
                نامشخص
              </p>
            </div>
          </div>

          <div id="discover" className="im-card">
            <h2 className="im-card-title">شاخص علاقه مخاطبان</h2>
            <div style={{ marginBottom: "1rem" }}>
              <SearchBar value={q} onChange={setQ} />
            </div>
            <div style={{ marginBottom: "1rem" }}>
              <CategoryFilter value={cat} onChange={setCat} />
            </div>
            {list.length ? (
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
                    {list.map((i) => (
                      <tr key={i.id}>
                        <td>{i.title}</td>
                        <td>{categoryName(i.category_id)}</td>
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

          <div id="saved">
            <h2 className="im-card-title">ایده‌های ذخیره‌شده</h2>
            <div className="im-grid im-grid-3">
              {ideas.slice(0, 3).map((i) => (
                <IdeaCard key={i.id} idea={i} />
              ))}
            </div>
          </div>

          <div id="plan" className="im-card">
            <h2 className="im-card-title">اشتراک</h2>
            <p>وضعیت اشتراک هنوز به اطلاعات واقعی حساب متصل نشده است.</p>
            <Link
              to="/pricing"
              className="im-btn im-btn-primary im-btn-sm"
              style={{ marginTop: ".75rem" }}
            >
              ارتقای اشتراک
            </Link>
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
