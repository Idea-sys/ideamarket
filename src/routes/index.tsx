import { createFileRoute, Link } from "@tanstack/react-router";
import hero from "@/assets/hero.jpg";
import { PageShell } from "@/components/im/Layout";
import { IdeaCard } from "@/components/im/ui";
import {
  getIdeaCategoriesFn,
  getPublicIdeasFn,
  getHomeUserCountsFn,
  getIdeaCatalogAccessFn,
} from "@/server/ideas.functions";
import { getBusinessIdeaDirectoryFn } from "@/server/referrals.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ایده‌مارکت | از ایده تا محصول" },
      {
        name: "description",
        content:
          "ایده‌پردازان ایده‌هایشان را ثبت می‌کنند و کسب‌وکارها درخواست معرفی ارسال می‌کنند.",
      },
      { property: "og:title", content: "ایده‌مارکت | از ایده تا محصول" },
    ],
  }),
  loader: async () => {
    const [categories, counts, access] = await Promise.all([
      getIdeaCategoriesFn(),
      getHomeUserCountsFn(),
      getIdeaCatalogAccessFn(),
    ]);
    // Important: never fetch or render the featured section for anonymous visitors.
    const featured = access.allowed
      ? await getPublicIdeasFn({ data: { search: "", categoryId: null, sort: "popular", page: 1 } })
      : null;
    const businessFeatured =
      access.role === "business"
        ? await getBusinessIdeaDirectoryFn({
            data: { search: "", categoryId: null, sort: "popular", page: 1 },
          })
        : null;
    return { categories, counts, access, featured, businessFeatured };
  },
  component: Index,
});

const steps = [
  ["ایده را ثبت کنید", "با تأیید مالکیت، عنوان، توضیح و تصویر ایده خود را بارگذاری کنید."],
  ["بازخورد بگیرید", "پسندها و علاقه خرید مخاطبان در شاخص‌های واقعی نمایش داده می‌شوند."],
  ["درخواست معرفی بگیرید", "کسب‌وکارها ایده‌های تأییدشده را بررسی و درخواست ارسال می‌کنند."],
  ["ارتباط را تأیید کنید", "تنها پس از اجازه صاحب ایده، اطلاعات تماس انتخابی به کسب‌وکار می‌رسد."],
];

function Index() {
  const { categories, counts, access, featured, businessFeatured } = Route.useLoaderData();
  return (
    <PageShell>
      <section className="im-hero">
        <div className="im-container im-hero-grid">
          <div>
            <h1>ایده‌ات را به محصول واقعی تبدیل کن</h1>
            <p>
              ایده‌مارکت، پلی میان ایده‌پردازان و کسب‌وکارهاست. کسب‌وکارها ایده‌ها را از روی علاقه
              مخاطبان بررسی می‌کنند و با موافقت صاحب ایده برای همکاری معرفی می‌شوند.
            </p>
            <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
              {access.role === "guest" ? (
                <>
                  <Link to="/register" className="im-btn im-btn-accent">
                    عضویت در ایده‌مارکت
                  </Link>
                  <Link to="/login" className="im-btn im-btn-outline">
                    ورود به حساب
                  </Link>
                </>
              ) : access.role === "business" ? (
                <Link to="/business" className="im-btn im-btn-accent">
                  مشاهده شاخص علاقه مخاطبان
                </Link>
              ) : access.role === "individual" ? (
                <>
                  <Link to="/ideas" className="im-btn im-btn-accent">
                    کاوش ایده‌ها
                  </Link>
                  <Link to="/ideas/new" className="im-btn im-btn-outline">
                    ثبت ایده جدید
                  </Link>
                </>
              ) : (
                <Link to="/admin" className="im-btn im-btn-accent">
                  پنل مدیریت
                </Link>
              )}
            </div>
            <div className="im-hero-stats">
              <div>
                <strong>{counts.ideators.toLocaleString("fa-IR")}</strong>
                <span className="im-small">ایده‌پرداز</span>
              </div>
              <div>
                <strong>{counts.businesses.toLocaleString("fa-IR")}</strong>
                <span className="im-small">کسب‌وکار</span>
              </div>
            </div>
          </div>
          <img src={hero} alt="میز کار با نمونه‌های اولیه محصول" width={1200} height={912} />
        </div>
      </section>

      {access.role !== "guest" && (
        <section className="im-section">
          <div className="im-container">
            <div className="im-toolbar">
              <div>
                <h2 className="im-section-title">ایده‌های منتخب</h2>
                <p className="im-muted">ایده‌های تأییدشده براساس میزان علاقه مخاطبان</p>
              </div>
              <Link
                to={access.role === "business" ? "/business" : "/ideas"}
                className="im-btn im-btn-outline im-btn-sm"
              >
                {access.role === "business" ? "شاخص علاقه مخاطبان" : "مشاهده همه"}
              </Link>
            </div>
            {access.role === "business" ? (
              <div className="im-grid im-grid-4">
                {businessFeatured?.items.length ? (
                  businessFeatured.items.slice(0, 4).map((idea) => (
                    <article className="im-interest-card" key={idea.id}>
                      <span className="im-badge">{idea.category}</span>
                      <h3 className="im-card-title">{idea.title}</h3>
                      <p className="im-small im-muted">
                        ❤️ {idea.likes.toLocaleString("fa-IR")} پسند ·{" "}
                        {idea.interests.toLocaleString("fa-IR")} علاقه خرید
                      </p>
                      <Link
                        to="/business"
                        hash="discover"
                        className="im-btn im-btn-outline im-btn-sm"
                      >
                        درخواست ارتباط
                      </Link>
                    </article>
                  ))
                ) : (
                  <p className="im-muted">هنوز ایده تأییدشده‌ای منتشر نشده است.</p>
                )}
              </div>
            ) : (
              <div className="im-grid im-grid-4">
                {featured?.items.length ? (
                  featured.items.slice(0, 4).map((idea) => <IdeaCard key={idea.id} idea={idea} />)
                ) : (
                  <p className="im-muted">هنوز ایده تأییدشده‌ای منتشر نشده است.</p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <section className="im-section im-band">
        <div className="im-container">
          <h2 className="im-section-title">دسته‌بندی‌های محبوب</h2>
          <p className="im-section-sub">ایده‌ها را بر اساس حوزه مورد علاقه‌تان بررسی کنید.</p>
          <div className="im-grid im-grid-3">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={access.role === "business" ? "/business" : "/ideas"}
                className="im-cat-tile"
              >
                <span className="im-cat-icon" aria-hidden="true">
                  {category.icon}
                </span>
                <span>
                  <strong>{category.name}</strong>
                  <br />
                  <span className="im-small im-muted">
                    {access.allowed
                      ? `${category.count.toLocaleString("fa-IR")} ایده`
                      : "دسته‌بندی"}
                  </span>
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
              <li>ثبت ایده با تأیید مالکیت</li>
              <li>دریافت نظر و میزان علاقه خرید مخاطبان</li>
              <li>تصمیم‌گیری مستقل برای تأیید یا رد درخواست معرفی</li>
              <li>انتخاب ایمیل، شماره تماس یا هر دو برای معرفی‌های پذیرفته‌شده</li>
            </ul>
          </div>
          <div className="im-card">
            <h3 className="im-card-title">🏭 برای کسب‌وکارها</h3>
            <ul style={{ paddingInlineStart: "1.2rem" }}>
              <li>جستجوی عنوان ایده و فیلتر دسته‌بندی</li>
              <li>مرتب‌سازی بر اساس محبوب‌ترین و جدیدترین</li>
              <li>درخواست معرفی به صاحب ایده</li>
              <li>مشاهده راه ارتباطی فقط پس از موافقت ایده‌پرداز</li>
            </ul>
            <Link
              to="/register"
              className="im-btn im-btn-primary im-btn-sm"
              style={{ marginTop: "1rem" }}
            >
              عضویت کسب‌وکار
            </Link>
          </div>
        </div>
      </section>

      <section className="im-section im-band">
        <div className="im-container">
          <h2 className="im-section-title">ایده‌مارکت چطور کار می‌کند؟</h2>
          <p className="im-section-sub">در چهار قدم ساده</p>
          <div className="im-grid im-grid-4">
            {steps.map(([title, detail], index) => (
              <div key={title} className="im-card">
                <div className="im-step-num">{(index + 1).toLocaleString("fa-IR")}</div>
                <h3 className="im-card-title">{title}</h3>
                <p className="im-muted im-small">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
