import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { registerUserFn } from "@/server/auth.functions";
import { useState } from "react";
import { MainNav } from "@/components/im/Layout";
import { FormField } from "@/components/im/ui";
import { validPhone } from "@/lib/contact-policy";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "ثبت‌نام | ایده‌مارکت" },
      { name: "description", content: "ساخت حساب ایده‌پرداز یا کسب‌وکار در ایده‌مارکت." },
      { property: "og:title", content: "ثبت‌نام | ایده‌مارکت" },
      { property: "og:description", content: "به ایده‌مارکت بپیوندید." },
    ],
  }),
  component: Register,
});

type E = Partial<Record<"name" | "email" | "phone" | "password" | "password_repeat", string>>;

function Register() {
  const [type, setType] = useState("individual");
  const [err, setErr] = useState<E>({});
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
            const n: E = {};
            if (String(f.get("name")).trim().length < 2) n.name = "نام را وارد کنید.";
            if (!/^\S+@\S+\.\S+$/.test(String(f.get("email")))) n.email = "ایمیل معتبر وارد کنید.";
            if (!validPhone(String(f.get("phone") ?? "")))
              n.phone = "شماره تماس باید ۹ تا ۱۵ رقم باشد.";
            if (String(f.get("password")).length < 8) n.password = "رمز عبور حداقل ۸ کاراکتر باشد.";
            if (f.get("password") !== f.get("password_repeat"))
              n.password_repeat = "تکرار رمز مطابقت ندارد.";
            setErr(n);
            setSubmitError("");
            if (Object.keys(n).length) return;
            setLoading(true);
            try {
              const { role } = await registerUserFn({
                data: {
                  name: String(f.get("name")),
                  email: String(f.get("email")),
                  phone: String(f.get("phone")),
                  password: String(f.get("password")),
                  role: type === "business" ? "business" : "individual",
                },
              });
              await navigate({ to: role === "business" ? "/business" : "/dashboard" });
            } catch {
              setSubmitError(
                "ثبت‌نام ناموفق بود؛ ایمیل تکراری یا اختلال در ارتباط با سرور ممکن است دلیل آن باشد.",
              );
            } finally {
              setLoading(false);
            }
          }}
        >
          <h1 className="im-section-title">ساخت حساب کاربری</h1>
          <p className="im-label" style={{ marginBlock: ".75rem .5rem" }}>
            نوع حساب
          </p>
          <div className="im-choice" role="radiogroup">
            <label>
              <input
                type="radio"
                name="account_type"
                value="individual"
                checked={type === "individual"}
                onChange={() => setType("individual")}
              />
              <span>💡 ایده‌پرداز</span>
            </label>
            <label>
              <input
                type="radio"
                name="account_type"
                value="business"
                checked={type === "business"}
                onChange={() => setType("business")}
              />
              <span>🏭 کسب‌وکار</span>
            </label>
          </div>
          <FormField
            id="reg-name"
            label={type === "business" ? "نام شرکت" : "نام و نام خانوادگی"}
            error={err.name}
          >
            <input id="reg-name" name="name" className="im-input" autoComplete="name" />
          </FormField>
          <FormField id="reg-email" label="ایمیل" error={err.email}>
            <input
              id="reg-email"
              name="email"
              type="email"
              dir="ltr"
              className="im-input"
              autoComplete="email"
            />
          </FormField>
          <FormField id="reg-phone" label="شماره تماس" error={err.phone}>
            <input
              id="reg-phone"
              name="phone"
              type="tel"
              dir="ltr"
              className="im-input"
              autoComplete="tel"
              placeholder="09123456789"
              required
            />
          </FormField>
          <FormField id="reg-password" label="رمز عبور" error={err.password}>
            <input
              id="reg-password"
              name="password"
              type="password"
              dir="ltr"
              className="im-input"
              autoComplete="new-password"
            />
          </FormField>
          <FormField id="reg-password2" label="تکرار رمز عبور" error={err.password_repeat}>
            <input
              id="reg-password2"
              name="password_repeat"
              type="password"
              dir="ltr"
              className="im-input"
              autoComplete="new-password"
            />
          </FormField>
          <button className="im-btn im-btn-primary im-btn-block" type="submit" disabled={loading}>
            {loading ? "در حال ثبت‌نام..." : "ثبت‌نام"}
          </button>
          {submitError && (
            <div className="im-alert im-alert-warning" role="alert" style={{ marginTop: "1rem" }}>
              {submitError}
            </div>
          )}
          <p className="im-small im-muted" style={{ marginTop: "1rem", textAlign: "center" }}>
            حساب دارید؟ <Link to="/login">وارد شوید</Link>
          </p>
        </form>
      </div>
    </>
  );
}
