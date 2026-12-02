/** Private profile preferences and recent activity derived from existing rows. */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";

interface BusinessRow extends RowDataPacket {
  industry: string | null;
  website: string | null;
}
interface ActivityRow extends RowDataPacket {
  event_type: string;
  idea_id: string;
  title: string;
  created_at: Date | string;
}

export async function readBusinessSettings() {
  const user = await loadSessionUser();
  if (!user || user.role !== "business") throw new Error("دسترسی کسب‌وکار الزامی است.");
  const [rows] = await getPool().execute<BusinessRow[]>(
    "SELECT industry, website FROM business_profiles WHERE user_id = ? LIMIT 1",
    [user.id],
  );
  return { industry: rows[0]?.industry ?? "", website: rows[0]?.website ?? "" };
}

export async function writeBusinessSettings(
  displayName: string,
  industry: string,
  website: string,
) {
  const user = await loadSessionUser();
  if (!user || user.role !== "business") throw new Error("دسترسی کسب‌وکار الزامی است.");
  const [result] = await getPool().execute<ResultSetHeader>(
    "UPDATE business_profiles SET business_name = ?, industry = ?, website = ? WHERE user_id = ?",
    [displayName, industry || null, website || null, user.id],
  );
  if (result.affectedRows !== 1) throw new Error("پروفایل کسب‌وکار یافت نشد.");
  return { displayName, industry, website };
}

export async function readMyRecentActivity() {
  const user = await loadSessionUser();
  if (!user || user.role !== "individual") throw new Error("دسترسی ایده‌پرداز الزامی است.");
  // Union only the logged-in user's events. No generated activity or private
  // information about other users is returned.
  const [rows] = await getPool().execute<ActivityRow[]>(
    `SELECT event_type, idea_id, title, created_at FROM (
       SELECT 'idea' AS event_type, i.id AS idea_id, i.title, i.created_at
         FROM ideas AS i WHERE i.user_id = ?
       UNION ALL
       SELECT 'like', i.id, i.title, l.created_at FROM idea_likes AS l
         JOIN ideas AS i ON i.id = l.idea_id WHERE l.user_id = ?
       UNION ALL
       SELECT 'comment', i.id, i.title, c.created_at FROM comments AS c
         JOIN ideas AS i ON i.id = c.idea_id WHERE c.user_id = ?
       UNION ALL
       SELECT 'saved', i.id, i.title, s.created_at FROM saved_ideas AS s
         JOIN ideas AS i ON i.id = s.idea_id WHERE s.user_id = ?
       UNION ALL
       SELECT 'interest', i.id, i.title, p.created_at FROM purchase_intents AS p
         JOIN ideas AS i ON i.id = p.idea_id WHERE p.user_id = ?
       UNION ALL
       SELECT 'report', i.id, i.title, r.created_at FROM reports AS r
         JOIN ideas AS i ON i.id = COALESCE(r.idea_id, (SELECT c.idea_id FROM comments AS c WHERE c.id = r.comment_id))
         WHERE r.reporter_user_id = ?
     ) AS activity ORDER BY created_at DESC LIMIT 20`,
    [user.id, user.id, user.id, user.id, user.id, user.id],
  );
  return rows.map((row) => {
    const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
    return {
      kind: row.event_type,
      ideaId: String(row.idea_id),
      title: row.title,
      createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : "",
    };
  });
}

interface PulseRow extends RowDataPacket {
  category_name: string;
  idea_count: number | string;
  total_likes: number | string;
  total_interest: number | string;
}
/** Anonymized per-category aggregate: no title, image, creator or idea ID. */
export async function readBusinessInterestPulse() {
  const user = await loadSessionUser();
  if (!user || user.role !== "business") throw new Error("دسترسی کسب‌وکار الزامی است.");
  const [rows] = await getPool().execute<PulseRow[]>(
    `SELECT cat.name AS category_name, COUNT(*) AS idea_count,
       COALESCE(SUM(l.total), 0) AS total_likes,
       COALESCE(SUM(p.total), 0) AS total_interest
      FROM ideas AS i
      JOIN categories AS cat ON cat.id = i.category_id
      JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
      LEFT JOIN (SELECT idea_id, COUNT(*) AS total FROM idea_likes GROUP BY idea_id) AS l ON l.idea_id = i.id
      LEFT JOIN (SELECT idea_id, COUNT(*) AS total FROM purchase_intents GROUP BY idea_id) AS p ON p.idea_id = i.id
     WHERE i.status = 'approved'
     GROUP BY cat.id, cat.name ORDER BY total_interest DESC, idea_count DESC, cat.name ASC LIMIT 20`,
  );
  return rows.map((row) => ({
    category: row.category_name,
    ideas: Number(row.idea_count),
    likes: Number(row.total_likes),
    interests: Number(row.total_interest),
  }));
}
