/** Private MySQL implementation for reporting and administration. Never client-import this module. */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { loadSessionUser } from "./auth-session.server";
import type { AdminReport, AdminReportPage } from "./reports.functions";
import { getPool } from "./db.server";
import {
  canSubmitReport,
  cleanReportDetails,
  REPORTS_PER_DAY,
  reportReason,
  validReviewAction,
  type ReportCategory,
  type ReportStatus,
  type ReportTarget,
} from "@/lib/report-policy";

const PAGE_SIZE = 15;
type NewReport = { target: ReportTarget; id: string; category: ReportCategory; detail: string };
type ReviewInput =
  | { id: string; decision: "dismissed"; action: "none" }
  | { id: string; decision: "resolved"; action: "hide" };
type RestoreInput = { target: ReportTarget; id: string };
type ReportFilter = {
  status: "all" | ReportStatus;
  target: "all" | ReportTarget;
  search: string;
  page: number;
};
interface CountRow extends RowDataPacket {
  total: number | string;
}
interface TargetRow extends RowDataPacket {
  id: string;
  owner_id: string;
  status: string;
}
interface ReportRow extends RowDataPacket {
  id: string;
  idea_id: string | null;
  comment_id: string | null;
  status: ReportStatus;
}
interface AdminReportRow extends RowDataPacket {
  id: string;
  idea_id: string | null;
  comment_id: string | null;
  resolved_idea_id: string;
  title: string;
  excerpt: string | null;
  idea_description: string | null;
  has_image: number | string;
  target_status: string;
  reporter: string;
  reason: string;
  status: ReportStatus;
  created_at: Date | string;
}

async function requireActiveReporter() {
  const user = await loadSessionUser();
  if (!user || !canSubmitReport(user.role))
    throw new Error("برای ثبت گزارش با حساب شخصی یا کسب‌وکار وارد شوید.");
  const { requireIdeaCatalogAccess } = await import("./business-access.server");
  await requireIdeaCatalogAccess(user);
  return user;
}
async function requireAdmin() {
  const user = await loadSessionUser();
  if (!user || user.role !== "admin") throw new Error("دسترسی مدیریتی مجاز نیست.");
  return user;
}

async function lockReportTarget(connection: PoolConnection, target: ReportTarget, id: string) {
  if (target === "idea") {
    const [rows] = await connection.execute<TargetRow[]>(
      `SELECT i.id, i.user_id AS owner_id, i.status FROM ideas AS i
       JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
       WHERE i.id = ? FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }
  const [rows] = await connection.execute<TargetRow[]>(
    `SELECT c.id, c.user_id AS owner_id, c.status FROM comments AS c
     JOIN ideas AS i ON i.id = c.idea_id AND i.status = 'approved'
     JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
     JOIN users AS author ON author.id = c.user_id AND author.status = 'active'
     WHERE c.id = ? FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

export async function submitReport(input: NewReport): Promise<{ accepted: true }> {
  const user = await requireActiveReporter();
  const detail = cleanReportDetails(input.detail);
  if (detail === null) throw new Error("توضیحات گزارش نامعتبر یا بیش از ۵۰۰ کاراکتر است.");
  const reason = reportReason(input.category, detail);
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    // One reporter lock serializes concurrent submissions, including different targets.
    const [users] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND status = 'active' FOR UPDATE",
      [user.id],
    );
    if (!users.length) throw new Error("حساب کاربری فعال نیست.");
    const target = await lockReportTarget(connection, input.target, input.id);
    if (!target || target.status !== (input.target === "idea" ? "approved" : "visible")) {
      throw new Error("این محتوا برای گزارش در دسترس نیست.");
    }
    if (String(target.owner_id) === user.id)
      throw new Error("نمی‌توانید محتوای خودتان را گزارش کنید.");
    const [daily] = await connection.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM reports WHERE reporter_user_id = ?
       AND created_at > DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 DAY)`,
      [user.id],
    );
    if (Number(daily[0]?.total ?? 0) >= REPORTS_PER_DAY) {
      throw new Error("سقف گزارش روزانه تکمیل شده است؛ بعداً تلاش کنید.");
    }
    const targetColumn = input.target === "idea" ? "idea_id" : "comment_id"; // fixed allowlist
    const [dupes] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM reports WHERE reporter_user_id = ? AND ${targetColumn} = ?
        AND (status = 'open' OR created_at > DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 DAY)) LIMIT 1`,
      [user.id, input.id],
    );
    if (dupes.length) throw new Error("برای این محتوا قبلاً گزارش ثبت کرده‌اید.");
    await connection.execute<ResultSetHeader>(
      `INSERT INTO reports (reporter_user_id, ${targetColumn}, reason, status, created_at)
       VALUES (?, ?, ?, 'open', UTC_TIMESTAMP(3))`,
      [user.id, input.id, reason],
    );
    await connection.commit();
    return { accepted: true };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

const reportFrom = `FROM reports AS r
  LEFT JOIN ideas AS ri ON ri.id = r.idea_id
  LEFT JOIN comments AS c ON c.id = r.comment_id
  LEFT JOIN ideas AS ci ON ci.id = c.idea_id
  JOIN users AS u ON u.id = r.reporter_user_id
  LEFT JOIN individual_profiles AS ip ON ip.user_id = r.reporter_user_id
  LEFT JOIN business_profiles AS bp ON bp.user_id = r.reporter_user_id`;

export async function readAdminReports(filter: ReportFilter): Promise<AdminReportPage> {
  await requireAdmin();
  const where: string[] = [];
  const args: string[] = [];
  if (filter.status !== "all") {
    where.push("r.status = ?");
    args.push(filter.status);
  }
  if (filter.target === "idea") where.push("r.idea_id IS NOT NULL");
  if (filter.target === "comment") where.push("r.comment_id IS NOT NULL");
  if (filter.search) {
    where.push(`(INSTR(COALESCE(ri.title, ci.title, ''), ?) > 0 OR
     INSTR(COALESCE(ip.display_name, bp.business_name, u.email), ?) > 0 OR INSTR(r.reason, ?) > 0)`);
    args.push(filter.search, filter.search, filter.search);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [counts] = await getPool().execute<CountRow[]>(
    `SELECT COUNT(*) AS total ${reportFrom} ${clause}`,
    args,
  );
  const total = Number(counts[0]?.total ?? 0);
  const [rows] = await getPool().execute<AdminReportRow[]>(
    `SELECT r.id, r.idea_id, r.comment_id, r.reason, r.status, r.created_at,
      COALESCE(ri.id, ci.id) AS resolved_idea_id,
      COALESCE(ri.title, ci.title, 'محتوای حذف‌شده') AS title,
      c.body AS excerpt,
      COALESCE(ri.description, ci.description) AS idea_description,
      EXISTS(SELECT 1 FROM idea_images AS im WHERE im.idea_id = COALESCE(ri.id, ci.id)) AS has_image,
      CASE WHEN r.idea_id IS NOT NULL THEN COALESCE(ri.status, 'missing')
           ELSE COALESCE(c.status, 'missing') END AS target_status,
      COALESCE(ip.display_name, bp.business_name, u.email) AS reporter
     ${reportFrom} ${clause}
     ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC
     LIMIT ? OFFSET ?`,
    [...args, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  return {
    items: rows.map((row) => {
      const d = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
      return {
        id: String(row.id),
        target: row.idea_id !== null ? "idea" : "comment",
        targetId: String(row.idea_id ?? row.comment_id),
        ideaId: String(row.resolved_idea_id),
        title: row.title,
        excerpt: row.excerpt ?? "",
        description: row.idea_description ?? "",
        imageUrl: Number(row.has_image) ? `/api/idea-image/${row.resolved_idea_id}` : null,
        targetStatus: row.target_status,
        reporter: row.reporter,
        reason: row.reason,
        status: row.status,
        createdAt: Number.isFinite(d.getTime()) ? d.toISOString() : "",
      };
    }),
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

async function lockTargetForAdmin(
  connection: PoolConnection,
  target: ReportTarget,
  id: string,
): Promise<TargetRow> {
  const table = target === "idea" ? "ideas" : "comments"; // trusted identifier
  const [rows] = await connection.execute<TargetRow[]>(
    `SELECT id, status FROM ${table} WHERE id = ? FOR UPDATE`,
    [id],
  );
  if (!rows.length) throw new Error("محتوای گزارش‌شده پیدا نشد.");
  return rows[0]!;
}

async function audit(
  connection: PoolConnection,
  adminId: string,
  action: string,
  target: ReportTarget,
  targetId: string,
  details: unknown,
) {
  await connection.execute<ResultSetHeader>(
    `INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`,
    [adminId, action, target, targetId, JSON.stringify(details)],
  );
}

export async function reviewReportedContent(
  input: ReviewInput,
): Promise<{ id: string; status: ReportStatus }> {
  const admin = await requireAdmin();
  if (!validReviewAction(input.decision, input.action)) throw new Error("تصمیم مدیریت معتبر نیست.");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<ReportRow[]>(
      "SELECT id, idea_id, comment_id, status FROM reports WHERE id = ? FOR UPDATE",
      [input.id],
    );
    const report = rows[0];
    if (!report || report.status !== "open") throw new Error("این گزارش دیگر باز نیست.");
    const target: ReportTarget = report.idea_id !== null ? "idea" : "comment";
    const targetId = String(report.idea_id ?? report.comment_id);
    let from: string | null = null;
    if (input.action === "hide") {
      const content = await lockTargetForAdmin(connection, target, targetId);
      from = content.status;
      if (target === "idea") {
        if (content.status !== "approved" && content.status !== "hidden") {
          throw new Error("این ایده اکنون قابل پنهان‌کردن نیست.");
        }
      } else if (content.status !== "visible" && content.status !== "hidden") {
        throw new Error("این نظر اکنون قابل پنهان‌کردن نیست.");
      }
      const next = "hidden";
      if (content.status !== next) {
        const table = target === "idea" ? "ideas" : "comments";
        const [hideResult] = await connection.execute<ResultSetHeader>(
          `UPDATE ${table} SET status = ? WHERE id = ? AND status = ?`,
          [next, targetId, from],
        );
        if (hideResult.affectedRows !== 1) throw new Error("پنهان‌کردن محتوا انجام نشد.");
      }
    }
    const [updated] = await connection.execute<ResultSetHeader>(
      "UPDATE reports SET status = ? WHERE id = ? AND status = 'open'",
      [input.decision, input.id],
    );
    if (updated.affectedRows !== 1) throw new Error("وضعیت گزارش تغییر کرده است.");
    await audit(connection, admin.id, "review_report", target, targetId, {
      reportId: input.id,
      decision: input.decision,
      action: input.action,
      from,
      to: input.action === "hide" ? "hidden" : from,
    });
    await connection.commit();
    return { id: input.id, status: input.decision };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function restoreReportedContent(
  input: RestoreInput,
): Promise<{ id: string; status: string }> {
  const admin = await requireAdmin();
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const content = await lockTargetForAdmin(connection, input.target, input.id);
    if (content.status !== "hidden") throw new Error("فقط محتوای پنهان‌شده قابل بازگردانی است.");
    if (input.target === "comment") {
      const [parents] = await connection.execute<RowDataPacket[]>(
        "SELECT i.id FROM ideas AS i JOIN comments AS c ON c.idea_id = i.id WHERE c.id = ? AND i.status = 'approved'",
        [input.id],
      );
      if (!parents.length) throw new Error("ابتدا وضعیت ایده مرتبط را بررسی کنید.");
    }
    const table = input.target === "idea" ? "ideas" : "comments";
    const next = input.target === "idea" ? "approved" : "visible";
    const [update] = await connection.execute<ResultSetHeader>(
      `UPDATE ${table} SET status = ? WHERE id = ? AND status = 'hidden'`,
      [next, input.id],
    );
    if (update.affectedRows !== 1) throw new Error("بازگردانی انجام نشد.");
    await audit(connection, admin.id, "restore_reported_content", input.target, input.id, {
      from: "hidden",
      to: next,
    });
    await connection.commit();
    return { id: input.id, status: next };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
