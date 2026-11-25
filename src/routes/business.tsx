import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "@/server/auth.functions";
import { useMemo, useState } from "react";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { CategoryFilter, EmptyState, FormField, IdeaCard, SearchBar } from "@/components/im/ui";
import { categoryName, ideas } from "@/data/sample";

export const Route = createFileRoute("/business")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "business") throw redirect({ to: "/login" });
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

  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title="شرکت نوآوران سبز" items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div id="overview" className="im-grid im-grid-4">
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های جدید این هفته</p>
              <p className="im-stat">۲۴</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های ذخیره‌شده</p>
              <p className="im-stat">۷</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">میانگین علاقه خرید</p>
              <p className="im-stat">۷۰</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">طرح فعلی</p>
              <p className="im-stat" style={{ fontSize: "1.2rem" }}>
                رایگان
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
            <p>
              طرح فعلی شما <strong>رایگان</strong> است. برای دیدن آمار کامل علاقه خرید و تماس مستقیم
              با ایده‌پردازان، طرح حرفه‌ای را فعال کنید.
            </p>
            <Link
              to="/pricing"
              className="im-btn im-btn-primary im-btn-sm"
              style={{ marginTop: ".75rem" }}
            >
              ارتقای اشتراک
            </Link>
          </div>

          <form id="settings" className="im-card" onSubmit={(e) => e.preventDefault()}>
            <h2 className="im-card-title">تنظیمات حساب کسب‌وکار</h2>
            <div className="im-grid im-grid-2">
              <FormField id="biz-name" label="نام شرکت">
                <input
                  id="biz-name"
                  name="Business[name]"
                  className="im-input"
                  defaultValue="نوآوران سبز"
                />
              </FormField>
              <FormField id="biz-email" label="ایمیل تماس">
                <input
                  id="biz-email"
                  name="Business[email]"
                  type="email"
                  dir="ltr"
                  className="im-input"
                  defaultValue="info@novavaran.ir"
                />
              </FormField>
              <FormField id="biz-field" label="حوزه فعالیت">
                <input
                  id="biz-field"
                  name="Business[industry]"
                  className="im-input"
                  defaultValue="لوازم خانگی"
                />
              </FormField>
              <FormField id="biz-site" label="وب‌سایت">
                <input
                  id="biz-site"
                  name="Business[website]"
                  dir="ltr"
                  className="im-input"
                  defaultValue="https://novavaran.ir"
                />
              </FormField>
            </div>
            <button className="im-btn im-btn-primary" type="submit">
              ذخیره تغییرات (نمایشی)
            </button>
          </form>
        </div>
      </div>
    </PageShell>
  );
}
