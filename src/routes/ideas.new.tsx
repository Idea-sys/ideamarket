import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { PageShell } from "@/components/im/Layout";
import { FormField } from "@/components/im/ui";
import { getCurrentUserFn } from "@/server/auth.functions";
import { getIdeaCategoriesFn } from "@/server/ideas.functions";

export const Route = createFileRoute("/ideas/new")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (!user || user.role === "admin") throw redirect({ to: "/login" });
    if (user.role === "business") throw redirect({ to: "/business" });
    return { currentUser: user };
  },
  loader: () => getIdeaCategoriesFn(),
  head: () => ({
    meta: [
      { title: "ثبت ایده جدید | ایده‌مارکت" },
      { name: "description", content: "ایده محصول خود را برای بررسی و انتشار ارسال کنید." },
    ],
  }),
  component: CreateIdea,
});

type Errors = Partial<
  Record<"title" | "description" | "categoryId" | "image" | "ownership", string>
>;

function CreateIdea() {
  const categories = Route.useLoaderData();
  const [form, setForm] = useState({ title: "", description: "", categoryId: "" });
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );

  function onFile(next?: File) {
    if (!next) {
      setFile(null);
      setImage(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
      setFile(null);
      setImage(null);
      setErrors((prev) => ({ ...prev, image: "فقط JPG، PNG یا WEBP مجاز است." }));
      return;
    }
    if (next.size > 2 * 1024 * 1024 || next.size === 0) {
      setFile(null);
      setImage(null);
      setErrors((prev) => ({ ...prev, image: "اندازه تصویر باید بین ۱ بایت و ۲ مگابایت باشد." }));
      return;
    }
    setFile(next);
    setImage(URL.createObjectURL(next));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.image;
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || submittedId) return;
    const nextErrors: Errors = {};
    if (form.title.trim().length < 5 || form.title.trim().length > 120)
      nextErrors.title = "عنوان باید بین ۵ تا ۱۲۰ کاراکتر باشد.";
    if (form.description.trim().length < 20 || form.description.trim().length > 10_000)
      nextErrors.description = "توضیحات باید بین ۲۰ تا ۱۰٬۰۰۰ کاراکتر باشد.";
    if (!categories.some((c) => c.id === form.categoryId))
      nextErrors.categoryId = "دسته‌بندی معتبری انتخاب کنید.";
    if (!file) nextErrors.image = "انتخاب تصویر محصول الزامی است.";
    if (!ownershipConfirmed) nextErrors.ownership = "برای ارسال ایده، مالکیت آن را تأیید کنید.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !file) return;
    setSaving(true);
    setSubmitError("");
    try {
      const payload = new FormData();
      payload.set("title", form.title);
      payload.set("description", form.description);
      payload.set("categoryId", form.categoryId);
      payload.set("image", file);
      payload.set("ownershipConfirmed", String(ownershipConfirmed));
      const response = await fetch("/api/idea-submissions", {
        method: "POST",
        body: payload,
        credentials: "same-origin",
      });
      const result = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !result.id) throw new Error(result.error || "ثبت ایده انجام نشد.");
      setSubmittedId(result.id);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "ثبت ایده انجام نشد؛ دوباره تلاش کنید.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title">ثبت ایده جدید</h1>
          <p className="im-section-sub">ایده شما پس از بررسی مدیر منتشر می‌شود.</p>
          <div className="im-grid im-grid-2" style={{ alignItems: "start" }}>
            <form className="im-card" noValidate onSubmit={submit}>
              <FormField id="idea-title" label="عنوان ایده" error={errors.title}>
                <input
                  id="idea-title"
                  className="im-input"
                  maxLength={120}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  disabled={saving || !!submittedId}
                />
              </FormField>
              <FormField id="idea-category" label="دسته‌بندی" error={errors.categoryId}>
                <select
                  id="idea-category"
                  className="im-select"
                  value={form.categoryId}
                  onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
                  disabled={saving || !!submittedId}
                >
                  <option value="">انتخاب کنید...</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </FormField>
              {categories.length === 0 && (
                <p className="im-small im-muted">
                  هنوز دسته‌بندی فعالی وجود ندارد؛ ابتدا Migration دسته‌بندی‌ها را اجرا کنید.
                </p>
              )}
              <FormField
                id="idea-description"
                label="توضیحات"
                error={errors.description}
                hint="مشکل، راه‌حل و مخاطب محصول را شرح دهید."
              >
                <textarea
                  id="idea-description"
                  className="im-textarea"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  disabled={saving || !!submittedId}
                />
              </FormField>
              <FormField
                id="idea-image"
                label="تصویر محصول"
                error={errors.image}
                hint="JPG، PNG یا WEBP — حداکثر ۲ مگابایت"
              >
                <input
                  id="idea-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="im-input"
                  onChange={(event) => onFile(event.target.files?.[0])}
                  disabled={saving || !!submittedId}
                />
              </FormField>
              <label className="im-ownership-choice">
                <input
                  type="checkbox"
                  checked={ownershipConfirmed}
                  onChange={(event) => setOwnershipConfirmed(event.target.checked)}
                  disabled={saving || !!submittedId}
                  required
                />
                <span>تأیید می‌کنم که مالک این ایده هستم و حق انتشار آن را دارم.</span>
              </label>
              {errors.ownership && (
                <p className="im-error" role="alert">
                  {errors.ownership}
                </p>
              )}
              <button
                type="submit"
                className="im-btn im-btn-primary im-btn-block"
                disabled={saving || !!submittedId || categories.length === 0 || !ownershipConfirmed}
              >
                {saving ? "در حال ثبت..." : submittedId ? "ایده ارسال شد" : "ارسال برای بررسی"}
              </button>
              {submitError && (
                <p role="alert" className="im-error" style={{ marginTop: "1rem" }}>
                  {submitError}
                </p>
              )}
              {submittedId && (
                <div className="im-alert im-alert-info" role="status" style={{ marginTop: "1rem" }}>
                  ایده شما ثبت شد و در انتظار بررسی مدیر است.{" "}
                  <Link to="/dashboard">مشاهده در داشبورد</Link>
                </div>
              )}
            </form>
            <div>
              <p className="im-label" style={{ marginBottom: ".5rem" }}>
                پیش‌نمایش
              </p>
              <article className="im-idea-card">
                {image ? (
                  <img src={image} alt="پیش‌نمایش تصویر" />
                ) : (
                  <div
                    className="im-empty"
                    style={{ aspectRatio: "4/3", background: "var(--muted)" }}
                  >
                    🖼 تصویر انتخاب نشده
                  </div>
                )}
                <div className="im-idea-card-body">
                  <span className="im-badge">
                    {categories.find((c) => c.id === form.categoryId)?.name ?? "دسته‌بندی"}
                  </span>
                  <strong>{form.title || "عنوان ایده شما"}</strong>
                  <p className="im-idea-card-desc">
                    {form.description || "توضیحات ایده اینجا نمایش داده می‌شود."}
                  </p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
