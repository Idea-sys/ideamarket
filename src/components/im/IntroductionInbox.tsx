import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { answerIntroductionFn, getReceivedIntroductionsFn } from "@/server/referrals.functions";
import { persianIdeaDate } from "@/lib/idea-format";

type Incoming = Awaited<ReturnType<typeof getReceivedIntroductionsFn>>;

export function IntroductionInbox({ initial }: { initial: Incoming }) {
  const queryClient = useQueryClient();
  const entries = useQuery({
    queryKey: ["received-introductions"],
    queryFn: getReceivedIntroductionsFn,
    initialData: initial,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function answer(inquiryId: string, decision: "accept" | "decline") {
    if (busy) return;
    setBusy(inquiryId);
    setError("");
    setMessage("");
    try {
      await answerIntroductionFn({ data: { inquiryId, decision } });
      await queryClient.invalidateQueries({ queryKey: ["received-introductions"] });
      setMessage(
        decision === "accept"
          ? "درخواست پذیرفته شد و راه ارتباطی انتخاب‌شده فقط برای آن کسب‌وکار قابل مشاهده است."
          : "درخواست رد شد.",
      );
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "تغییر وضعیت درخواست انجام نشد.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div id="introductions" className="im-card">
      <h2 className="im-card-title">درخواست‌های معرفی کسب‌وکارها</h2>
      <p className="im-muted im-small">
        انتخاب هر درخواست با شماست. تا قبل از پذیرش، ایمیل و شماره تماس شما ارسال نمی‌شود. ابتدا در
        بخش تنظیمات راه‌های ارتباطی روش موردنظر را انتخاب کنید.
      </p>
      {error && (
        <p className="im-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="im-alert" role="status">
          {message}
        </p>
      )}
      {entries.isError ? (
        <p className="im-error">خواندن درخواست‌های معرفی انجام نشد.</p>
      ) : !entries.data?.length ? (
        <p className="im-muted">درخواستی برای ایده‌های شما ثبت نشده است.</p>
      ) : (
        <div className="im-introduction-list">
          {entries.data.map((item) => (
            <article key={item.id} className="im-interest-card">
              <div className="im-toolbar">
                <strong>{item.title}</strong>
                <span className="im-badge">
                  {item.status === "pending"
                    ? "در انتظار تصمیم شما"
                    : item.status === "answered"
                      ? "پذیرفته‌شده"
                      : "ردشده / بسته"}
                </span>
              </div>
              <p className="im-small">
                <strong>کسب‌وکار:</strong> {item.businessName}
              </p>
              <p style={{ whiteSpace: "pre-wrap" }}>{item.message}</p>
              <p className="im-muted im-small">{persianIdeaDate(item.createdAt)}</p>
              {item.status === "pending" && (
                <div className="im-toolbar">
                  <button
                    type="button"
                    className="im-btn im-btn-primary im-btn-sm"
                    disabled={busy !== null}
                    onClick={() => void answer(item.id, "accept")}
                  >
                    تأیید و اشتراک‌گذاری راه ارتباطی
                  </button>
                  <button
                    type="button"
                    className="im-btn im-btn-outline im-btn-sm"
                    disabled={busy !== null}
                    onClick={() => void answer(item.id, "decline")}
                  >
                    رد درخواست
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
