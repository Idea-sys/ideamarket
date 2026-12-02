import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { ProfileAvatar } from "@/components/im/ProfileAvatar";
import { ContactPreferences } from "@/components/im/ContactPreferences";
import {
  CategoryFilter,
  EmptyState,
  ErrorState,
  FormField,
  Pagination,
  SearchBar,
} from "@/components/im/ui";
import { getCurrentUserFn, type SessionUser } from "@/server/auth.functions";
import { CURRENT_USER_QUERY_KEY } from "@/hooks/use-current-user";
import { getIdeaCategoriesFn } from "@/server/ideas.functions";
import { getBusinessSettingsFn, updateBusinessSettingsFn } from "@/server/profile-extras.functions";
import {
  getBusinessIdeaDirectoryFn,
  getSentIntroductionsFn,
  getMyContactSettingsFn,
  requestIntroductionFn,
} from "@/server/referrals.functions";
import { persianMembershipDate } from "@/lib/profile-format";
import { persianIdeaDate } from "@/lib/idea-format";

export const Route = createFileRoute("/business")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "business") throw redirect({ to: "/login" });
    return { currentUser: user };
  },
  loader: async () => {
    const [categories, ideas, sent, settings, contacts] = await Promise.all([
      getIdeaCategoriesFn(),
      getBusinessIdeaDirectoryFn({
        data: { search: "", categoryId: null, sort: "popular", page: 1 },
      }),
      getSentIntroductionsFn(),
      getBusinessSettingsFn(),
      getMyContactSettingsFn(),
    ]);
    return { categories, ideas, sent, settings, contacts };
  },
  head: () => ({
    meta: [
      { title: "داشبورد کسب‌وکار | ایده‌مارکت" },
      { name: "description", content: "شاخص علاقه مخاطبان و درخواست ارتباط با ایده‌پردازان." },
    ],
  }),
  component: BusinessDashboard,
});

const sidebar = [
  { label: "شاخص علاقه مخاطبان", href: "#discover", active: true },
  { label: "درخواست‌های معرفی", href: "#inquiries" },
  { label: "تنظیمات کسب‌وکار", href: "#settings" },
  { label: "راه‌های ارتباطی", href: "#contacts" },
];

function BusinessDashboard() {
  const { currentUser } = Route.useRouteContext();
  const {
    categories,
    ideas: initialIdeas,
    sent: initialSent,
    settings,
    contacts,
  } = Route.useLoaderData();
  const queryClient = useQueryClient();
  const [companyName, setCompanyName] = useState(currentUser.displayName);
  const [nameDraft, setNameDraft] = useState(currentUser.displayName);
  const [industry, setIndustry] = useState(settings.industry);
  const [website, setWebsite] = useState(settings.website);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | null>(null);
  const [sort, setSort] = useState<"popular" | "newest">("popular");
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["business-interest-directory", q, cat, sort, page],
    queryFn: () =>
      getBusinessIdeaDirectoryFn({
        data: { search: q, categoryId: cat ? String(cat) : null, sort, page },
      }),
    initialData: !q && !cat && sort === "popular" && page === 1 ? initialIdeas : undefined,
  });
  const sent = useQuery({
    queryKey: ["business-sent-introductions"],
    queryFn: getSentIntroductionsFn,
    initialData: initialSent,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [requestSuccess, setRequestSuccess] = useState("");
  const visibleIdeas = list.data?.items ?? [];
  const maxInterest = Math.max(1, ...visibleIdeas.map((idea) => idea.likes + idea.interests));
  const selectedIdea = visibleIdeas.find((idea) => idea.id === selectedId);

  async function sendRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || requesting) return;
    setRequesting(true);
    setRequestError("");
    setRequestSuccess("");
    try {
      await requestIntroductionFn({ data: { ideaId: selectedId, message: requestMessage } });
      await queryClient.invalidateQueries({ queryKey: ["business-sent-introductions"] });
      setSelectedId(null);
      setRequestMessage("");
      setRequestSuccess(
        "درخواست معرفی برای صاحب ایده ارسال شد. اطلاعات تماس فقط پس از تأیید او نمایش داده می‌شود.",
      );
    } catch (issue) {
      setRequestError(issue instanceof Error ? issue.message : "ثبت درخواست انجام نشد.");
    } finally {
      setRequesting(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError("");
    setSaveSuccess("");
    try {
      const saved = await updateBusinessSettingsFn({
        data: { displayName: nameDraft, industry, website },
      });
      setCompanyName(saved.displayName);
      queryClient.setQueryData<SessionUser | null>(CURRENT_USER_QUERY_KEY, (previous) =>
        previous ? { ...previous, displayName: saved.displayName } : previous,
      );
      await queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY });
      setSaveSuccess("تنظیمات کسب‌وکار ذخیره شد.");
    } catch (issue) {
      setSaveError(issue instanceof Error ? issue.message : "ذخیره تنظیمات انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title={companyName} items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className="im-card">
            <h1 className="im-card-title">پنل کسب‌وکار {companyName}</h1>
            <p className="im-small im-muted">
              عضو از {persianMembershipDate(currentUser.createdAt)} · ارتباط با ایده‌پردازان با
              درخواست معرفی و تأیید آن‌ها انجام می‌شود.
            </p>
            <p className="im-muted im-small">
              مدل درآمدی سامانه «حق معرفی» است؛ ثبت درخواست یا تأیید آن به‌تنهایی به معنای پرداخت
              وجه نیست.
            </p>
          </div>

          <section id="discover" className="im-card">
            <div className="im-toolbar">
              <div>
                <h2 className="im-card-title">شاخص علاقه مخاطبان</h2>
                <p className="im-muted im-small">
                  ایده‌های تأییدشده، همراه با آمار واقعی پسند و علاقه خرید
                </p>
              </div>
              <span className="im-badge">
                {(list.data?.total ?? 0).toLocaleString("fa-IR")} ایده
              </span>
            </div>
            <div className="im-toolbar" style={{ marginBlock: "1rem" }}>
              <div style={{ flex: "1 1 270px" }}>
                <SearchBar
                  value={q}
                  onChange={(value) => {
                    setQ(value);
                    setPage(1);
                  }}
                />
              </div>
              <div className="im-field" style={{ margin: 0 }}>
                <label htmlFor="business-sort" className="sr-only">
                  مرتب‌سازی
                </label>
                <select
                  id="business-sort"
                  className="im-select"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as "popular" | "newest");
                    setPage(1);
                  }}
                >
                  <option value="popular">محبوب‌ترین</option>
                  <option value="newest">جدیدترین</option>
                </select>
              </div>
            </div>
            <CategoryFilter
              items={categories}
              value={cat}
              onChange={(value) => {
                setCat(value);
                setPage(1);
              }}
            />
            {requestSuccess && (
              <p className="im-alert" role="status">
                {requestSuccess}
              </p>
            )}
            {list.isError ? (
              <ErrorState
                text="دریافت شاخص علاقه مخاطبان انجام نشد."
                onRetry={() => void list.refetch()}
              />
            ) : list.isPending ? (
              <p role="status" className="im-muted">
                در حال دریافت داده‌های واقعی...
              </p>
            ) : visibleIdeas.length ? (
              <div className="im-grid im-grid-2" style={{ marginTop: "1.25rem" }}>
                {visibleIdeas.map((idea) => {
                  const interest = idea.likes + idea.interests;
                  const alreadyRequested = sent.data?.some((entry) => entry.ideaId === idea.id);
                  return (
                    <article key={idea.id} className="im-interest-card">
                      <div className="im-toolbar">
                        <span className="im-badge">{idea.category}</span>
                        <span className="im-small im-muted">{persianIdeaDate(idea.createdAt)}</span>
                      </div>
                      <h3 className="im-card-title" style={{ marginTop: ".75rem" }}>
                        {idea.title}
                      </h3>
                      <div className="im-toolbar im-interest-numbers">
                        <span>❤️ {idea.likes.toLocaleString("fa-IR")} پسند</span>
                        <span>✦ {idea.interests.toLocaleString("fa-IR")} علاقه خرید</span>
                      </div>
                      <div
                        className="im-interest-meter"
                        role="meter"
                        aria-label={`شاخص محبوبیت ایده ${idea.title}`}
                        aria-valuemin={0}
                        aria-valuemax={maxInterest}
                        aria-valuenow={interest}
                      >
                        <span
                          style={{ width: `${Math.min(100, (interest / maxInterest) * 100)}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        className="im-btn im-btn-primary im-btn-sm"
                        disabled={Boolean(alreadyRequested)}
                        onClick={() => {
                          setSelectedId(idea.id);
                          setRequestMessage("");
                          setRequestError("");
                        }}
                      >
                        {alreadyRequested ? "درخواست قبلاً ثبت شده" : "درخواست ارتباط با صاحب ایده"}
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="ایده‌ای با این جستجو یافت نشد" />
            )}
            {list.data && list.data.totalPages > 1 && (
              <div style={{ marginTop: "1.25rem" }}>
                <Pagination page={page} total={list.data.totalPages} onChange={setPage} />
              </div>
            )}
          </section>

          <section id="inquiries" className="im-card">
            <h2 className="im-card-title">درخواست‌های معرفی من</h2>
            <p className="im-muted im-small">
              فقط درخواست پذیرفته‌شده اطلاعات تماس انتخابی ایده‌پرداز را نمایش می‌دهد.
            </p>
            {sent.isError ? (
              <ErrorState
                text="خواندن درخواست‌ها ناموفق بود."
                onRetry={() => void sent.refetch()}
              />
            ) : sent.data?.length ? (
              <div className="im-introduction-list">
                {sent.data.map((entry) => (
                  <article key={entry.id} className="im-interest-card">
                    <div className="im-toolbar">
                      <strong>{entry.title}</strong>
                      <span className="im-badge">
                        {entry.status === "pending"
                          ? "در انتظار تأیید"
                          : entry.status === "answered"
                            ? "تأییدشده"
                            : "ردشده / بسته"}
                      </span>
                    </div>
                    <p className="im-small im-muted">
                      ثبت شده در {persianIdeaDate(entry.createdAt)}
                    </p>
                    {entry.status === "answered" && entry.contact && (
                      <div className="im-alert" role="status">
                        <strong>راه ارتباطی تأییدشده:</strong>
                        {entry.contact.email && (
                          <p>
                            ایمیل:{" "}
                            <a href={`mailto:${entry.contact.email}`} dir="ltr">
                              {entry.contact.email}
                            </a>
                          </p>
                        )}
                        {entry.contact.phone && (
                          <p>
                            شماره:{" "}
                            <a href={`tel:${entry.contact.phone}`} dir="ltr">
                              {entry.contact.phone}
                            </a>
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="im-muted">هنوز درخواستی ارسال نکرده‌اید.</p>
            )}
          </section>

          <form id="settings" className="im-card" onSubmit={saveSettings}>
            <h2 className="im-card-title">تنظیمات حساب کسب‌وکار</h2>
            <ProfileAvatar user={currentUser} displayName={companyName} />
            <div className="im-grid im-grid-2">
              <FormField id="biz-name" label="نام شرکت">
                <input
                  id="biz-name"
                  className="im-input"
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  minLength={2}
                  maxLength={180}
                  required
                />
              </FormField>
              <FormField id="biz-industry" label="حوزه فعالیت">
                <input
                  id="biz-industry"
                  className="im-input"
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                  maxLength={160}
                />
              </FormField>
              <FormField id="biz-website" label="وب‌سایت">
                <input
                  id="biz-website"
                  className="im-input"
                  type="url"
                  dir="ltr"
                  value={website}
                  placeholder="https://example.com"
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </FormField>
              <FormField id="biz-email" label="ایمیل حساب">
                <input
                  id="biz-email"
                  className="im-input"
                  type="email"
                  dir="ltr"
                  value={currentUser.email}
                  readOnly
                />
              </FormField>
            </div>
            {saveError && (
              <p className="im-error" role="alert">
                {saveError}
              </p>
            )}
            {saveSuccess && (
              <p className="im-alert" role="status">
                {saveSuccess}
              </p>
            )}
            <button type="submit" className="im-btn im-btn-primary im-btn-sm" disabled={saving}>
              {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
            </button>
          </form>
          <div id="contacts">
            <ContactPreferences initial={contacts} business />
          </div>
        </div>
      </div>

      {selectedIdea && (
        <div
          className="im-dialog-backdrop"
          onClick={() => {
            if (!requesting) setSelectedId(null);
          }}
        >
          <div
            className="im-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="introduction-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <form onSubmit={sendRequest}>
              <h2 id="introduction-dialog-title" className="im-card-title">
                درخواست معرفی
              </h2>
              <p className="im-muted">{selectedIdea.title}</p>
              <div className="im-field">
                <label className="im-label" htmlFor="inquiry-message">
                  پیام به صاحب ایده
                </label>
                <textarea
                  id="inquiry-message"
                  className="im-textarea"
                  minLength={10}
                  maxLength={1000}
                  value={requestMessage}
                  onChange={(event) => setRequestMessage(event.target.value)}
                  required
                />
              </div>
              <p className="im-small im-muted">
                پس از تأیید صاحب ایده، اطلاعات تماس انتخابی او در بخش درخواست‌های من قابل مشاهده
                خواهد بود.
              </p>
              {requestError && (
                <p className="im-error" role="alert">
                  {requestError}
                </p>
              )}
              <div className="im-dialog-actions">
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  disabled={requesting}
                  onClick={() => setSelectedId(null)}
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="im-btn im-btn-primary"
                  disabled={requesting || requestMessage.trim().length < 10}
                >
                  {requesting ? "در حال ارسال..." : "ارسال درخواست"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
}
