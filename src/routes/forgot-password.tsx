import { createFileRoute, Link } from "@tanstack/react-router";
import { MainNav } from "@/components/im/Layout";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "بازیابی رمز عبور | ایده‌مارکت" },
      { name: "description", content: "اطلاعات وضعیت قابلیت بازیابی رمز عبور." },
    ],
  }),
  component: Forgot,
});

function Forgot() {
  return (
    <>
      <MainNav />
      <main className="im-auth">
        <section className="im-card" aria-labelledby="recovery-title">
          <h1 id="recovery-title" className="im-section-title">
            بازیابی رمز عبور
          </h1>
          <p className="im-alert im-alert-info" role="status">
            سرویس بازیابی رمز عبور با ایمیل هنوز راه‌اندازی نشده و در این نسخه هیچ لینک بازیابی
            ارسال نمی‌شود.
          </p>
          <p className="im-small im-muted" style={{ marginTop: "1rem" }}>
            تا زمان راه‌اندازی و تأیید سرویس ایمیل، لطفاً از واردکردن اطلاعات حساب در فرم‌های
            غیررسمی خودداری کنید.
          </p>
          <Link
            to="/login"
            className="im-btn im-btn-primary im-btn-block"
            style={{ marginTop: "1.25rem" }}
          >
            بازگشت به صفحه ورود
          </Link>
        </section>
      </main>
    </>
  );
}
