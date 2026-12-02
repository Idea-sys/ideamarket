import { useQuery } from "@tanstack/react-query";
import { getAdminIntroductionsFn } from "@/server/referrals.functions";
import { persianIdeaDate } from "@/lib/idea-format";

export function AdminIntroductions() {
  const entries = useQuery({
    queryKey: ["admin-introductions"],
    queryFn: getAdminIntroductionsFn,
  });
  return (
    <section id="introductions" className="im-card">
      <h2 className="im-card-title">گزارش درخواست‌های معرفی</h2>
      <p className="im-small im-muted">
        این بخش وضعیت درخواست‌ها را از دیتابیس نشان می‌دهد. حق معرفی نیازمند تعرفه و تسویه واقعی
        است؛ هیچ مبلغ یا پرداختی به‌صورت خودکار ثبت نمی‌شود.
      </p>
      {entries.isError ? (
        <p className="im-error" role="alert">
          دریافت درخواست‌ها انجام نشد.
        </p>
      ) : entries.isPending ? (
        <p className="im-muted">در حال دریافت درخواست‌ها...</p>
      ) : !entries.data?.length ? (
        <p className="im-muted">درخواستی ثبت نشده است.</p>
      ) : (
        <div className="im-table-wrap">
          <table className="im-table">
            <thead>
              <tr>
                <th>ایده</th>
                <th>کسب‌وکار</th>
                <th>ایده‌پرداز</th>
                <th>وضعیت معرفی</th>
                <th>حسابداری حق معرفی</th>
                <th>تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {entries.data.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.title}</td>
                  <td>{entry.businessName}</td>
                  <td>{entry.creatorName}</td>
                  <td>
                    {entry.status === "pending"
                      ? "در انتظار"
                      : entry.status === "answered"
                        ? "تأییدشده"
                        : "رد یا بسته"}
                  </td>
                  <td>
                    {entry.status === "answered"
                      ? entry.feeStatus === "unbilled"
                        ? "بدون صورتحساب"
                        : entry.feeStatus === "invoiced"
                          ? "صورتحساب صادرشده"
                          : "تسویه ثبت‌شده"
                      : "—"}
                  </td>
                  <td>{persianIdeaDate(entry.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
