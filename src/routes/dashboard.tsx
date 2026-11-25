import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "@/server/auth.functions";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { IdeaCard, StatusBadge } from "@/components/im/ui";
import { ideas } from "@/data/sample";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "individual") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "داشبورد ایده‌پرداز | ایده‌مارکت" },
      { name: "description", content: "مدیریت ایده‌ها، ایده‌های ذخیره‌شده و فعالیت‌های اخیر." },
      { property: "og:title", content: "داشبورد ایده‌پرداز | ایده‌مارکت" },
      { property: "og:description", content: "داشبورد کاربر ایده‌پرداز." },
    ],
  }),
  component: UserDashboard,
});

const sidebar = [
  { label: "پروفایل", href: "#profile", active: true },
  { label: "ایده‌های من", href: "#my-ideas" },
  { label: "ذخیره‌شده‌ها", href: "#saved" },
  { label: "فعالیت‌ها", href: "#activity" },
];

function UserDashboard() {
  const mine = ideas.slice(0, 3).map((i, k) => ({
    ...i,
    status: (["approved", "pending", "rejected"] as const)[k] ?? "approved",
  }));
  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title="حساب من" items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div
            id="profile"
            className="im-card"
            style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}
          >
            <div className="im-avatar" style={{ width: 64, height: 64, fontSize: "1.5rem" }}>
              س
            </div>
            <div style={{ flex: 1 }}>
              <h1 className="im-card-title" style={{ margin: 0 }}>
                سارا محمدی
              </h1>
              <p className="im-small im-muted">ایده‌پرداز · عضو از مهر ۱۴۰۴ · sara@example.com</p>
            </div>
            <button className="im-btn im-btn-outline im-btn-sm">ویرایش پروفایل</button>
          </div>
          <div className="im-grid im-grid-3">
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های منتشر شده</p>
              <p className="im-stat">۳</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">مجموع لایک‌ها</p>
              <p className="im-stat">۸۸۵</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">علاقه خرید</p>
              <p className="im-stat">۳۰۵</p>
            </div>
          </div>
          <div id="my-ideas" className="im-card">
            <div className="im-toolbar" style={{ marginBottom: ".5rem" }}>
              <h2 className="im-card-title" style={{ margin: 0 }}>
                ایده‌های من
              </h2>
              <Link to="/ideas/new" className="im-btn im-btn-primary im-btn-sm">
                + ایده جدید
              </Link>
            </div>
            <div className="im-table-wrap">
              <table className="im-table">
                <thead>
                  <tr>
                    <th>عنوان</th>
                    <th>وضعیت</th>
                    <th>لایک</th>
                    <th>علاقه خرید</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.map((i) => (
                    <tr key={i.id}>
                      <td>{i.title}</td>
                      <td>
                        <StatusBadge status={i.status} />
                      </td>
                      <td>{i.likes}</td>
                      <td>{i.interests}</td>
                      <td style={{ display: "flex", gap: ".25rem" }}>
                        <Link
                          to="/ideas/$id"
                          params={{ id: String(i.id) }}
                          className="im-btn im-btn-ghost im-btn-sm"
                        >
                          مشاهده
                        </Link>
                        <Link to="/ideas/new" className="im-btn im-btn-outline im-btn-sm">
                          ویرایش
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div id="saved">
            <h2 className="im-card-title">ایده‌های ذخیره‌شده</h2>
            <div className="im-grid im-grid-3">
              {ideas.slice(4, 7).map((i) => (
                <IdeaCard key={i.id} idea={i} />
              ))}
            </div>
          </div>
          <div id="activity" className="im-card">
            <h2 className="im-card-title">فعالیت‌های اخیر</h2>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {[
                "شرکت نوآوران سبز به «گلدان هوشمند» علاقه نشان داد — ۲ ساعت پیش",
                "۱۲ لایک جدید برای «پایه تاشوی بامبو» — دیروز",
                "ایده «کوله‌پشتی ماژولار» در انتظار بررسی است — ۳ روز پیش",
              ].map((a) => (
                <li key={a} className="im-comment" style={{ paddingBlock: ".6rem" }}>
                  • {a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
