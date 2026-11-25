import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/im/Layout";
import { IdeaCard, StatusBadge } from "@/components/im/ui";
import { getIdeaDetailFn, getPublicIdeasFn } from "@/server/ideas.functions";
import { persianIdeaDate } from "@/lib/idea-format";

export const Route = createFileRoute("/ideas/$id")({
  loader: async ({ params }) => {
    if (!/^[1-9][0-9]{0,19}$/.test(params.id)) throw notFound();
    const idea = await getIdeaDetailFn({ data: { id: params.id } });
    if (!idea) throw notFound();
    const related = await getPublicIdeasFn({
      data: {
        search: "",
        categoryId: String(idea.category_id),
        sort: "newest",
        page: 1,
      },
    });
    return { idea, related: related.items.filter((item) => item.id !== idea.id).slice(0, 3) };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.idea.title} | ایده‌مارکت` },
          { name: "description", content: loaderData.idea.description.slice(0, 160) },
          ...(loaderData.idea.status === "approved"
            ? []
            : [{ name: "robots", content: "noindex" }]),
        ]
      : [{ title: "ایده یافت نشد | ایده‌مارکت" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <PageShell>
      <div className="im-container im-section im-empty">
        <p>این ایده وجود ندارد یا اجازه مشاهده آن را ندارید.</p>
        <Link to="/ideas" className="im-btn im-btn-primary">
          بازگشت
        </Link>
      </div>
    </PageShell>
  ),
  component: IdeaView,
});

function IdeaView() {
  const { idea, related } = Route.useLoaderData();
  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <nav className="im-small im-muted" aria-label="مسیر">
            <Link to="/ideas">ایده‌ها</Link> / {idea.category_name}
          </nav>
          <div className="im-grid im-grid-2" style={{ marginTop: "1rem", alignItems: "start" }}>
            <div>
              {idea.image_path ? (
                <img
                  src={idea.image_path}
                  alt={idea.title}
                  width={944}
                  height={704}
                  style={{ width: "100%", borderRadius: "var(--radius)" }}
                />
              ) : (
                <div className="im-empty" style={{ aspectRatio: "4/3" }}>
                  🖼 بدون تصویر
                </div>
              )}
            </div>
            <div>
              <span className="im-badge">{idea.category_name}</span>
              {idea.status !== "approved" && (
                <div style={{ marginTop: ".5rem" }}>
                  <StatusBadge status={idea.status} />
                </div>
              )}
              <h1 className="im-section-title" style={{ marginTop: ".5rem" }}>
                {idea.title}
              </h1>
              <p className="im-small im-muted">ثبت شده در {persianIdeaDate(idea.created_at)}</p>
              <p style={{ marginBlock: "1rem", whiteSpace: "pre-wrap" }}>{idea.description}</p>
              <div className="im-idea-stats">
                <span>❤ {idea.likes} پسند</span>
                <span>💬 {idea.comments} نظر</span>
                <span>🛒 {idea.interests} علاقه به خرید</span>
              </div>
              <p className="im-small im-muted" style={{ marginTop: ".75rem" }}>
                ثبت لایک، نظر و علاقه خرید در مرحله بعد فعال می‌شود.
              </p>
              <div
                className="im-card"
                style={{
                  marginTop: "1.5rem",
                  display: "flex",
                  gap: ".75rem",
                  alignItems: "center",
                }}
              >
                <div className="im-avatar">{idea.author.slice(0, 1)}</div>
                <div>
                  <strong>{idea.author}</strong>
                  <br />
                  <span className="im-small im-muted">ایده‌پرداز</span>
                </div>
              </div>
            </div>
          </div>
          <div className="im-card" style={{ marginTop: "2rem" }}>
            <h2 className="im-card-title">نظرات ({idea.comments})</h2>
            <p className="im-muted im-small">نمایش و ارسال نظر در فاز تعاملات فعال می‌شود.</p>
          </div>
          {related.length > 0 && (
            <>
              <h2 className="im-section-title" style={{ marginTop: "3rem" }}>
                ایده‌های مرتبط
              </h2>
              <div className="im-grid im-grid-3" style={{ marginTop: "1rem" }}>
                {related.map((item) => (
                  <IdeaCard key={item.id} idea={item} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </PageShell>
  );
}
