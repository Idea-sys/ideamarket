// Shared IdeaMarket navigation and footer.
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { logoutUserFn } from "@/server/auth.functions";
import { useCurrentUser } from "@/hooks/use-current-user";

const navItems = [
  { to: "/", label: "خانه" },
  { to: "/ideas", label: "کاوش ایده‌ها" },
  { to: "/ideas/new", label: "ثبت ایده" },
] as const;

export function MainNav() {
  const [open, setOpen] = useState(false);
  const { data: user, isPending } = useCurrentUser();
  return (
    <header className="im-navbar">
      <div className="im-container im-navbar-inner">
        <Link to="/" className="im-logo">
          <span className="im-logo-mark" aria-hidden="true">
            💡
          </span>{" "}
          ایده‌مارکت
        </Link>
        <button
          className="im-btn im-btn-ghost im-nav-toggle"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen((current) => !current)}
        >
          ☰ <span className="sr-only">منو</span>
        </button>
        <div id="main-menu" className={`im-nav-collapse${open ? " open" : ""}`}>
          <nav aria-label="منوی اصلی">
            <ul className="im-nav-links">
              {navItems
                .filter((item) =>
                  isPending || user?.role === "business"
                    ? item.to === "/"
                    : user?.role === "admin"
                      ? item.to !== "/ideas/new"
                      : true,
                )
                .map((n) => (
                  <li key={n.to}>
                    <Link
                      onClick={() => setOpen(false)}
                      to={n.to}
                      activeProps={{ className: "active", "aria-current": "page" as const }}
                      activeOptions={{ exact: true }}
                    >
                      {n.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>
          <div className="im-nav-actions">
            {user ? (
              <>
                <span className="im-small im-muted im-nav-user-name" title={user.displayName}>
                  {user.displayName}
                </span>
                <Link
                  onClick={() => setOpen(false)}
                  to={
                    user.role === "admin"
                      ? "/admin"
                      : user.role === "business"
                        ? "/business"
                        : "/dashboard"
                  }
                  className="im-btn im-btn-outline im-btn-sm"
                >
                  داشبورد
                </Link>
                <button
                  className="im-btn im-btn-primary im-btn-sm"
                  onClick={async () => {
                    try {
                      await logoutUserFn();
                      window.location.assign("/");
                    } catch {
                      window.alert("خروج انجام نشد؛ دوباره تلاش کنید.");
                    }
                  }}
                >
                  خروج
                </button>
              </>
            ) : isPending ? (
              <span className="im-small im-muted" role="status">
                در حال بررسی حساب...
              </span>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="im-btn im-btn-outline im-btn-sm"
                >
                  ورود
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="im-btn im-btn-primary im-btn-sm"
                >
                  ثبت‌نام
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const { data: user, isPending } = useCurrentUser();
  const isBusiness = isPending || user?.role === "business";
  return (
    <footer className="im-footer">
      <div className="im-container im-grid im-grid-4">
        <div>
          <h4>ایده‌مارکت</h4>
          <p className="im-small">
            پلی میان ایده‌پردازان خلاق و کسب‌وکارهایی که به دنبال محصول بعدی هستند.
          </p>
        </div>
        <div>
          <h4>پلتفرم</h4>
          <ul>
            <li>
              <Link to="/">خانه</Link>
            </li>
            {!isBusiness && (
              <li>
                <Link to="/ideas">کاوش ایده‌ها</Link>
              </li>
            )}
            {!isBusiness && user?.role !== "admin" && (
              <li>
                <Link to="/ideas/new">ثبت ایده</Link>
              </li>
            )}
          </ul>
        </div>
        <div>
          <h4>حساب کاربری</h4>
          <ul>
            {!isBusiness && (
              <li>
                <Link to="/dashboard">داشبورد ایده‌پرداز</Link>
              </li>
            )}
            {(isBusiness || !user) && (
              <li>
                <Link to="/business">داشبورد کسب‌وکار</Link>
              </li>
            )}
          </ul>
        </div>
        <div>
          <h4>درباره این نسخه</h4>
          <p className="im-small">
            این سامانه نسخه آزمایشی دانشگاهی است. معرفی کسب‌وکار با درخواست و تأیید صاحب ایده انجام
            می‌شود؛ پرداخت حق معرفی هنوز درون سامانه فعال نیست.
          </p>
        </div>
      </div>
      <div className="im-container im-footer-bottom">© ۱۴۰۵ ایده‌مارکت — پروژه دانشگاهی</div>
    </footer>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main-content" className="im-skip-link">
        پرش به محتوای اصلی
      </a>
      <MainNav />
      <main id="main-content">{children}</main>
      <Footer />
    </>
  );
}

export function DashboardSidebar({
  items,
  title,
}: {
  items: { label: string; href: string; active?: boolean }[];
  title: string;
}) {
  return (
    <aside className="im-sidebar" aria-label={title}>
      <p className="im-label" style={{ padding: ".5rem .75rem" }}>
        {title}
      </p>
      <ul>
        {items.map((i) => (
          <li key={i.label}>
            <a href={i.href} className={i.active ? "active" : undefined}>
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
