import { useState, type FormEvent } from "react";
import {
  REPORT_CATEGORIES,
  cleanReportDetails,
  type ReportCategory,
  type ReportTarget,
} from "@/lib/report-policy";
import { createReportFn } from "@/server/reports.functions";

type Target = { target: ReportTarget; id: string; title: string };

/** Report details are private to admins; no public mutation of the reported content. */
export function ReportDialog({ item, onClose }: { item: Target; onClose: () => void }) {
  const [category, setCategory] = useState<ReportCategory>("spam");
  const [detail, setDetail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || done) return;
    const cleaned = cleanReportDetails(detail);
    if (cleaned === null) {
      setError("توضیحات نباید بیش از ۵۰۰ کاراکتر یا شامل نویسه نامعتبر باشند.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (item.target === "idea") {
        await createReportFn({ data: { target: "idea", id: item.id, category, detail: cleaned } });
      } else {
        await createReportFn({
          data: { target: "comment", id: item.id, category, detail: cleaned },
        });
      }
      setDone(true);
    } catch {
      setError(
        "ثبت گزارش انجام نشد. شاید قبلاً گزارش داده‌اید، محدودیت روزانه فعال است یا محتوا دیگر عمومی نیست.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="im-dialog-backdrop"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="im-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="report-title" className="im-card-title">
          گزارش {item.target === "idea" ? "ایده" : "نظر"}
        </h2>
        <p className="im-muted im-small" style={{ overflowWrap: "anywhere" }}>
          {item.title}
        </p>
        {done ? (
          <>
            <p className="im-alert" role="status">
              گزارش شما دریافت شد و برای بررسی مدیر ثبت شده است.
            </p>
            <div className="im-dialog-actions">
              <button className="im-btn im-btn-primary" type="button" onClick={onClose}>
                بستن
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={(event) => void submit(event)}>
            <div className="im-field">
              <label className="im-label" htmlFor="report-reason">
                دلیل گزارش
              </label>
              <select
                id="report-reason"
                className="im-select"
                value={category}
                disabled={saving}
                onChange={(event) => setCategory(event.target.value as ReportCategory)}
                required
              >
                {REPORT_CATEGORIES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="im-field">
              <label className="im-label" htmlFor="report-detail">
                توضیحات تکمیلی (اختیاری؛ حداکثر ۵۰۰ کاراکتر)
              </label>
              <textarea
                id="report-detail"
                className="im-textarea"
                maxLength={500}
                value={detail}
                disabled={saving}
                onChange={(event) => setDetail(event.target.value)}
              />
              <span className="im-hint">گزارش برای عموم یا صاحب محتوا نمایش داده نمی‌شود.</span>
            </div>
            {error && (
              <p className="im-error" role="alert">
                {error}
              </p>
            )}
            <div className="im-dialog-actions">
              <button
                type="button"
                className="im-btn im-btn-outline"
                disabled={saving}
                onClick={onClose}
              >
                انصراف
              </button>
              <button type="submit" className="im-btn im-btn-primary" disabled={saving}>
                {saving ? "در حال ارسال..." : "ثبت گزارش"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
