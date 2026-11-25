import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/im/Layout";
import { CommentForm, CommentList, IdeaCard, InterestButton, LikeButton } from "@/components/im/ui";
import { categoryName, ideas, sampleComments } from "@/data/sample";

export const Route = createFileRoute("/ideas/$id")({
  loader: ({ params }) => {
    const idea = ideas.find((i) => i.id === Number(params.id));
    if (!idea) throw notFound();
    return { idea };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.idea.title} | ایده‌مارکت` },
          { name: "description", content: loaderData.idea.description },
          { property: "og:title", content: loaderData.idea.title },
          { property: "og:description", content: loaderData.idea.description },
        ]
      : [{ title: "ایده یافت نشد | ایده‌مارکت" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => (
    <PageShell>
      <div className="im-container im-section im-empty">
        <p>این ایده وجود ندارد.</p>
        <Link to="/ideas" className="im-btn im-btn-primary">
          بازگشت
        </Link>
      </div>
    </PageShell>
  ),
  component: IdeaView,
});

function IdeaView() {
  const { idea } = Route.useLoaderData();
  const [comments, setComments] = useState(sampleComments);
  const related = ideas
    .filter((i) => i.id !== idea.id && i.category_id === idea.category_id)
    .concat(ideas.filter((i) => i.id !== idea.id))
    .slice(0, 3);

  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <nav className="im-small im-muted" aria-label="مسیر">
            <Link to="/ideas">ایده‌ها</Link> / {categoryName(idea.category_id)}
          </nav>
          <div className="im-grid im-grid-2" style={{ marginTop: "1rem", alignItems: "start" }}>
            <div>
              <img
                src={idea.image_path}
                alt={idea.title}
                width={944}
                height={704}
                style={{ width: "100%", borderRadius: "var(--radius)" }}
              />
              <div className="im-grid im-grid-3" style={{ marginTop: ".75rem" }}>
                {[0, 1, 2].map((k) => (
                  <img
                    key={k}
                    src={idea.image_path}
                    alt=""
                    loading="lazy"
                    style={{ width: "100%", borderRadius: 8, opacity: k ? 0.7 : 1 }}
                  />
                ))}
              </div>
            </div>
            <div>
              <span className="im-badge">{categoryName(idea.category_id)}</span>
              <h1 className="im-section-title" style={{ marginTop: ".5rem" }}>
                {idea.title}
              </h1>
              <p className="im-small im-muted">منتشر شده در {idea.created_at}</p>
              <p style={{ marginBlock: "1rem" }}>
                {idea.description} این ایده با هدف حل یک نیاز روزمره طراحی شده و ایده‌پرداز به دنبال
                تولیدکننده‌ای برای ساخت نمونه اولیه است.
              </p>
              <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
                <LikeButton count={idea.likes} />
                <InterestButton count={idea.interests} />
              </div>
              <div
                className="im-card"
                style={{
                  marginTop: "1.5rem",
                  display: "flex",
                  gap: ".75rem",
                  alignItems: "center",
                }}
              >
                <div className="im-avatar">{idea.author[0]}</div>
                <div>
                  <strong>{idea.author}</strong>
                  <br />
                  <span className="im-small im-muted">ایده‌پرداز · ۴ ایده منتشر شده</span>
                </div>
              </div>
            </div>
          </div>

          <div className="im-card" style={{ marginTop: "2rem" }}>
            <h2 className="im-card-title">نظرات ({comments.length})</h2>
            <CommentForm
              onAdd={(text) =>
                setComments([
                  { id: Date.now(), author: "شما (نمایشی)", text, date: "همین الان" },
                  ...comments,
                ])
              }
            />
            <CommentList comments={comments} />
          </div>

          <h2 className="im-section-title" style={{ marginTop: "3rem" }}>
            ایده‌های مرتبط
          </h2>
          <div className="im-grid im-grid-3" style={{ marginTop: "1rem" }}>
            {related.map((i) => (
              <IdeaCard key={i.id} idea={i} />
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
