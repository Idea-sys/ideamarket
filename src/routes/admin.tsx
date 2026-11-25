import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getCurrentUserFn } from "@/server/auth.functions";
import { getAdminIdeasFn, getAdminOverviewFn, moderateIdeaFn } from "@/server/admin.functions";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { EmptyState, ErrorState, StatusBadge } from "@/components/im/ui";
import { persianIdeaDate } from "@/lib/idea-format";
import { isValidRejectionReason, type ModerationStatus } from "@/lib/moderation-policy";

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "admin") throw redirect({ to: "/login" });
  },
  loader: async () => {
    const [overview, pending] = await Promise.all([
      getAdminOverviewFn(),
      getAdminIdeasFn({ data: { search: "", status: "pending", page: 1 } }),
    ]);
    return { overview, pending };
  },
  head: () => ({
    meta: [
      { title: "پنل مدیریت | ایده‌مارکت" },
      { name: "description", content: "مدیریت خصوصی ایده‌ها و بررسی درخواست‌های انتشار." },
      { name: "robots", content: "noindex, nofollow" },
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

type StatusFilter = "all" | ModerationStatus;
type Confirmation = { id: string; title: string; decision: "approved" | "rejected" };

function Admin() {
  const { overview: initialOverview, pending: initialPending } = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const overview = useQuery({
    queryKey: ["admin-overview"],
    queryFn: getAdminOverviewFn,
    initialData: initialOverview,
  });
  const ideas = useQuery({
    queryKey: ["admin-ideas", search, status, page],
    queryFn: () => getAdminIdeasFn({ data: { search, status, page } }),
    initialData: search === "" && status === "pending" && page === 1 ? initialPending : undefined,
  });

  function beginDecision(id: string, title: string, decision: "approved" | "rejected") {
    setConfirmation({ id, title, decision });
    setActionError("");
    setReason("");
    setSuccess("");
  }

  async function submitDecision() {
    if (!confirmation || saving) return;
    if (confirmation.decision === "rejected" && !isValidRejectionReason(reason)) {
      setActionError("دلیل رد ایده باید بین ۱۰ تا ۵۰۰ کاراکتر باشد.");
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      if (confirmation.decision === "approved") {
        await moderateIdeaFn({ data: { id: confirmation.id, decision: "approved" } });
      } else {
        await moderateIdeaFn({
          data: { id: confirmation.id, decision: "rejected", reason: reason.trim() },
        });
      }
      setSuccess(
        confirmation.decision === "approved" ? "ایده تأیید و منتشر شد." : "ایده رد و تصمیم ثبت شد.",
      );
      setConfirmation(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-ideas"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["approved-ideas"] }),
      ]);
    } catch {
      setActionError("ثبت تصمیم انجام نشد. ممکن است وضعیت ایده عوض شده باشد؛ فهرست را تازه کنید.");
    } finally {
      setSaving(false);
    }
  }

  const currentPage = ideas.data;
  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title="مدیریت" items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div id="overview" className="im-grid im-grid-4">
            <div className="im-card">
              <p className="im-muted im-small">کل کاربران</p>
              <p className="im-stat">{overview.data?.users.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">کسب‌وکارها</p>
              <p className="im-stat">{overview.data?.businesses.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">در انتظار بررسی</p>
              <p className="im-stat">{overview.data?.pending.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">گزارش‌های باز</p>
              <p className="im-stat">{overview.data?.openReports.toLocaleString("fa-IR") ?? "—"}</p>
            </div>
          </div>
          {overview.isError && (
            <ErrorState
              text="دریافت آمار مدیریت انجام نشد."
              onRetry={() => void overview.refetch()}
            />
          )}

          <div id="moderation" className="im-card">
            <h1 className="im-card-title">بررسی ایده‌ها</h1>
            <p className="im-small im-muted">
              فقط ایده‌های در انتظار بررسی قابل تأیید یا رد هستند. هر تصمیم در سوابق مدیریت ثبت
              می‌شود.
            </p>
            {success && (
              <p className="im-alert" role="status">
                {success}
              </p>
            )}
            <div className="im-toolbar">
              <input
                className="im-input"
                style={{ flex: "1 1 240px" }}
                placeholder="جستجوی عنوان یا نویسنده..."
                aria-label="جستجوی ایده"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
              <select
                className="im-select"
                style={{ width: "auto" }}
                aria-label="فیلتر وضعیت"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as StatusFilter);
                  setPage(1);
                }}
              >
                <option value="pending">در انتظار</option>
                <option value="approved">تأیید شده</option>
                <option value="rejected">رد شده</option>
                <option value="hidden">پنهان</option>
                <option value="all">همه وضعیت‌ها</option>
              </select>
            </div>
            {ideas.isError ? (
              <ErrorState text="فهرست ایده‌ها بارگذاری نشد." onRetry={() => void ideas.refetch()} />
            ) : ideas.isPending ? (
              <div className="im-muted" role="status">
                در حال دریافت صف بررسی...
              </div>
            ) : currentPage?.items.length ? (
              <div className="im-table-wrap">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th>شناسه</th>
                      <th>ایده و جزئیات</th>
                      <th>نویسنده</th>
                      <th>دسته</th>
                      <th>تاریخ</th>
                      <th>وضعیت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentPage.items.map((idea) => (
                      <tr key={idea.id}>
                        <td>{idea.id}</td>
                        <td style={{ minWidth: 200 }}>
                          <strong>{idea.title}</strong>
                          <details style={{ marginTop: ".5rem" }}>
                            <summary style={{ cursor: "pointer" }}>مشاهده توضیحات و تصویر</summary>
                            <p style={{ whiteSpace: "pre-wrap", marginTop: ".5rem" }}>
                              {idea.description}
                            </p>
                            {idea.imageUrl && (
                              <img
                                src={idea.imageUrl}
                                alt={`تصویر ${idea.title}`}
                                loading="lazy"
                                style={{
                                  maxWidth: 260,
                                  width: "100%",
                                  borderRadius: "var(--radius)",
                                }}
                              />
                            )}
                          </details>
                        </td>
                        <td>{idea.author}</td>
                        <td>{idea.category}</td>
                        <td>{persianIdeaDate(idea.createdAt)}</td>
                        <td>
                          <StatusBadge status={idea.status} />
                        </td>
                        <td>
                          {idea.status === "pending" ? (
                            <div style={{ display: "flex", gap: ".25rem", flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="im-btn im-btn-outline im-btn-sm"
                                disabled={saving}
                                onClick={() => beginDecision(idea.id, idea.title, "approved")}
                              >
                                تأیید
                              </button>
                              <button
                                type="button"
                                className="im-btn im-btn-danger im-btn-sm"
                                disabled={saving}
                                onClick={() => beginDecision(idea.id, idea.title, "rejected")}
                              >
                                رد
                              </button>
                            </div>
                          ) : (
                            <span className="im-small im-muted">بررسی شده</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="ایده‌ای با این وضعیت پیدا نشد"
                text="پس از ثبت ایده جدید، در صف بررسی ظاهر می‌شود."
              />
            )}
            {currentPage && currentPage.totalPages > 1 && (
              <div className="im-toolbar" style={{ marginTop: "1rem" }}>
                <button
                  className="im-btn im-btn-outline im-btn-sm"
                  type="button"
                  disabled={page <= 1 || ideas.isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  صفحه قبل
                </button>
                <span className="im-small im-muted">
                  صفحه {page.toLocaleString("fa-IR")} از{" "}
                  {currentPage.totalPages.toLocaleString("fa-IR")} ·{" "}
                  {currentPage.total.toLocaleString("fa-IR")} ایده
                </span>
                <button
                  className="im-btn im-btn-outline im-btn-sm"
                  type="button"
                  disabled={page >= currentPage.totalPages || ideas.isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  صفحه بعد
                </button>
              </div>
            )}
          </div>

          <div id="reports" className="im-card">
            <h2 className="im-card-title">محتوای گزارش‌شده</h2>
            <EmptyState
              title="مدیریت گزارش‌ها در مرحله بعد"
              text="تعداد گزارش‌های باز واقعی است؛ رسیدگی و بستن گزارش‌ها هنوز فعال نشده است."
            />
          </div>
          <div id="subs" className="im-card">
            <h2 className="im-card-title">اشتراک‌ها</h2>
            <EmptyState
              title="مدیریت اشتراک در فاز درآمدی"
              text="اطلاعات اشتراک نمایشی حذف شده است و عملیات اشتراک هنوز در این بخش فعال نیست."
            />
          </div>
        </div>
      </div>

      {confirmation && (
        <div
          className="im-dialog-backdrop"
          onClick={() => {
            if (!saving) setConfirmation(null);
          }}
        >
          <div
            className="im-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="moderation-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="moderation-confirm-title" className="im-card-title">
              {confirmation.decision === "approved" ? "تأیید و انتشار ایده" : "رد ایده"}
            </h2>
            <p className="im-muted">«{confirmation.title}»</p>
            {confirmation.decision === "rejected" && (
              <div className="im-field">
                <label htmlFor="moderation-reason" className="im-label">
                  دلیل رد (الزامی، ۱۰ تا ۵۰۰ کاراکتر)
                </label>
                <textarea
                  id="moderation-reason"
                  className="im-textarea"
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                />
                <p className="im-hint">دلیل در سوابق مدیریت ثبت می‌شود.</p>
              </div>
            )}
            {confirmation.decision === "approved" && (
              <p className="im-muted im-small">
                پس از تأیید، ایده و تصویر آن برای همه بازدیدکنندگان قابل مشاهده خواهد بود.
              </p>
            )}
            {actionError && (
              <p className="im-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="im-dialog-actions">
              <button
                className="im-btn im-btn-outline"
                type="button"
                disabled={saving}
                onClick={() => setConfirmation(null)}
              >
                انصراف
              </button>
              <button
                className={
                  confirmation.decision === "approved"
                    ? "im-btn im-btn-primary"
                    : "im-btn im-btn-danger"
                }
                type="button"
                disabled={
                  saving ||
                  (confirmation.decision === "rejected" && !isValidRejectionReason(reason))
                }
                onClick={() => void submitDecision()}
              >
                {saving ? "در حال ثبت..." : "ثبت تصمیم"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
