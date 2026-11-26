import { Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CommentForm,
  CommentList,
  ErrorState,
  InterestButton,
  LikeButton,
} from "@/components/im/ui";
import type { IdeaSummary } from "@/server/ideas.functions";
import {
  addIdeaCommentFn,
  getIdeaCommentsFn,
  getIdeaInteractionFn,
  setIdeaReactionFn,
} from "@/server/idea-interactions.functions";
import type { ReactionKind } from "@/lib/interaction-policy";
import { persianIdeaDate } from "@/lib/idea-format";
import { ReportDialog } from "@/components/im/ReportDialog";
import type { ReportTarget } from "@/lib/report-policy";

export function IdeaInteractions({ idea }: { idea: IdeaSummary }) {
  const client = useQueryClient();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<ReactionKind | null>(null);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [reportItem, setReportItem] = useState<{
    target: ReportTarget;
    id: string;
    title: string;
  } | null>(null);

  const social = useQuery({
    queryKey: ["idea-interaction", idea.id],
    queryFn: () => getIdeaInteractionFn({ data: { ideaId: idea.id } }),
  });
  const comments = useQuery({
    queryKey: ["idea-comments", idea.id, page],
    queryFn: () => getIdeaCommentsFn({ data: { ideaId: idea.id, page } }),
  });
  const state = social.data;

  async function refreshRelated() {
    // A navigation/cache-refresh error must not be presented as a failed database write.
    await Promise.allSettled([
      client.invalidateQueries({ queryKey: ["approved-ideas"] }),
      client.invalidateQueries({ queryKey: ["business-approved-ideas"] }),
      client.invalidateQueries({ queryKey: ["saved-ideas"] }),
      router.invalidate(),
    ]);
  }

  async function change(kind: ReactionKind, active: boolean) {
    if (busy || !state?.canReact) return;
    setBusy(kind);
    setMessage("");
    setSuccess("");
    try {
      const next = await setIdeaReactionFn({ data: { ideaId: idea.id, kind, active } });
      client.setQueryData(["idea-interaction", idea.id], next);
      await refreshRelated();
      setSuccess(
        kind === "interest" && active
          ? "علاقه شما ثبت شد؛ این اقدام به معنی خرید یا پرداخت نیست."
          : "تغییرات با موفقیت ذخیره شد.",
      );
    } catch {
      setMessage("ذخیره این تغییر انجام نشد. وضعیت حساب و دسترسی به ایده را بررسی کنید.");
      await social.refetch();
    } finally {
      setBusy(null);
    }
  }

  async function addComment(body: string): Promise<boolean> {
    setMessage("");
    setSuccess("");
    try {
      await addIdeaCommentFn({ data: { ideaId: idea.id, body } });
      setPage(1);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["idea-comments", idea.id] }),
        client.invalidateQueries({ queryKey: ["idea-interaction", idea.id] }),
      ]);
      await refreshRelated();
      setSuccess("نظر شما ثبت شد.");
      return true;
    } catch {
      setMessage("ثبت نظر انجام نشد. متن نظر را بررسی کنید یا کمی بعد دوباره تلاش کنید.");
      return false;
    }
  }

  return (
    <>
      <div className="im-idea-stats" aria-live="polite">
        <span>❤ {(state?.likes ?? idea.likes).toLocaleString("fa-IR")} پسند</span>
        <span>💬 {(state?.comments ?? idea.comments).toLocaleString("fa-IR")} نظر</span>
        <span>🛒 {(state?.interests ?? idea.interests).toLocaleString("fa-IR")} علاقه به خرید</span>
      </div>
      {social.isError && (
        <ErrorState text="وضعیت تعاملات دریافت نشد." onRetry={() => void social.refetch()} />
      )}
      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", marginTop: "1rem" }}>
        <LikeButton
          count={state?.likes ?? idea.likes}
          active={state?.liked ?? false}
          disabled={!state?.canReact || busy !== null}
          onToggle={() => void change("like", !state?.liked)}
        />
        <button
          type="button"
          className="im-btn im-btn-outline"
          aria-pressed={state?.saved ?? false}
          disabled={!state?.canReact || busy !== null}
          onClick={() => void change("save", !state?.saved)}
        >
          🔖 {state?.saved ? "ذخیره شده" : "ذخیره ایده"}
        </button>
        <InterestButton
          count={state?.interests ?? idea.interests}
          active={state?.interested ?? false}
          disabled={!state?.canReact || busy !== null}
          onToggle={() => void change("interest", !state?.interested)}
        />
      </div>
      {state?.canReact && (
        <button
          type="button"
          className="im-btn im-btn-outline im-btn-sm"
          style={{ marginTop: ".75rem" }}
          onClick={() => setReportItem({ target: "idea", id: idea.id, title: idea.title })}
        >
          ⚑ گزارش تخلف ایده
        </button>
      )}
      {!state?.signedIn && !social.isPending && (
        <p className="im-small im-muted" style={{ marginTop: ".75rem" }}>
          برای پسندیدن، ذخیره، ثبت علاقه و ارسال نظر <Link to="/login">وارد حساب شوید</Link>.
        </p>
      )}
      {state?.signedIn && !state.canReact && (
        <p className="im-small im-muted" style={{ marginTop: ".75rem" }}>
          ثبت پسند، ذخیره و علاقه به خرید برای ایده خودتان یا حساب مدیر مجاز نیست.
        </p>
      )}
      <p className="im-small im-muted" style={{ marginTop: ".75rem" }}>
        اعلام علاقه به خرید یا تجاری‌سازی صرفاً نشان‌دهنده علاقه‌مندی است و پرداخت یا قرارداد محسوب
        نمی‌شود.
      </p>
      {message && (
        <p className="im-error" role="alert">
          {message}
        </p>
      )}
      {success && (
        <p className="im-small" role="status">
          {success}
        </p>
      )}

      <section className="im-card" style={{ marginTop: "2rem" }} aria-label="نظرات کاربران">
        <h2 className="im-card-title">
          نظرات (
          {(comments.data?.total ?? state?.comments ?? idea.comments).toLocaleString("fa-IR")})
        </h2>
        {comments.isError ? (
          <ErrorState text="دریافت نظرات ناموفق بود." onRetry={() => void comments.refetch()} />
        ) : comments.isPending ? (
          <p className="im-muted im-small">در حال دریافت نظرات...</p>
        ) : (
          <CommentList
            comments={(comments.data?.items ?? []).map((item) => ({
              id: item.id,
              author: item.author,
              text: item.text,
              date: persianIdeaDate(item.createdAt),
              canReport: item.canReport,
            }))}
            onReport={
              state?.canComment
                ? (id, author) => setReportItem({ target: "comment", id, title: `نظر ${author}` })
                : undefined
            }
          />
        )}
        {!!comments.data && comments.data.totalPages > 1 && (
          <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginTop: "1rem" }}>
            <button
              type="button"
              className="im-btn im-btn-outline im-btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              جدیدتر
            </button>
            <span className="im-small im-muted">
              صفحه {page.toLocaleString("fa-IR")} از{" "}
              {comments.data.totalPages.toLocaleString("fa-IR")}
            </span>
            <button
              type="button"
              className="im-btn im-btn-outline im-btn-sm"
              disabled={page >= comments.data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              قدیمی‌تر
            </button>
          </div>
        )}
        <div style={{ marginTop: "1.5rem" }}>
          {state?.canComment ? (
            <CommentForm onAdd={addComment} />
          ) : (
            <p className="im-small im-muted">برای ارسال نظر با حساب شخصی یا کسب‌وکار وارد شوید.</p>
          )}
        </div>
      </section>
      {reportItem && (
        <ReportDialog
          key={`${reportItem.target}:${reportItem.id}`}
          item={reportItem}
          onClose={() => setReportItem(null)}
        />
      )}
    </>
  );
}
