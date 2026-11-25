/** MySQL-only admin moderation. Never import this module in a client component. */
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";
import {
  canModerateIdea,
  isValidRejectionReason,
  type ModerationDecision,
  type ModerationStatus,
} from "@/lib/moderation-policy";

const PAGE_SIZE = 15;

export type AdminOverview = {
  users: number;
  businesses: number;
  pending: number;
  openReports: number;
};
export type AdminIdea = {
  id: string;
  title: string;
  description: string;
  author: string;
  category: string;
  createdAt: string;
  status: ModerationStatus;
  imageUrl: string | null;
};
export type AdminIdeaPage = { items: AdminIdea[]; total: number; totalPages: number };

type AdminFilter = {
  search: string;
  status: "all" | ModerationStatus;
  page: number;
};
type AdminDecision =
  { id: string; decision: "approved" } | { id: string; decision: "rejected"; reason: string };

interface OverviewRow extends RowDataPacket {
  users_count: number | string;
  business_count: number | string;
  pending_count: number | string;
  reports_count: number | string;
}
interface CountRow extends RowDataPacket {
  total: number | string;
}
interface AdminIdeaRow extends RowDataPacket {
  id: string;
  title: string;
  description: string;
  author: string;
  category: string;
  created_at: Date | string;
  status: ModerationStatus;
  has_image: number | string;
}
interface StatusRow extends RowDataPacket {
  status: ModerationStatus;
}

async function requireAdmin() {
  const user = await loadSessionUser();
  if (!user || user.role !== "admin") throw new Error("دسترسی مدیریتی مجاز نیست.");
  return user;
}

export async function readAdminOverview(): Promise<AdminOverview> {
  await requireAdmin();
  const [rows] = await getPool().execute<OverviewRow[]>(
    `SELECT
      (SELECT COUNT(*) FROM users) AS users_count,
      (SELECT COUNT(*) FROM users WHERE role = 'business') AS business_count,
      (SELECT COUNT(*) FROM ideas WHERE status = 'pending') AS pending_count,
      (SELECT COUNT(*) FROM reports WHERE status = 'open') AS reports_count`,
  );
  const row = rows[0];
  return {
    users: Number(row?.users_count ?? 0),
    businesses: Number(row?.business_count ?? 0),
    pending: Number(row?.pending_count ?? 0),
    openReports: Number(row?.reports_count ?? 0),
  };
}

const fromClause = `FROM ideas AS i
  INNER JOIN categories AS c ON c.id = i.category_id
  INNER JOIN users AS u ON u.id = i.user_id
  LEFT JOIN individual_profiles AS ip ON ip.user_id = i.user_id
  LEFT JOIN business_profiles AS bp ON bp.user_id = i.user_id`;

export async function readAdminIdeas(filter: AdminFilter): Promise<AdminIdeaPage> {
  await requireAdmin();
  const where: string[] = [];
  const args: string[] = [];
  if (filter.status !== "all") {
    where.push("i.status = ?");
    args.push(filter.status);
  }
  if (filter.search) {
    where.push(
      "(INSTR(i.title, ?) > 0 OR INSTR(COALESCE(ip.display_name, bp.business_name, u.email), ?) > 0)",
    );
    args.push(filter.search, filter.search);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [countRows] = await getPool().execute<CountRow[]>(
    `SELECT COUNT(*) AS total ${fromClause} ${clause}`,
    args,
  );
  const total = Number(countRows[0]?.total ?? 0);
  const [rows] = await getPool().execute<AdminIdeaRow[]>(
    `SELECT i.id, i.title, i.description, i.status, i.created_at,
       c.name AS category,
       COALESCE(ip.display_name, bp.business_name, u.email) AS author,
       EXISTS(SELECT 1 FROM idea_images AS im WHERE im.idea_id = i.id) AS has_image
     ${fromClause} ${clause}
     ORDER BY CASE WHEN i.status = 'pending' THEN 0 ELSE 1 END, i.created_at DESC, i.id DESC
     LIMIT ? OFFSET ?`,
    [...args, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  return {
    items: rows.map((row) => {
      const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
      return {
        id: String(row.id),
        title: row.title,
        description: row.description,
        author: row.author,
        category: row.category,
        status: row.status,
        createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : "",
        imageUrl: Number(row.has_image) ? `/api/idea-image/${row.id}` : null,
      };
    }),
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function moderatePendingIdea(
  input: AdminDecision,
): Promise<{ id: string; status: ModerationDecision }> {
  const admin = await requireAdmin();
  const reason = input.decision === "rejected" ? input.reason.trim() : null;
  if (input.decision === "rejected" && !isValidRejectionReason(reason!)) {
    throw new Error("دلیل رد ایده باید بین ۱۰ تا ۵۰۰ کاراکتر و بدون کاراکتر کنترلی باشد.");
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<StatusRow[]>(
      "SELECT status FROM ideas WHERE id = ? FOR UPDATE",
      [input.id],
    );
    if (!rows.length) throw new Error("ایده موردنظر پیدا نشد.");
    if (!canModerateIdea(rows[0]!.status, input.decision)) {
      throw new Error("وضعیت ایده تغییر کرده است؛ فقط ایده در انتظار بررسی قابل تصمیم‌گیری است.");
    }
    const [update] = await connection.execute<ResultSetHeader>(
      "UPDATE ideas SET status = ? WHERE id = ? AND status = 'pending'",
      [input.decision, input.id],
    );
    if (update.affectedRows !== 1) throw new Error("تغییر وضعیت ایده انجام نشد.");

    // The audit event is committed atomically with the decision; never log secrets.
    await connection.execute(
      `INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details)
       VALUES (?, ?, ?, ?, ?)`,
      [
        admin.id,
        "moderate_idea",
        "idea",
        input.id,
        JSON.stringify({ from: "pending", to: input.decision, reason }),
      ],
    );
    await connection.commit();
    return { id: input.id, status: input.decision };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
