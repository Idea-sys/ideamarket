import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/im/Layout";
import { FormField } from "@/components/im/ui";
import { categories, categoryName } from "@/data/sample";

export const Route = createFileRoute("/ideas/new")({
  head: () => ({
    meta: [
      { title: "ثبت ایده جدید | ایده‌مارکت" },
      { name: "description", content: "ایده محصول خود را با عنوان، توضیح و تصویر ثبت کنید." },
      { property: "og:title", content: "ثبت ایده جدید | ایده‌مارکت" },
      { property: "og:description", content: "ایده خود را منتشر کنید." },
    ],
  }),
  component: CreateIdea,
});

type Errors = { [K in "title" | "description" | "category_id" | "image"]?: string | undefined };

function CreateIdea() {
  const [form, setForm] = useState({ title: "", description: "", category_id: "" });
  const [image, setImage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);

  // Client checks for UX only — server-side validation must be added before any submission is saved.
  const validate = () => {
    const e: Errors = {};
    if (form.title.trim().length < 5) e.title = "عنوان باید حداقل ۵ کاراکتر باشد.";
    if (form.description.trim().length < 20) e.description = "توضیحات باید حداقل ۲۰ کاراکتر باشد.";
    if (!form.category_id) e.category_id = "لطفاً یک دسته‌بندی انتخاب کنید.";
    if (!image) e.image = "تصویر محصول الزامی است.";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const onFile = (f?: File) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type))
      return setErrors({ ...errors, image: "فقط JPG، PNG یا WEBP مجاز است." });
    if (f.size > 2 * 1024 * 1024)
      return setErrors({ ...errors, image: "حجم تصویر نباید بیش از ۲ مگابایت باشد." });
    setErrors({ ...errors, image: undefined });
    setImage(URL.createObjectURL(f));
  };

  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title">ثبت ایده جدید</h1>
          <p className="im-section-sub">ایده شما پس از بررسی مدیر منتشر می‌شود.</p>
          <div className="im-grid im-grid-2" style={{ alignItems: "start" }}>
            <form
              className="im-card"
              noValidate
              encType="multipart/form-data"
              onSubmit={(e) => {
                e.preventDefault();
                setSubmitted(validate());
              }}
            >
              <FormField id="idea-title" label="عنوان ایده" error={errors.title}>
                <input
                  id="idea-title"
                  name="Idea[title]"
                  className="im-input"
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </FormField>
              <FormField id="idea-category" label="دسته‌بندی" error={errors.category_id}>
                <select
                  id="idea-category"
                  name="Idea[category_id]"
                  className="im-select"
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">انتخاب کنید...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                id="idea-description"
                label="توضیحات"
                error={errors.description}
                hint="مشکل، راه‌حل و مخاطب محصول را شرح دهید."
              >
                <textarea
                  id="idea-description"
                  name="Idea[description]"
                  className="im-textarea"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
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
                  name="Idea[imageFile]"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="im-input"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </FormField>
              <button type="submit" className="im-btn im-btn-primary im-btn-block">
                ارسال برای بررسی
              </button>
              {submitted && (
                <div className="im-alert im-alert-info" role="status" style={{ marginTop: "1rem" }}>
                  فرم معتبر است. اتصال فرم به سرور هنوز تکمیل نشده است؛ این اطلاعات فعلاً ذخیره نشد.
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
                    {form.category_id ? categoryName(Number(form.category_id)) : "دسته‌بندی"}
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
