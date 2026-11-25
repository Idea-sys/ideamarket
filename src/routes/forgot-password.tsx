import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MainNav } from "@/components/im/Layout";
import { FormField } from "@/components/im/ui";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "بازیابی رمز عبور | ایده‌مارکت" },
      { name: "description", content: "درخواست لینک بازیابی رمز عبور." },
      { property: "og:title", content: "بازیابی رمز عبور | ایده‌مارکت" },
      { property: "og:description", content: "بازیابی رمز عبور حساب." },
    ],
  }),
  component: Forgot,
});

function Forgot() {
  const [err, setErr] = useState<string>();
  const [sent, setSent] = useState(false);
  return (
    <>
      <MainNav />
      <div className="im-auth">
        <form
          className="im-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const v = String(new FormData(e.currentTarget).get("email"));
            if (!/^\S+@\S+\.\S+$/.test(v)) {
              setErr("ایمیل معتبر وارد کنید.");
              setSent(false);
            } else {
              setErr(undefined);
              setSent(true);
            }
          }}
        >
          <h1 className="im-section-title">بازیابی رمز عبور</h1>
          <p className="im-section-sub im-small">
            ایمیل حساب خود را وارد کنید تا لینک بازیابی ارسال شود.
          </p>
          <FormField id="fp-email" label="ایمیل" error={err}>
            <input id="fp-email" name="email" type="email" dir="ltr" className="im-input" />
          </FormField>
          <button className="im-btn im-btn-primary im-btn-block" type="submit">
            ارسال لینک بازیابی
          </button>
          {sent && (
            <div className="im-alert im-alert-info" role="status" style={{ marginTop: "1rem" }}>
              سرویس ایمیل هنوز فعال نشده است و هیچ پیامی ارسال نشد.
            </div>
          )}
          <p className="im-small" style={{ marginTop: "1rem", textAlign: "center" }}>
            <Link to="/login">بازگشت به ورود</Link>
          </p>
        </form>
      </div>
    </>
  );
}
