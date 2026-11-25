import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { loginUserFn } from "@/server/auth.functions";
import { useState } from "react";
import { MainNav } from "@/components/im/Layout";
import { FormField } from "@/components/im/ui";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "ورود | ایده‌مارکت" },
      { name: "description", content: "ورود به حساب کاربری ایده‌مارکت." },
      { property: "og:title", content: "ورود | ایده‌مارکت" },
      { property: "og:description", content: "ورود به حساب کاربری." },
    ],
  }),
  component: Login,
});

function Login() {
  const [err, setErr] = useState<{ email?: string; password?: string }>({});
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <>
      <MainNav />
      <div className="im-auth">
        <form
          className="im-card"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const n: typeof err = {};
            if (!/^\S+@\S+\.\S+$/.test(String(f.get("email")))) n.email = "ایمیل معتبر وارد کنید.";
            if (String(f.get("password")).length < 8) n.password = "رمز عبور حداقل ۸ کاراکتر است.";
            setErr(n);
            setSubmitError("");
            if (Object.keys(n).length) return;
            setLoading(true);
            try {
              const { role } = await loginUserFn({
                data: {
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                  rememberMe: f.get("rememberMe") === "on",
                },
              });
              await navigate({
                to: role === "business" ? "/business" : role === "admin" ? "/admin" : "/dashboard",
              });
            } catch {
              setSubmitError("ورود ناموفق بود. ایمیل، رمز عبور و اتصال سرویس را بررسی کنید.");
            } finally {
              setLoading(false);
            }
          }}
        >
          <h1 className="im-section-title">ورود به حساب</h1>
          <p className="im-section-sub im-small">خوش برگشتید!</p>
          <FormField id="login-email" label="ایمیل" error={err.email}>
            <input
              id="login-email"
              name="email"
              type="email"
              dir="ltr"
              className="im-input"
              autoComplete="email"
            />
          </FormField>
          <FormField id="login-password" label="رمز عبور" error={err.password}>
            <input
              id="login-password"
              name="password"
              type="password"
              dir="ltr"
              className="im-input"
              autoComplete="current-password"
            />
          </FormField>
          <div className="im-toolbar" style={{ marginBottom: "1rem" }}>
            <label className="im-small">
              <input type="checkbox" name="rememberMe" /> مرا به خاطر بسپار
            </label>
            <Link to="/forgot-password" className="im-small">
              فراموشی رمز؟
            </Link>
          </div>
          <button className="im-btn im-btn-primary im-btn-block" type="submit" disabled={loading}>
            {loading ? "در حال ورود..." : "ورود"}
          </button>
          {submitError && (
            <div className="im-alert im-alert-warning" role="alert" style={{ marginTop: "1rem" }}>
              {submitError}
            </div>
          )}
          <p className="im-small im-muted" style={{ marginTop: "1rem", textAlign: "center" }}>
            حساب ندارید؟ <Link to="/register">ثبت‌نام کنید</Link>
          </p>
        </form>
      </div>
    </>
  );
}
