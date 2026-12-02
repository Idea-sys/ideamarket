import { useState, type FormEvent } from "react";
import { useCurrentUser } from "@/hooks/use-current-user";
import { saveMyContactSettingsFn, getMyContactSettingsFn } from "@/server/referrals.functions";

type Settings = Awaited<ReturnType<typeof getMyContactSettingsFn>>;

/** A channel choice is private until a creator actively approves an introduction. */
export function ContactPreferences({
  initial,
  business = false,
}: {
  initial: Settings;
  business?: boolean;
}) {
  const { data: session } = useCurrentUser();
  const [phone, setPhone] = useState(initial.phone);
  const [contactPreference, setContactPreference] = useState(initial.contactPreference);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveMyContactSettingsFn({ data: { phone, contactPreference } });
      setPhone(saved.phone);
      setContactPreference(saved.contactPreference);
      setMessage("روش ارتباطی شما ذخیره شد.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "ذخیره تنظیمات ارتباطی انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="im-card" onSubmit={submit}>
      <h2 className="im-card-title">تنظیمات راه‌های ارتباطی</h2>
      <p className="im-muted im-small">
        {business
          ? "شماره و روش ارتباطی شما در پروفایل خصوصی حساب نگهداری می‌شود و به صورت عمومی نمایش داده نمی‌شود."
          : "اطلاعات تماس خصوصی هستند. فقط پس از تأیید درخواست معرفی توسط صاحب ایده، روش انتخاب‌شده برای همان کسب‌وکار نمایش داده می‌شود."}
      </p>
      <div className="im-grid im-grid-2">
        <div className="im-field">
          <label htmlFor="contact-email" className="im-label">
            ایمیل حساب
          </label>
          <input
            id="contact-email"
            type="email"
            className="im-input"
            dir="ltr"
            value={session?.email ?? initial.email}
            readOnly
          />
        </div>
        <div className="im-field">
          <label htmlFor="contact-phone" className="im-label">
            شماره تماس
          </label>
          <input
            id="contact-phone"
            type="tel"
            className="im-input"
            dir="ltr"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={24}
            placeholder="09123456789"
          />
        </div>
      </div>
      <div className="im-field">
        <label htmlFor="contact-preference" className="im-label">
          روش ارتباط پس از تأیید معرفی
        </label>
        <select
          id="contact-preference"
          className="im-select"
          value={contactPreference}
          onChange={(event) =>
            setContactPreference(event.target.value as Settings["contactPreference"])
          }
        >
          <option value="none">هیچ‌کدام؛ فعلاً اطلاعاتم به اشتراک گذاشته نشود</option>
          <option value="email">فقط ایمیل</option>
          <option value="phone">فقط شماره تماس</option>
          <option value="both">ایمیل و شماره تماس</option>
        </select>
      </div>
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
      <button className="im-btn im-btn-primary im-btn-sm" type="submit" disabled={saving}>
        {saving ? "در حال ذخیره..." : "ذخیره راه‌های ارتباطی"}
      </button>
    </form>
  );
}
