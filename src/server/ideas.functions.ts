import { createServerFn } from "@tanstack/react-start";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getPool } from "./db.server";

const positiveId = z.string().regex(/^[1-9][0-9]{0,19}$/, "شناسه نامعتبر است.");

export type IdeaStatus = "pending" | "approved" | "rejected" | "hidden";
export type IdeaSummary = {
  id: string;
  title: string;
  description: string;
  category_id: number;
  category_name: string;
  author: string;
  user_id: string;
  image_path: string | null;
  created_at: string;
  likes: number;
  comments: number;
  interests: number;
  status: IdeaStatus;
};
export type IdeaCategory = { id: string; name: string; slug: string; icon: string; count: number };

interface CategoryRow extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  idea_count: number | string;
}
interface IdeaRow extends RowDataPacket {
  id: string;
  title: string;
  description: string;
  category_id: string;
  category_name: string;
  user_id: string;
  author: string;
  image_id: string | null;
  created_at: Date | string;
  likes: number | string;
  comments: number | string;
  interests: number | string;
  status: IdeaStatus;
}
interface CountRow extends RowDataPacket {
  total: number | string;
}

const categoryIcons: Record<string, string> = {
  "smart-home": "🏠",
  office: "💼",
  "kids-learning": "🧸",
  kitchen: "🍳",
  "health-fitness": "🏃",
  environment: "🌱",
};

function toIdea(row: IdeaRow): IdeaSummary {
  const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    category_id: Number(row.category_id),
    category_name: row.category_name,
    user_id: String(row.user_id),
    author: row.author,
    image_path: row.image_id ? `/api/idea-image/${row.id}` : null,
    created_at: Number.isFinite(date.getTime()) ? date.toISOString() : "",
    likes: Number(row.likes),
    comments: Number(row.comments),
    interests: Number(row.interests),
    status: row.status,
  };
}

// Read functions return public data only, except for the explicit owner-scoped query.
const ideaSelect = `SELECT i.id, i.user_id, i.category_id, i.title, i.description, i.status,
    i.created_at, c.name AS category_name,
    COALESCE(ip.display_name, bp.business_name, 'کاربر ایده‌مارکت') AS author,
    (SELECT MIN(im.id) FROM idea_images AS im WHERE im.idea_id = i.id) AS image_id,
    (SELECT COUNT(*) FROM idea_likes AS il WHERE il.idea_id = i.id) AS likes,
    (SELECT COUNT(*) FROM comments AS cm
       JOIN users AS cu ON cu.id = cm.user_id AND cu.status = 'active'
       WHERE cm.idea_id = i.id AND cm.status = 'visible') AS comments,
    (SELECT COUNT(*) FROM purchase_intents AS pi WHERE pi.idea_id = i.id) AS interests
  FROM ideas AS i
  JOIN categories AS c ON c.id = i.category_id
  JOIN users AS u ON u.id = i.user_id AND u.status = 'active'
  LEFT JOIN individual_profiles AS ip ON ip.user_id = i.user_id
  LEFT JOIN business_profiles AS bp ON bp.user_id = i.user_id`;

export const getIdeaCategoriesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<IdeaCategory[]> => {
    const [rows] = await getPool().execute<CategoryRow[]>(
      `SELECT c.id, c.name, c.slug,
       (SELECT COUNT(*) FROM ideas AS i JOIN users AS u ON u.id = i.user_id
          WHERE i.category_id = c.id AND i.status = 'approved' AND u.status = 'active') AS idea_count
     FROM categories AS c WHERE c.active = TRUE ORDER BY c.id ASC`,
    );
    return rows.map((row) => ({
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      icon: categoryIcons[row.slug] ?? "💡",
      count: Number(row.idea_count),
    }));
  },
);

export const getIdeaCatalogAccessFn = createServerFn({ method: "GET" }).handler(async () => {
  const { loadSessionUser } = await import("./auth-session.server");
  const { mayViewIdeaCatalog } = await import("./business-access.server");
  const user = await loadSessionUser();
  return { allowed: await mayViewIdeaCatalog(user), role: user?.role ?? "guest" };
});

export const getHomeUserCountsFn = createServerFn({ method: "GET" }).handler(async () => {
  const [rows] = await getPool().execute<
    (RowDataPacket & { role: string; total: number | string })[]
  >(
    "SELECT role, COUNT(*) AS total FROM users WHERE role IN ('individual', 'business') GROUP BY role",
  );
  return {
    ideators: Number(rows.find((item) => item.role === "individual")?.total ?? 0),
    businesses: Number(rows.find((item) => item.role === "business")?.total ?? 0),
  };
});

export const getMyIdeasFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<IdeaSummary[]> => {
    const { loadSessionUser } = await import("./auth-session.server");
    const user = await loadSessionUser();
    if (!user || user.role === "admin") throw new Error("دسترسی به ایده‌های حساب مجاز نیست.");
    if (user.role === "business") {
      const { requireIdeaCatalogAccess } = await import("./business-access.server");
      await requireIdeaCatalogAccess(user);
    }
    const [rows] = await getPool().execute<IdeaRow[]>(
      `${ideaSelect} WHERE i.user_id = ? ORDER BY i.created_at DESC, i.id DESC LIMIT 100`,
      [user.id],
    );
    return rows.map(toIdea);
  },
);

// Saved ideas are always scoped to the session user, and no longer-public ideas are excluded.
export const getSavedIdeasFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<IdeaSummary[]> => {
    const { loadSessionUser } = await import("./auth-session.server");
    const user = await loadSessionUser();
    if (!user || (user.role !== "individual" && user.role !== "business")) {
      throw new Error("برای مشاهده ایده‌های ذخیره‌شده وارد حساب شوید.");
    }
    const { mayViewIdeaCatalog } = await import("./business-access.server");
    if (!(await mayViewIdeaCatalog(user))) return [];
    const [rows] = await getPool().execute<IdeaRow[]>(
      `${ideaSelect}
      JOIN saved_ideas AS saved ON saved.idea_id = i.id AND saved.user_id = ?
      WHERE i.status = 'approved' AND u.status = 'active'
      ORDER BY saved.created_at DESC, i.id DESC LIMIT 100`,
      [user.id],
    );
    return rows.map(toIdea);
  },
);

const searchSchema = z
  .object({
    search: z.string().trim().max(100).default(""),
    categoryId: positiveId.nullable().default(null),
    sort: z.enum(["newest", "popular"]).default("newest"),
    page: z.number().int().min(1).max(1000).default(1),
  })
  .strict();
const PAGE_SIZE = 6;

export const getPublicIdeasFn = createServerFn({ method: "GET" })
  .validator(searchSchema)
  .handler(async ({ data }) => {
    const { mayViewIdeaCatalog } = await import("./business-access.server");
    if (!(await mayViewIdeaCatalog()))
      return { items: [] as IdeaSummary[], total: 0, totalPages: 1 };
    const where = ["i.status = 'approved'", "u.status = 'active'"];
    const args: Array<string | number> = [];
    if (data.categoryId) {
      where.push("i.category_id = ?");
      args.push(data.categoryId);
    }
    if (data.search) {
      where.push("(INSTR(i.title, ?) > 0 OR INSTR(i.description, ?) > 0)");
      args.push(data.search, data.search);
    }
    const conditions = where.join(" AND ");
    const [countRows] = await getPool().execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM ideas AS i JOIN users AS u ON u.id = i.user_id WHERE ${conditions}`,
      args,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const order =
      data.sort === "popular"
        ? "likes DESC, i.created_at DESC, i.id DESC"
        : "i.created_at DESC, i.id DESC";
    const [rows] = await getPool().execute<IdeaRow[]>(
      `${ideaSelect} WHERE ${conditions} ORDER BY ${order} LIMIT ? OFFSET ?`,
      [...args, PAGE_SIZE, (data.page - 1) * PAGE_SIZE],
    );
    return {
      items: rows.map(toIdea),
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };
  });

export const getIdeaDetailFn = createServerFn({ method: "GET" })
  .validator(z.object({ id: positiveId }).strict())
  .handler(async ({ data }): Promise<IdeaSummary | null> => {
    const { loadSessionUser } = await import("./auth-session.server");
    const user = await loadSessionUser();
    const { mayViewIdeaCatalog } = await import("./business-access.server");
    if (!(await mayViewIdeaCatalog(user))) return null;
    const [rows] = await getPool().execute<IdeaRow[]>(
      `${ideaSelect} WHERE i.id = ? AND (i.status = 'approved' OR i.user_id = ?) LIMIT 1`,
      [data.id, user?.id ?? "0"],
    );
    return rows[0] ? toIdea(rows[0]) : null;
  });
