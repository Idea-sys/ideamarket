import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "@/server/auth.functions";
import { useState } from "react";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { ConfirmDialog, EmptyState, StatusBadge } from "@/components/im/ui";
import { categoryName, ideas as seed } from "@/data/sample";

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "admin") throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "پنل مدیریت | ایده‌مارکت" },
      { name: "description", content: "مدیریت کاربران، بررسی ایده‌ها و گزارش‌ها." },
      { property: "og:title", content: "پنل مدیریت | ایده‌مارکت" },
      { property: "og:description", content: "پنل مدیریت ایده‌مارکت." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const sidebar = [
  { label: "نمای کلی", href: "#overview", active: true },
  { label: "بررسی ایده‌ها", href: "#moderation" },
  { label: "گزارش‌ها", href: "#reports" },
  { label: "اشتراک‌ها", href: "#subs" },
];
const reports = [
  {
    id: 1,
    item: "نظر روی «بطری آب یادآور»",
    reason: "محتوای توهین‌آمیز",
    by: "کاوه",
    date: "۱۴۰۵/۰۸/۰۹",
  },
  {
    id: 2,
    item: "ایده «قفسه ادویه»",
    reason: "کپی از محصول موجود",
    by: "لیلا",
    date: "۱۴۰۵/۰۸/۰۷",
  },
];
const subs = [
  { company: "نوآوران سبز", plan: "رایگان", status: "active", until: "—" },
  { company: "صنایع آریا", plan: "حرفه‌ای", status: "active", until: "۱۴۰۵/۰۹/۱۵" },
  { company: "تولیدی پارس", plan: "سازمانی", status: "blocked", until: "۱۴۰۵/۰۸/۰۱" },
];

function Admin() {
  const [rows, setRows] = useState(seed);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState<number | null>(null);
  const shown = rows.filter((r) => (!q || r.title.includes(q)) && (!status || r.status === status));
  const setSt = (id: number, s: "approved" | "rejected") =>
    setRows(rows.map((r) => (r.id === id ? { ...r, status: s } : r)));

  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title="مدیریت" items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className="im-alert im-alert-warning" role="note">
            اطلاعات این بخش در حال اتصال به پایگاه داده است؛ عملیات نمایشی ذخیره نمی‌شوند.
          </div>
          <div id="overview" className="im-grid im-grid-4">
            <div className="im-card">
              <p className="im-muted im-small">کل کاربران</p>
              <p className="im-stat">۲٬۴۸۰</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">کسب‌وکارها</p>
              <p className="im-stat">۱۲۰</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">در انتظار بررسی</p>
              <p className="im-stat">{rows.filter((r) => r.status === "pending").length}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">گزارش‌های باز</p>
              <p className="im-stat">{reports.length}</p>
            </div>
          </div>

          <div id="moderation" className="im-card">
            <h2 className="im-card-title">بررسی ایده‌ها</h2>
            <div className="im-toolbar">
              <input
                className="im-input"
                style={{ flex: "1 1 240px" }}
                placeholder="جستجوی عنوان..."
                aria-label="جستجوی عنوان"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select
                className="im-select"
                style={{ width: "auto" }}
                aria-label="فیلتر وضعیت"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">همه وضعیت‌ها</option>
                <option value="pending">در انتظار</option>
                <option value="approved">تأیید شده</option>
                <option value="rejected">رد شده</option>
              </select>
            </div>
            {shown.length ? (
              <div className="im-table-wrap">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>عنوان</th>
                      <th>نویسنده</th>
                      <th>دسته</th>
                      <th>تاریخ</th>
                      <th>وضعیت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id}>
                        <td>{r.id}</td>
                        <td>{r.title}</td>
                        <td>{r.author}</td>
                        <td>{categoryName(r.category_id)}</td>
                        <td>{r.created_at}</td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td style={{ display: "flex", gap: ".25rem" }}>
                          <button
                            className="im-btn im-btn-outline im-btn-sm"
                            onClick={() => setSt(r.id, "approved")}
                          >
                            تأیید
                          </button>
                          <button
                            className="im-btn im-btn-danger im-btn-sm"
                            onClick={() => setConfirm(r.id)}
                          >
                            رد
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="موردی یافت نشد" />
            )}
          </div>

          <div id="reports" className="im-card">
            <h2 className="im-card-title">محتوای گزارش‌شده</h2>
            <div className="im-table-wrap">
              <table className="im-table">
                <thead>
                  <tr>
                    <th>مورد</th>
                    <th>دلیل</th>
                    <th>گزارش‌دهنده</th>
                    <th>تاریخ</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r.id}>
                      <td>{r.item}</td>
                      <td>{r.reason}</td>
                      <td>{r.by}</td>
                      <td>{r.date}</td>
                      <td>
                        <button className="im-btn im-btn-ghost im-btn-sm">بررسی</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div id="subs" className="im-card">
            <h2 className="im-card-title">اشتراک‌ها</h2>
            <div className="im-table-wrap">
              <table className="im-table">
                <thead>
                  <tr>
                    <th>شرکت</th>
                    <th>طرح</th>
                    <th>وضعیت</th>
                    <th>اعتبار تا</th>
                  </tr>
                </thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.company}>
                      <td>{s.company}</td>
                      <td>{s.plan}</td>
                      <td>
                        <StatusBadge status={s.status} />
                      </td>
                      <td>{s.until}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title="رد ایده"
        text="آیا از رد این ایده مطمئن هستید؟ (نمایشی)"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) setSt(confirm, "rejected");
          setConfirm(null);
        }}
      />
    </PageShell>
  );
}
