import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageShell } from "@/components/im/Layout";
import { CategoryFilter, EmptyState, IdeaCard, Pagination, SearchBar } from "@/components/im/ui";
import { ideas } from "@/data/sample";

export const Route = createFileRoute("/ideas/")({
  validateSearch: (s: Record<string, unknown>): { cat?: number } =>
    s["cat"] ? { cat: Number(s["cat"]) } : {},
  head: () => ({
    meta: [
      { title: "کاوش ایده‌ها | ایده‌مارکت" },
      { name: "description", content: "جستجو و فیلتر ایده‌های محصول بر اساس دسته‌بندی و محبوبیت." },
      { property: "og:title", content: "کاوش ایده‌ها | ایده‌مارکت" },
      { property: "og:description", content: "ایده‌های محصول تازه را کشف کنید." },
    ],
  }),
  component: Explore,
});

const PAGE_SIZE = 6; // Yii2: 'pagination' => ['pageSize' => 6]

function Explore() {
  const { cat } = Route.useSearch();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<number | null>(cat ?? null);
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const list = useMemo(() => {
    let r = ideas
      .filter((i) => i.status === "approved" || true)
      .filter((i) => (category ? i.category_id === category : true))
      .filter((i) => (q ? i.title.includes(q) || i.description.includes(q) : true));
    r =
      sort === "popular"
        ? [...r].sort((a, b) => b.likes - a.likes)
        : [...r].sort((a, b) => b.id - a.id);
    return r;
  }, [q, category, sort]);
  const total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title">کاوش ایده‌ها</h1>
          <p className="im-section-sub">{list.length} ایده یافت شد</p>
          <div className="im-toolbar">
            <div style={{ flex: "1 1 320px" }}>
              <SearchBar
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="im-field" style={{ margin: 0 }}>
              <label htmlFor="sort" className="sr-only">
                مرتب‌سازی
              </label>
              <select
                id="sort"
                className="im-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="popular">محبوب‌ترین</option>
                <option value="newest">جدیدترین</option>
              </select>
            </div>
          </div>
          <div style={{ marginBottom: "1.5rem" }}>
            <CategoryFilter
              value={category}
              onChange={(v) => {
                setCategory(v);
                setPage(1);
              }}
            />
          </div>
          {shown.length ? (
            <div className="im-grid im-grid-3">
              {shown.map((i) => (
                <IdeaCard key={i.id} idea={i} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="🔍"
              title="ایده‌ای پیدا نشد"
              text="عبارت جستجو یا دسته‌بندی را تغییر دهید."
            />
          )}
          {total > 1 && <Pagination page={page} total={total} onChange={setPage} />}
        </div>
      </section>
    </PageShell>
  );
}
