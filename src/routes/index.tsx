import { createFileRoute, Link } from "@tanstack/react-router";
import hero from "@/assets/hero.jpg";
import { PageShell } from "@/components/im/Layout";
import { IdeaCard } from "@/components/im/ui";
import { categories, ideas } from "@/data/sample";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ایده‌مارکت | از ایده تا محصول" },
      {
        name: "description",
        content:
          "ایده محصول خود را منتشر کنید، بازخورد بگیرید و کسب‌وکارهای علاقه‌مند را پیدا کنید.",
      },
      { property: "og:title", content: "ایده‌مارکت | از ایده تا محصول" },
      {
        property: "og:description",
        content: "پلتفرم اتصال ایده‌پردازان به کسب‌وکارها و تولیدکنندگان.",
      },
    ],
  }),
  component: Index,
});

const steps = [
  ["ایده را ثبت کنید", "عنوان، توضیح و تصویر محصول خود را بارگذاری کنید."],
  ["بازخورد بگیرید", "کاربران لایک می‌کنند، نظر می‌دهند و علاقه خرید ثبت می‌کنند."],
  ["دیده شوید", "کسب‌وکارها ایده‌های پرطرفدار را کشف می‌کنند."],
  ["همکاری کنید", "با تولیدکننده ارتباط بگیرید و ایده را به محصول تبدیل کنید."],
];

function Index() {
  return (
    <PageShell>
      <section className="im-hero">
        <div className="im-container im-hero-grid">
          <div>
            <h1>ایده‌ات را به محصول واقعی تبدیل کن</h1>
            <p>
              ایده‌مارکت جایی است که ایده‌پردازان خلاق، مفهوم محصول خود را منتشر می‌کنند و
              کسب‌وکارها با کمک بازخورد مخاطبان، محصول بعدی خود را انتخاب می‌کنند.
            </p>
            <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
              <Link to="/ideas" className="im-btn im-btn-accent">
                کاوش ایده‌ها
              </Link>
              <Link to="/ideas/new" className="im-btn im-btn-outline">
                ثبت ایده جدید
              </Link>
            </div>
            <div className="im-hero-stats">
              <div>
                <strong>۴۵۰+</strong>
                <span className="im-small">ایده فعال</span>
              </div>
              <div>
                <strong>۱۲۰</strong>
                <span className="im-small">کسب‌وکار</span>
              </div>
              <div>
                <strong>۸٬۳۰۰</strong>
                <span className="im-small">بازخورد</span>
              </div>
            </div>
          </div>
          <img src={hero} alt="میز کار با نمونه‌های اولیه محصول" width={1200} height={912} />
        </div>
      </section>

      <section className="im-section">
        <div className="im-container">
          <div className="im-toolbar">
            <div>
              <h2 className="im-section-title">ایده‌های منتخب</h2>
              <p className="im-muted">پربازخوردترین ایده‌های این هفته</p>
            </div>
            <Link to="/ideas" className="im-btn im-btn-outline im-btn-sm">
              مشاهده همه
            </Link>
          </div>
          <div className="im-grid im-grid-4">
            {ideas.slice(0, 4).map((i) => (
              <IdeaCard key={i.id} idea={i} />
            ))}
          </div>
        </div>
      </section>

      <section className="im-section im-band">
        <div className="im-container">
          <h2 className="im-section-title">دسته‌بندی‌های محبوب</h2>
          <p className="im-section-sub">ایده‌ها را بر اساس حوزه مورد علاقه‌تان مرور کنید.</p>
          <div className="im-grid im-grid-3">
            {categories.map((c) => (
              <Link key={c.id} to="/ideas" search={{ cat: c.id }} className="im-cat-tile">
                <span className="im-cat-icon" aria-hidden="true">
                  {c.icon}
                </span>
                <span>
                  <strong>{c.name}</strong>
                  <br />
                  <span className="im-small im-muted">{c.count} ایده</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="im-section">
        <div className="im-container im-grid im-grid-2">
          <div className="im-card">
            <h3 className="im-card-title">💡 برای ایده‌پردازان</h3>
            <ul style={{ paddingInlineStart: "1.2rem" }}>
              <li>انتشار رایگان ایده با تصویر و توضیحات</li>
              <li>سنجش واقعی میزان علاقه خرید مخاطبان</li>
              <li>دریافت نظر و پیشنهاد برای بهبود</li>
              <li>دیده شدن توسط تولیدکنندگان</li>
            </ul>
          </div>
          <div className="im-card">
            <h3 className="im-card-title">🏭 برای کسب‌وکارها</h3>
            <ul style={{ paddingInlineStart: "1.2rem" }}>
              <li>کشف ایده‌های تازه پیش از رقبا</li>
              <li>تصمیم‌گیری بر پایه داده بازخورد مخاطب</li>
              <li>فیلتر پیشرفته بر اساس دسته و محبوبیت</li>
              <li>ارتباط مستقیم با ایده‌پرداز</li>
            </ul>
            <Link
              to="/pricing"
              className="im-btn im-btn-primary im-btn-sm"
              style={{ marginTop: "1rem" }}
            >
              مشاهده طرح‌های اشتراک
            </Link>
          </div>
        </div>
      </section>

      <section className="im-section im-band">
        <div className="im-container">
          <h2 className="im-section-title">ایده‌مارکت چطور کار می‌کند؟</h2>
          <p className="im-section-sub">در چهار قدم ساده</p>
          <div className="im-grid im-grid-4">
            {steps.map(([t, d], i) => (
              <div key={t} className="im-card">
                <div className="im-step-num">{(i + 1).toLocaleString("fa-IR")}</div>
                <h3 className="im-card-title">{t}</h3>
                <p className="im-muted im-small">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
