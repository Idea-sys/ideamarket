import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/im/Layout";
import { PlanCard } from "@/components/im/ui";
import { plans } from "@/data/sample";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "طرح‌های اشتراک کسب‌وکار | ایده‌مارکت" },
      { name: "description", content: "مقایسه طرح‌های رایگان، حرفه‌ای و سازمانی ایده‌مارکت." },
      { property: "og:title", content: "طرح‌های اشتراک | ایده‌مارکت" },
      { property: "og:description", content: "طرح مناسب کسب‌وکار خود را انتخاب کنید." },
    ],
  }),
  component: Pricing,
});

const rows: [string, string, string, string][] = [
  ["مشاهده ایده‌های عمومی", "✓", "✓", "✓"],
  ["ذخیره ایده", "۱۰", "نامحدود", "نامحدود"],
  ["آمار علاقه خرید", "پایه", "کامل", "کامل"],
  ["فیلتر پیشرفته", "—", "✓", "✓"],
  ["تماس مستقیم با ایده‌پرداز", "—", "✓", "✓"],
  ["خروجی Excel", "—", "—", "✓"],
  ["کاربران تیم", "۱", "۱", "تا ۱۰"],
];

function Pricing() {
  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title" style={{ textAlign: "center" }}>
            طرح مناسب کسب‌وکارتان را انتخاب کنید
          </h1>
          <p className="im-section-sub" style={{ textAlign: "center" }}>
            با اشتراک، ایده‌های پرطرفدار را زودتر ببینید و با داده واقعی مخاطب تصمیم بگیرید.
          </p>
          <div className="im-grid im-grid-3">
            {plans.map((p) => (
              <PlanCard key={p.key} plan={p} />
            ))}
          </div>

          <h2 className="im-section-title" style={{ marginTop: "3rem" }}>
            مقایسه امکانات
          </h2>
          <div className="im-card im-table-wrap" style={{ padding: 0, marginTop: "1rem" }}>
            <table className="im-table">
              <thead>
                <tr>
                  <th>امکان</th>
                  <th>رایگان</th>
                  <th>حرفه‌ای</th>
                  <th>سازمانی</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r[0]}>
                    {r.map((c, i) => (
                      <td key={i}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="im-grid im-grid-3" style={{ marginTop: "3rem" }}>
            <div className="im-card">
              <h3 className="im-card-title">📊 تصمیم داده‌محور</h3>
              <p className="im-muted im-small">
                پیش از سرمایه‌گذاری، میزان علاقه خرید واقعی را ببینید.
              </p>
            </div>
            <div className="im-card">
              <h3 className="im-card-title">⚡ کشف زودهنگام</h3>
              <p className="im-muted im-small">ایده‌های تازه را پیش از رقبا پیدا کنید.</p>
            </div>
            <div className="im-card">
              <h3 className="im-card-title">🤝 ارتباط مستقیم</h3>
              <p className="im-muted im-small">بدون واسطه با ایده‌پرداز گفتگو کنید.</p>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
