import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  getCurrentUserFn,
  updateProfileNameFn,
  updateProfileEmailFn,
  type SessionUser,
} from "@/server/auth.functions";
import { CURRENT_USER_QUERY_KEY } from "@/hooks/use-current-user";
import { persianMembershipDate } from "@/lib/profile-format";
import { persianIdeaDate } from "@/lib/idea-format";
import { ProfileAvatar } from "@/components/im/ProfileAvatar";
import { ContactPreferences } from "@/components/im/ContactPreferences";
import { IntroductionInbox } from "@/components/im/IntroductionInbox";
import { getMyContactSettingsFn, getReceivedIntroductionsFn } from "@/server/referrals.functions";
import { getMyRecentActivityFn } from "@/server/profile-extras.functions";
import { PageShell, DashboardSidebar } from "@/components/im/Layout";
import { FormField, IdeaCard, StatusBadge } from "@/components/im/ui";
import { getMyIdeasFn, getSavedIdeasFn } from "@/server/ideas.functions";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async () => {
    const user = await getCurrentUserFn();
    if (user?.role !== "individual") throw redirect({ to: "/login" });
    return { currentUser: user };
  },
  loader: async () => {
    const [myIdeas, savedIdeas, activity, contacts, introductions] = await Promise.all([
      getMyIdeasFn(),
      getSavedIdeasFn(),
      getMyRecentActivityFn(),
      getMyContactSettingsFn(),
      getReceivedIntroductionsFn(),
    ]);
    return { myIdeas, savedIdeas, activity, contacts, introductions };
  },
  head: () => ({
    meta: [
      { title: "داشبورد ایده‌پرداز | ایده‌مارکت" },
      { name: "description", content: "مدیریت ایده‌ها، ایده‌های ذخیره‌شده و فعالیت‌های اخیر." },
      { property: "og:title", content: "داشبورد ایده‌پرداز | ایده‌مارکت" },
      { property: "og:description", content: "داشبورد کاربر ایده‌پرداز." },
    ],
  }),
  component: UserDashboard,
});

const sidebar = [
  { label: "پروفایل", href: "#profile", active: true },
  { label: "ایده‌های من", href: "#my-ideas" },
  { label: "ذخیره‌شده‌ها", href: "#saved" },
  { label: "فعالیت‌ها", href: "#activity" },
  { label: "درخواست‌های معرفی", href: "#introductions" },
  { label: "راه‌های ارتباطی", href: "#contacts" },
];

function UserDashboard() {
  const { currentUser } = Route.useRouteContext();
  const {
    myIdeas,
    savedIdeas: initialSaved,
    activity: initialActivity,
    contacts,
    introductions,
  } = Route.useLoaderData();
  const activity = useQuery({
    queryKey: ["my-recent-activity"],
    queryFn: getMyRecentActivityFn,
    initialData: initialActivity,
  });
  const savedIdeas = useQuery({
    queryKey: ["saved-ideas"],
    queryFn: getSavedIdeasFn,
    initialData: initialSaved,
  });
  const approved = myIdeas.filter((idea) => idea.status === "approved");
  const likes = myIdeas.reduce((count, idea) => count + idea.likes, 0);
  const interests = myIdeas.reduce((count, idea) => count + idea.interests, 0);
  const queryClient = useQueryClient();
  const [editedName, setEditedName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const displayName = editedName ?? currentUser.displayName;
  const visibleEmail = emailOverride ?? currentUser.email;

  function beginEditing() {
    setDraftName(displayName);
    setDraftEmail(visibleEmail);
    setCurrentPassword("");
    setSaveError("");
    setSaveSuccess("");
    setEditing(true);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError("");
    setSaveSuccess("");
    try {
      if (draftEmail.trim().toLowerCase() !== visibleEmail.toLowerCase()) {
        if (!currentPassword) throw new Error("برای تغییر ایمیل رمز فعلی را وارد کنید.");
        const changed = await updateProfileEmailFn({
          data: { email: draftEmail, currentPassword },
        });
        setEmailOverride(changed.email);
        queryClient.setQueryData<SessionUser | null>(CURRENT_USER_QUERY_KEY, (current) =>
          current ? { ...current, email: changed.email } : current,
        );
      }
      if (draftName.trim() !== displayName) {
        const changed = await updateProfileNameFn({ data: { displayName: draftName } });
        setEditedName(changed.displayName);
        queryClient.setQueryData<SessionUser | null>(CURRENT_USER_QUERY_KEY, (current) =>
          current ? { ...current, displayName: changed.displayName } : current,
        );
      }
      setEditing(false);
      setCurrentPassword("");
      setSaveSuccess(
        "تغییرات پروفایل ذخیره شد. در صورت تغییر ایمیل، وضعیت تأیید ایمیل دوباره تنظیم می‌شود.",
      );
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["my-recent-activity"] }),
      ]);
    } catch (issue) {
      setSaveError(issue instanceof Error ? issue.message : "ویرایش پروفایل انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell>
      <div className="im-container im-dash">
        <DashboardSidebar title="حساب من" items={sidebar} />
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div
            id="profile"
            className="im-card"
            style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}
          >
            <ProfileAvatar
              user={{ ...currentUser, email: visibleEmail }}
              displayName={displayName}
            />
            <div style={{ flex: 1 }}>
              <h1 className="im-card-title" style={{ margin: 0 }}>
                {displayName}
              </h1>
              <p className="im-small im-muted">
                ایده‌پرداز · عضو از {persianMembershipDate(currentUser.createdAt)} ·{" "}
                <span dir="ltr">{visibleEmail}</span>
              </p>
              {saveSuccess && (
                <p className="im-small" role="status">
                  {saveSuccess}
                </p>
              )}
            </div>
            <button
              type="button"
              className="im-btn im-btn-outline im-btn-sm"
              onClick={beginEditing}
            >
              ویرایش پروفایل
            </button>
          </div>
          <div className="im-grid im-grid-3">
            <div className="im-card">
              <p className="im-muted im-small">ایده‌های منتشر شده</p>
              <p className="im-stat">{approved.length.toLocaleString("fa-IR")}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">مجموع لایک‌ها</p>
              <p className="im-stat">{likes.toLocaleString("fa-IR")}</p>
            </div>
            <div className="im-card">
              <p className="im-muted im-small">علاقه خرید</p>
              <p className="im-stat">{interests.toLocaleString("fa-IR")}</p>
            </div>
          </div>
          <p className="im-small im-muted">
            آمار بر اساس ایده‌های ثبت‌شده همین حساب محاسبه شده است.
          </p>
          <div id="my-ideas" className="im-card">
            <div className="im-toolbar" style={{ marginBottom: ".5rem" }}>
              <h2 className="im-card-title" style={{ margin: 0 }}>
                ایده‌های من
              </h2>
              <Link to="/ideas/new" className="im-btn im-btn-primary im-btn-sm">
                + ایده جدید
              </Link>
            </div>
            <div className="im-table-wrap">
              <table className="im-table">
                <thead>
                  <tr>
                    <th>عنوان</th>
                    <th>وضعیت</th>
                    <th>لایک</th>
                    <th>علاقه خرید</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {myIdeas.length ? (
                    myIdeas.map((idea) => (
                      <tr key={idea.id}>
                        <td>{idea.title}</td>
                        <td>
                          <StatusBadge status={idea.status} />
                        </td>
                        <td>{idea.likes.toLocaleString("fa-IR")}</td>
                        <td>{idea.interests.toLocaleString("fa-IR")}</td>
                        <td>
                          <Link
                            to="/ideas/$id"
                            params={{ id: idea.id }}
                            className="im-btn im-btn-outline im-btn-sm"
                          >
                            مشاهده
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="im-muted">
                        هنوز ایده‌ای ثبت نکرده‌اید.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div id="saved">
            <h2 className="im-card-title">ایده‌های ذخیره‌شده</h2>
            {savedIdeas.isError ? (
              <p className="im-error" role="alert">
                دریافت ایده‌های ذخیره‌شده ناموفق بود.
              </p>
            ) : savedIdeas.data?.length ? (
              <div className="im-grid im-grid-3">
                {savedIdeas.data.map((idea) => (
                  <IdeaCard key={idea.id} idea={idea} />
                ))}
              </div>
            ) : (
              <div className="im-card im-muted">هنوز ایده‌ای ذخیره نکرده‌اید.</div>
            )}
          </div>
          <div id="activity" className="im-card">
            <h2 className="im-card-title">فعالیت‌های اخیر</h2>
            {activity.isError ? (
              <p className="im-error" role="alert">
                دریافت فعالیت‌ها انجام نشد.
              </p>
            ) : activity.data?.length ? (
              <ul className="im-activity-list">
                {activity.data.map((event, index) => (
                  <li key={`${event.kind}-${event.ideaId}-${event.createdAt}-${index}`}>
                    <span>
                      {(
                        {
                          idea: "ثبت ایده",
                          like: "پسندیدن ایده",
                          comment: "ثبت نظر",
                          saved: "ذخیره ایده",
                          interest: "اعلام علاقه",
                          report: "گزارش تخلف",
                        } as Record<string, string>
                      )[event.kind] ?? "فعالیت"}
                    </span>
                    <strong>{event.title}</strong>
                    <time className="im-small im-muted" dateTime={event.createdAt}>
                      {persianIdeaDate(event.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="im-muted im-small">هنوز فعالیتی در این حساب ثبت نشده است.</p>
            )}
          </div>
          <IntroductionInbox initial={introductions} />
          <div id="contacts">
            <ContactPreferences initial={contacts} />
          </div>
        </div>
      </div>
      {editing && (
        <div
          className="im-dialog-backdrop"
          onClick={() => {
            if (!saving) setEditing(false);
          }}
        >
          <div
            className="im-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-edit-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape" && !saving) setEditing(false);
            }}
          >
            <form onSubmit={saveProfile}>
              <h2 id="profile-edit-title" className="im-card-title">
                ویرایش پروفایل
              </h2>
              <FormField id="profile-display-name" label="نام و نام خانوادگی">
                <input
                  id="profile-display-name"
                  className="im-input"
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  minLength={2}
                  maxLength={120}
                  required
                  autoFocus
                  autoComplete="name"
                  disabled={saving}
                />
              </FormField>
              <FormField id="profile-email" label="ایمیل حساب">
                <input
                  id="profile-email"
                  className="im-input"
                  value={draftEmail}
                  dir="ltr"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  disabled={saving}
                  onChange={(event) => setDraftEmail(event.target.value)}
                />
              </FormField>
              {draftEmail.trim().toLowerCase() !== visibleEmail.toLowerCase() && (
                <FormField id="profile-password" label="رمز عبور فعلی برای تغییر ایمیل">
                  <input
                    id="profile-password"
                    className="im-input"
                    type="password"
                    autoComplete="current-password"
                    minLength={1}
                    maxLength={256}
                    required
                    disabled={saving}
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                  />
                </FormField>
              )}
              {saveError && (
                <p className="im-error" role="alert">
                  {saveError}
                </p>
              )}
              <div className="im-dialog-actions">
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  disabled={saving}
                  onClick={() => setEditing(false)}
                >
                  انصراف
                </button>
                <button type="submit" className="im-btn im-btn-primary" disabled={saving}>
                  {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
}
