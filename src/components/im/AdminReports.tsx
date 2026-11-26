import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
  getAdminReportsFn,
  reviewReportFn,
  restoreReportedContentFn,
} from "@/server/reports.functions";
import { persianIdeaDate } from "@/lib/idea-format";
import type { AdminReport } from "@/server/reports.functions";
import { EmptyState, ErrorState } from "@/components/im/ui";

type Pending =
  | { kind: "review"; report: AdminReport; decision: "dismissed" | "resolved" }
  | { kind: "restore"; report: AdminReport };

export function AdminReports() {
  const [status, setStatus] = useState<"all" | "open" | "resolved" | "dismissed">("open");
  const [target, setTarget] = useState<"all" | "idea" | "comment">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const client = useQueryClient();
  const router = useRouter();
  const reports = useQuery({
    queryKey: ["admin-reports", status, target, search, page],
    queryFn: () => getAdminReportsFn({ data: { status, target, search, page } }),
  });

  function ask(value: Pending) {
    setPending(value);
    setError("");
    setSuccess("");
  }

  async function apply() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    try {
      if (pending.kind === "restore") {
        if (pending.report.target === "idea") {
          await restoreReportedContentFn({ data: { target: "idea", id: pending.report.targetId } });
        } else {
          await restoreReportedContentFn({
            data: { target: "comment", id: pending.report.targetId },
          });
        }
      } else if (pending.decision === "resolved") {
        await reviewReportFn({
          data: { id: pending.report.id, decision: "resolved", action: "hide" },
        });
      } else {
        await reviewReportFn({
          data: { id: pending.report.id, decision: "dismissed", action: "none" },
        });
      }
      setSuccess("تصمیم مدیر ثبت شد و اطلاعات به‌روز شد.");
      setPending(null);
      await Promise.allSettled([client.invalidateQueries(), router.invalidate()]);
    } catch {
      setError(
        "عملیات انجام نشد؛ شاید گزارش قبلاً بررسی شده یا وضعیت محتوا تغییر کرده است. فهرست را تازه کنید.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className="im-card-title">محتوای گزارش‌شده</h2>
      <p className="im-small im-muted">
        گزارش‌ها فقط برای مدیر قابل مشاهده‌اند. مخفی‌کردن محتوا دائمی نیست و در سوابق مدیریت ثبت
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
          style={{ flex: "1 1 220px" }}
          value={search}
          placeholder="جستجوی گزارش، عنوان یا گزارش‌دهنده..."
          aria-label="جستجوی گزارش"
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <select
          className="im-select"
          aria-label="وضعیت گزارش"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as typeof status);
            setPage(1);
          }}
        >
          <option value="open">باز</option>
          <option value="resolved">رسیدگی‌شده</option>
          <option value="dismissed">رد شده</option>
          <option value="all">همه وضعیت‌ها</option>
        </select>
        <select
          className="im-select"
          aria-label="نوع محتوا"
          value={target}
          onChange={(event) => {
            setTarget(event.target.value as typeof target);
            setPage(1);
          }}
        >
          <option value="all">همه محتواها</option>
          <option value="idea">ایده</option>
          <option value="comment">نظر</option>
        </select>
      </div>
      {reports.isError ? (
        <ErrorState
          text="دریافت گزارش‌های مدیر انجام نشد."
          onRetry={() => void reports.refetch()}
        />
      ) : reports.isPending ? (
        <p className="im-muted" role="status">
          در حال دریافت گزارش‌ها...
        </p>
      ) : reports.data?.items.length ? (
        <div className="im-table-wrap">
          <table className="im-table">
            <thead>
              <tr>
                <th>گزارش</th>
                <th>محتوا</th>
                <th>گزارش‌دهنده</th>
                <th>دلیل</th>
                <th>تاریخ</th>
                <th>وضعیت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {reports.data.items.map((report) => (
                <tr key={report.id}>
                  <td>#{report.id}</td>
                  <td style={{ minWidth: 170 }}>
                    <strong>
                      {report.target === "idea" ? "ایده" : "نظر"}: {report.title}
                    </strong>
                    <p className="im-muted im-small">
                      شناسه محتوا: {report.targetId} ·{" "}
                      {report.targetStatus === "hidden" ? "مخفی" : "وضعیت: " + report.targetStatus}
                    </p>
                    <details>
                      <summary style={{ cursor: "pointer" }}>جزئیات محتوا</summary>
                      {report.target === "comment" && (
                        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                          نظر: {report.excerpt}
                        </p>
                      )}
                      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {report.description}
                      </p>
                      {report.imageUrl && (
                        <img
                          src={report.imageUrl}
                          alt={`تصویر ${report.title}`}
                          loading="lazy"
                          style={{ maxWidth: 240, width: "100%", borderRadius: "var(--radius)" }}
                        />
                      )}
                    </details>
                  </td>
                  <td>{report.reporter}</td>
                  <td style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxWidth: 260 }}>
                    {report.reason}
                  </td>
                  <td>{persianIdeaDate(report.createdAt)}</td>
                  <td>
                    {report.status === "open"
                      ? "باز"
                      : report.status === "resolved"
                        ? "رسیدگی‌شده"
                        : "رد شده"}
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                      {report.status === "open" && (
                        <>
                          <button
                            type="button"
                            className="im-btn im-btn-danger im-btn-sm"
                            disabled={busy}
                            onClick={() => ask({ kind: "review", report, decision: "resolved" })}
                          >
                            مخفی‌کردن و رسیدگی
                          </button>
                          <button
                            type="button"
                            className="im-btn im-btn-outline im-btn-sm"
                            disabled={busy}
                            onClick={() => ask({ kind: "review", report, decision: "dismissed" })}
                          >
                            رد گزارش
                          </button>
                        </>
                      )}
                      {report.targetStatus === "hidden" && (
                        <button
                          type="button"
                          className="im-btn im-btn-outline im-btn-sm"
                          disabled={busy}
                          onClick={() => ask({ kind: "restore", report })}
                        >
                          بازگردانی محتوا
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="گزارشی پیدا نشد"
          text="با تغییر فیلترها می‌توانید گزارش‌های دیگر را بررسی کنید."
        />
      )}
      {!!reports.data && reports.data.totalPages > 1 && (
        <div className="im-toolbar" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="im-btn im-btn-outline im-btn-sm"
            disabled={page <= 1 || reports.isFetching}
            onClick={() => setPage((p) => p - 1)}
          >
            صفحه قبل
          </button>
          <span className="im-small im-muted">
            صفحه {page.toLocaleString("fa-IR")} از {reports.data.totalPages.toLocaleString("fa-IR")}{" "}
            · {reports.data.total.toLocaleString("fa-IR")} گزارش
          </span>
          <button
            type="button"
            className="im-btn im-btn-outline im-btn-sm"
            disabled={page >= reports.data.totalPages || reports.isFetching}
            onClick={() => setPage((p) => p + 1)}
          >
            صفحه بعد
          </button>
        </div>
      )}
      {pending && (
        <div
          className="im-dialog-backdrop"
          onClick={() => {
            if (!busy) setPending(null);
          }}
        >
          <div
            className="im-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-review-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="report-review-title" className="im-card-title">
              {pending.kind === "restore"
                ? "بازگردانی محتوا"
                : pending.decision === "resolved"
                  ? "رسیدگی و پنهان‌کردن محتوا"
                  : "رد گزارش"}
            </h3>
            <p className="im-muted">{pending.report.title}</p>
            <p className="im-small im-muted">
              این تصمیم همراه با شناسه مدیر و محتوای گزارش در Audit Log ثبت می‌شود.
            </p>
            {error && (
              <p className="im-error" role="alert">
                {error}
              </p>
            )}
            <div className="im-dialog-actions">
              <button
                type="button"
                className="im-btn im-btn-outline"
                disabled={busy}
                onClick={() => setPending(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="im-btn im-btn-primary"
                disabled={busy}
                onClick={() => void apply()}
              >
                {busy ? "در حال ثبت..." : "تأیید تصمیم"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
