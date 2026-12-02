import { createFileRoute, useNavigate, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/im/Layout";
import {
  CategoryFilter,
  EmptyState,
  ErrorState,
  IdeaCard,
  Pagination,
  SearchBar,
} from "@/components/im/ui";
import {
  getIdeaCategoriesFn,
  getPublicIdeasFn,
  getIdeaCatalogAccessFn,
} from "@/server/ideas.functions";

export const Route = createFileRoute("/ideas/")({
  beforeLoad: async () => {
    const access = await getIdeaCatalogAccessFn();
    if (access.role === "business") throw redirect({ to: "/business" });
  },
  validateSearch: (params: Record<string, unknown>): { cat?: number } => {
    const value = Number(params["cat"]);
    return params["cat"] != null && Number.isSafeInteger(value) && value > 0 ? { cat: value } : {};
  },
  loader: async () => {
    const [categories, initialIdeas, access] = await Promise.all([
      getIdeaCategoriesFn(),
      getPublicIdeasFn({ data: { search: "", categoryId: null, sort: "newest", page: 1 } }),
      getIdeaCatalogAccessFn(),
    ]);
    return { categories, initialIdeas, access };
  },
  head: () => ({
    meta: [
      { title: "کاوش ایده‌ها | ایده‌مارکت" },
      { name: "description", content: "جستجو و فیلتر ایده‌های تأییدشده محصول." },
    ],
  }),
  component: Explore,
});

function Explore() {
  const { categories, initialIdeas, access } = Route.useLoaderData();
  const { cat } = Route.useSearch();
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const category = cat ?? null;
  const [sort, setSort] = useState<"popular" | "newest">("newest");
  const [page, setPage] = useState(1);
  const filter = { search: q, categoryId: category ? String(category) : null, sort, page };
  const list = useQuery({
    queryKey: ["approved-ideas", q, category, sort, page],
    queryFn: () => getPublicIdeasFn({ data: filter }),
    enabled: access.allowed,
    initialData: !cat && !q && sort === "newest" && page === 1 ? initialIdeas : undefined,
  });
  const data = list.data;
  return (
    <PageShell>
      <section className="im-section">
        <div className="im-container">
          <h1 className="im-section-title">کاوش ایده‌ها</h1>
          {!access.allowed ? (
            <div className="im-card">
              <p>
                {access.role === "business"
                  ? "ایده‌ها را در شاخص علاقه مخاطبانِ پنل کسب‌وکار بررسی کنید و درخواست معرفی بفرستید."
                  : "برای مشاهده ایده‌ها ابتدا وارد حساب شوید."}
              </p>
              <Link
                to={access.role === "business" ? "/business" : "/login"}
                className="im-btn im-btn-primary"
              >
                {access.role === "business" ? "رفتن به شاخص علاقه" : "ورود"}
              </Link>
            </div>
          ) : (
            <>
              <p className="im-section-sub">
                {data
                  ? `${data.total.toLocaleString("fa-IR")} ایده تأییدشده یافت شد`
                  : "در حال بارگذاری..."}
              </p>
              <div className="im-toolbar">
                <div style={{ flex: "1 1 320px" }}>
                  <SearchBar
                    value={q}
                    onChange={(value) => {
                      setQ(value);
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
              <div style={{ marginBottom: "1.5rem" }}>
                <CategoryFilter
                  items={categories}
                  value={category}
                  onChange={(value) => {
                    setPage(1);
                    void navigate({ to: "/ideas", search: value === null ? {} : { cat: value } });
                  }}
                />
              </div>
              {list.isError ? (
                <ErrorState
                  text="بارگذاری ایده‌ها انجام نشد."
                  onRetry={() => void list.refetch()}
                />
              ) : list.isPending ? (
                <div className="im-muted">در حال دریافت ایده‌های واقعی...</div>
              ) : data?.items.length ? (
                <div className="im-grid im-grid-3">
                  {data.items.map((idea) => (
                    <IdeaCard key={idea.id} idea={idea} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="🔍"
                  title="ایده‌ای پیدا نشد"
                  text="هنوز ایده تأییدشده‌ای وجود ندارد یا فیلتر را تغییر دهید."
                />
              )}
              {data && data.totalPages > 1 && (
                <Pagination page={page} total={data.totalPages} onChange={setPage} />
              )}
            </>
          )}
        </div>
      </section>
    </PageShell>
  );
}
