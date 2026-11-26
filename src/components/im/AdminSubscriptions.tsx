import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
  cancelAdminPendingSubscriptionFn,
  getAdminSubscriptionsFn,
} from "@/server/subscriptions.functions";
import { formatPlanMoney, statusText } from "@/lib/subscription-policy";
import { ErrorState } from "@/components/im/ui";
import { persianIdeaDate } from "@/lib/idea-format";

export function AdminSubscriptions() {
  const [status, setStatus] = useState<"all" | "pending" | "active" | "expired" | "cancelled">(
    "pending",
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const client = useQueryClient();
  const router = useRouter();
  const list = useQuery({
    queryKey: ["admin-subscriptions", status, search, page],
    queryFn: () => getAdminSubscriptionsFn({ data: { status, search, page } }),
  });

  async function cancel() {
    if (!pendingId || busy) return;
    if (reason.trim().length < 10 || reason.trim().length > 500) {
      setError("دلیل رد درخواست باید بین ۱۰ تا ۵۰۰ کاراکتر باشد.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await cancelAdminPendingSubscriptionFn({ data: { id: pendingId, reason: reason.trim() } });
      setPendingId(null);
      setReason("");
      setSuccess("درخواست لغو شد و رویداد مدیریتی ثبت شد.");
      await Promise.allSettled([
        client.invalidateQueries({ queryKey: ["admin-subscriptions"] }),
        router.invalidate(),
      ]);
    } catch {
      setError("لغو درخواست انجام نشد. شاید قبلاً وضعیت آن عوض شده است.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className="im-card-title">اشتراک‌ها و درخواست‌های کسب‌وکار</h2>
      <p className="im-muted im-small">
        درخواست پولی فقط در حالت انتظار ثبت می‌شود. فعال‌سازی دستی بدون تأیید پرداخت وجود ندارد؛
        مدیر می‌تواند درخواست نامعتبر را با ثبت دلیل لغو کند.
      </p>
      {success && (
        <p role="status" className="im-alert">
          {success}
        </p>
      )}
      {error && (
        <p role="alert" className="im-error">
          {error}
        </p>
      )}
      <div className="im-toolbar">
        <input
          className="im-input"
          placeholder="نام کسب‌وکار یا ایمیل"
          aria-label="جستجوی اشتراک"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <select
          className="im-select"
          aria-label="وضعیت اشتراک"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as typeof status);
            setPage(1);
          }}
        >
          <option value="pending">در انتظار پرداخت</option>
          <option value="active">فعال</option>
          <option value="expired">منقضی</option>
          <option value="cancelled">لغوشده</option>
          <option value="all">همه</option>
        </select>
      </div>
      {list.isError ? (
        <ErrorState text="دریافت اشتراک‌ها انجام نشد." onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <p className="im-muted" role="status">
          در حال بارگذاری اشتراک‌ها...
        </p>
      ) : list.data?.items.length ? (
        <div className="im-table-wrap">
          <table className="im-table">
            <thead>
              <tr>
                <th>کسب‌وکار</th>
                <th>طرح</th>
                <th>مبلغ پیشنهادی</th>
                <th>وضعیت</th>
                <th>تاریخ درخواست</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    {entry.businessName}
                    <p className="im-small im-muted" dir="ltr">
                      {entry.email}
                    </p>
                  </td>
                  <td>{entry.title}</td>
                  <td>{formatPlanMoney(entry.amount, entry.currency)}</td>
                  <td>
                    {statusText(entry.effectiveStatus)}
                    {entry.status === "active" &&
                      entry.code !== "trial-pro" &&
                      !entry.paymentVerified && (
                        <p className="im-error im-small">
                          پرداخت تأییدشده ندارد؛ دسترسی حرفه‌ای مسدود است.
                        </p>
                      )}
                  </td>
                  <td>{persianIdeaDate(entry.createdAt)}</td>
                  <td>
                    {entry.status === "pending" && (
                      <button
                        type="button"
                        className="im-btn im-btn-outline im-btn-sm"
                        onClick={() => {
                          setPendingId(entry.id);
                          setReason("");
                          setError("");
                        }}
                      >
                        رد درخواست
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="im-muted">درخواستی با این فیلتر وجود ندارد.</p>
      )}
      {!!list.data && list.data.totalPages > 1 && (
        <div className="im-toolbar">
          <button
            className="im-btn im-btn-outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            قبلی
          </button>
          صفحه {page} از {list.data.totalPages}
          <button
            className="im-btn im-btn-outline"
            disabled={page >= list.data.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            بعدی
          </button>
        </div>
      )}
      {pendingId && (
        <div className="im-dialog-backdrop" onClick={() => !busy && setPendingId(null)}>
          <div
            className="im-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="رد درخواست اشتراک"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="im-card-title">رد درخواست اشتراک #{pendingId}</h3>
            <label htmlFor="subscription-cancel-reason">دلیل (حداقل ۱۰ کاراکتر)</label>
            <textarea
              id="subscription-cancel-reason"
              className="im-textarea"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
            />
            <div className="im-dialog-actions">
              <button
                className="im-btn im-btn-outline"
                disabled={busy}
                onClick={() => setPendingId(null)}
              >
                بازگشت
              </button>
              <button
                className="im-btn im-btn-danger"
                disabled={busy}
                onClick={() => void cancel()}
              >
                تأیید رد درخواست
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
