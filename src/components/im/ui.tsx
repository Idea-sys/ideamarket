// Reusable IdeaMarket UI pieces; classes come from styles.css (im-*).
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import { categories, categoryName, type Idea } from "@/data/sample";
import type { IdeaSummary, IdeaCategory } from "@/server/ideas.functions";
import { persianIdeaDate } from "@/lib/idea-format";

export function IdeaCard({ idea }: { idea: Idea | IdeaSummary }) {
  const category = "category_name" in idea ? idea.category_name : categoryName(idea.category_id);
  const created = "category_name" in idea ? persianIdeaDate(idea.created_at) : idea.created_at;
  return (
    <article className="im-idea-card">
      {idea.image_path ? (
        <img src={idea.image_path} alt={idea.title} loading="lazy" width={944} height={704} />
      ) : (
        <div className="im-empty" style={{ aspectRatio: "4/3" }}>
          🖼 بدون تصویر
        </div>
      )}
      <div className="im-idea-card-body">
        <span className="im-badge">{category}</span>
        <Link to="/ideas/$id" params={{ id: String(idea.id) }} className="im-idea-card-title">
          {idea.title}
        </Link>
        <p className="im-idea-card-desc">{idea.description}</p>
        <span className="im-small im-muted">
          {idea.author} · {created}
        </span>
        <div className="im-idea-stats">
          <span title="لایک">❤ {idea.likes}</span>
          <span title="نظر">💬 {idea.comments}</span>
          <span title="علاقه به خرید">🛒 {idea.interests}</span>
        </div>
      </div>
    </article>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = "جستجوی ایده...",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <form className="im-search" role="search" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="q" className="sr-only">
        جستجو
      </label>
      <input
        id="q"
        name="q"
        type="search"
        className="im-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      <button className="im-btn im-btn-primary" type="submit">
        جستجو
      </button>
    </form>
  );
}

export function CategoryFilter({
  value,
  onChange,
  items = categories,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  items?: readonly (Pick<IdeaCategory, "name" | "icon"> & { id: string | number })[];
}) {
  return (
    <div className="im-chips" role="group" aria-label="فیلتر دسته‌بندی">
      <button
        type="button"
        className={`im-chip${value === null ? " active" : ""}`}
        onClick={() => onChange(null)}
      >
        همه
      </button>
      {items.map((c) => (
        <button
          type="button"
          key={c.id}
          className={`im-chip${value === Number(c.id) ? " active" : ""}`}
          onClick={() => onChange(Number(c.id))}
        >
          {c.icon} {c.name}
        </button>
      ))}
    </div>
  );
}

/** Controlled reaction controls. Server state is authoritative; never mutate counts locally. */
export function LikeButton({
  count,
  active,
  disabled,
  onToggle,
}: {
  count: number;
  active: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="im-btn im-btn-outline"
      aria-pressed={active}
      disabled={disabled}
      onClick={onToggle}
    >
      ❤ {active ? "پسندیده‌اید" : "پسندیدن"} <span>{count.toLocaleString("fa-IR")}</span>
    </button>
  );
}

/** A purchase intent is a non-binding expression of interest, not a payment. */
export function InterestButton({
  count,
  active,
  disabled,
  onToggle,
}: {
  count: number;
  active: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="im-btn im-btn-accent"
      aria-pressed={active}
      disabled={disabled}
      onClick={onToggle}
    >
      🛒 {active ? "علاقه ثبت شده" : "اعلام علاقه به خرید"}{" "}
      <span>{count.toLocaleString("fa-IR")}</span>
    </button>
  );
}

export function FormField({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={`im-field${error ? " has-error" : ""}`}>
      <label htmlFor={id} className="im-label">
        {label}
      </label>
      {children}
      {hint && !error && <span className="im-hint">{hint}</span>}
      {error && (
        <span className="im-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function CommentList({
  comments,
  onReport,
}: {
  comments: { id: string; author: string; text: string; date: string; canReport?: boolean }[];
  onReport?: ((id: string, author: string) => void) | undefined;
}) {
  if (!comments.length)
    return (
      <EmptyState icon="💬" title="هنوز نظری ثبت نشده" text="اولین نفری باشید که نظر می‌دهد." />
    );
  return (
    <div>
      {comments.map((comment) => (
        <div className="im-comment" key={comment.id}>
          <div className="im-avatar" aria-hidden="true">
            {comment.author.slice(0, 1)}
          </div>
          <div>
            <strong>{comment.author}</strong>{" "}
            <span className="im-small im-muted">· {comment.date}</span>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{comment.text}</p>
            {onReport && comment.canReport && (
              <button
                type="button"
                className="im-btn im-btn-outline im-btn-sm"
                onClick={() => onReport(comment.id, comment.author)}
              >
                ⚑ گزارش نظر
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function CommentForm({
  onAdd,
  disabled = false,
}: {
  onAdd: (text: string) => Promise<boolean>;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string>();
  const [sending, setSending] = useState(false);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || disabled) return;
    const body = text.trim();
    if (body.length < 3 || body.length > 2000) {
      setErr("متن نظر باید بین ۳ تا ۲۰۰۰ کاراکتر باشد.");
      return;
    }
    setSending(true);
    setErr(undefined);
    try {
      if (await onAdd(body)) setText("");
    } finally {
      setSending(false);
    }
  }
  return (
    <form onSubmit={(event) => void send(event)}>
      <FormField id="comment-text" label="نظر شما" error={err}>
        <textarea
          id="comment-text"
          name="Comment[text]"
          className="im-textarea"
          style={{ minHeight: 90 }}
          value={text}
          onChange={(event) => setText(event.target.value)}
          minLength={3}
          maxLength={2000}
          disabled={disabled || sending}
          required
        />
      </FormField>
      <button className="im-btn im-btn-primary" type="submit" disabled={disabled || sending}>
        {sending ? "در حال ارسال..." : "ارسال نظر"}
      </button>
    </form>
  );
}

export function Pagination({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (p: number) => void;
}) {
  return (
    <nav aria-label="صفحه‌بندی">
      <ul className="im-pagination">
        <li className={page === 1 ? "disabled" : ""}>
          {page === 1 ? (
            <span>›</span>
          ) : (
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                onChange(page - 1);
              }}
            >
              ›
            </a>
          )}
        </li>
        {Array.from({ length: total }, (_, i) => i + 1).map((p) => (
          <li key={p} className={p === page ? "active" : ""}>
            <a
              href="#"
              aria-current={p === page ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                onChange(p);
              }}
            >
              {p.toLocaleString("fa-IR")}
            </a>
          </li>
        ))}
        <li className={page === total ? "disabled" : ""}>
          {page === total ? (
            <span>‹</span>
          ) : (
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                onChange(page + 1);
              }}
            >
              ‹
            </a>
          )}
        </li>
      </ul>
    </nav>
  );
}

export function PlanCard({
  plan,
}: {
  plan: {
    key: string;
    name: string;
    price: string;
    period: string;
    featured: boolean;
    features: string[];
  };
}) {
  return (
    <div className={`im-card im-plan${plan.featured ? " featured" : ""}`}>
      {plan.featured && <span className="im-badge im-badge-accent">پیشنهاد ما</span>}
      <h3 className="im-card-title">{plan.name}</h3>
      <div>
        <span className="im-plan-price">{plan.price}</span>{" "}
        <span className="im-muted im-small">{plan.period}</span>
      </div>
      <ul>
        {plan.features.map((f) => (
          <li key={f}>✓ {f}</li>
        ))}
      </ul>
      <Link
        to="/checkout"
        search={{ plan: plan.key }}
        className={`im-btn ${plan.featured ? "im-btn-primary" : "im-btn-outline"} im-btn-block`}
        style={{ marginTop: "auto" }}
      >
        انتخاب این طرح
      </Link>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="im-dialog-backdrop" onClick={onCancel}>
      <div
        className="im-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="dlg-title" className="im-card-title">
          {title}
        </h3>
        <p className="im-muted">{text}</p>
        <div className="im-dialog-actions">
          <button className="im-btn im-btn-outline" onClick={onCancel}>
            انصراف
          </button>
          <button className="im-btn im-btn-danger" onClick={onConfirm}>
            تأیید
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon = "📭",
  title,
  text,
  action,
}: {
  icon?: string;
  title: string;
  text?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="im-empty">
      <div className="im-empty-icon" aria-hidden="true">
        {icon}
      </div>
      <p style={{ fontWeight: 700, color: "var(--foreground)" }}>{title}</p>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ count = 3 }: { count?: number }) {
  return (
    <div className="im-grid im-grid-3" aria-busy="true" aria-label="در حال بارگذاری">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="im-skeleton" style={{ height: 260 }} />
      ))}
    </div>
  );
}

export function ErrorState({
  text = "مشکلی در بارگذاری پیش آمد.",
  onRetry,
}: {
  text?: string | undefined;
  onRetry?: () => void;
}) {
  return (
    <div className="im-empty" role="alert">
      <div className="im-empty-icon" aria-hidden="true">
        ⚠️
      </div>
      <p>{text}</p>
      {onRetry && (
        <button className="im-btn im-btn-outline" onClick={onRetry}>
          تلاش دوباره
        </button>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    approved: ["تأیید شده", "im-badge-success"],
    pending: ["در انتظار", "im-badge-warning"],
    rejected: ["رد شده", "im-badge-danger"],
    hidden: ["پنهان", "im-badge-warning"],
    active: ["فعال", "im-badge-success"],
    blocked: ["مسدود", "im-badge-danger"],
  };
  const [label, cls] = map[status] ?? [status, ""];
  return <span className={`im-badge ${cls}`}>{label}</span>;
}
