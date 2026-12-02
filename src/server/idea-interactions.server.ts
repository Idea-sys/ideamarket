/** Private MySQL implementation of social interactions. Never import in a client component. */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";
import {
  canComment,
  canReact,
  cleanComment,
  COMMENT_PER_MINUTE,
  type ReactionKind,
} from "@/lib/interaction-policy";
import type { IdeaComment, IdeaInteractionState } from "./idea-interactions.functions";

interface IdeaAccessRow extends RowDataPacket {
  id: string;
  user_id: string;
}
interface SocialRow extends RowDataPacket {
  id: string;
  user_id: string;
  likes: number | string;
  comments: number | string;
  interests: number | string;
  liked: number | string;
  saved: number | string;
  interested: number | string;
}
interface CountRow extends RowDataPacket {
  total: number | string;
}
interface CommentRow extends RowDataPacket {
  id: string;
  user_id: string;
  author: string;
  body: string;
  created_at: Date | string;
}

const PAGE_SIZE = 10;
const reactionTables: Record<ReactionKind, "idea_likes" | "saved_ideas" | "purchase_intents"> = {
  like: "idea_likes",
  save: "saved_ideas",
  interest: "purchase_intents",
};

async function requireSocialUser() {
  const user = await loadSessionUser();
  if (!user || !canComment(user.role)) {
    throw new Error("برای این عملیات با حساب شخصی یا کسب‌وکار وارد شوید.");
  }
  const { requireIdeaCatalogAccess } = await import("./business-access.server");
  await requireIdeaCatalogAccess(user);
  return user;
}

async function requireApprovedIdea(ideaId: string, userId: string, allowOwner: boolean) {
  const [rows] = await getPool().execute<IdeaAccessRow[]>(
    `SELECT i.id, i.user_id FROM ideas AS i
       INNER JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
      WHERE i.id = ? AND i.status = 'approved' LIMIT 1`,
    [ideaId],
  );
  const idea = rows[0];
  if (!idea) throw new Error("این ایده برای تعامل در دسترس نیست.");
  if (!allowOwner && String(idea.user_id) === userId) {
    throw new Error("برای ایده خودتان نمی‌توانید این اقدام را ثبت کنید.");
  }
}

export async function readIdeaInteraction(ideaId: string): Promise<IdeaInteractionState | null> {
  const user = await loadSessionUser();
  const { requireIdeaCatalogAccess } = await import("./business-access.server");
  await requireIdeaCatalogAccess(user);
  const userId = user?.id ?? "0";
  const [rows] = await getPool().execute<SocialRow[]>(
    `SELECT i.id, i.user_id,
       (SELECT COUNT(*) FROM idea_likes WHERE idea_id = i.id) AS likes,
       (SELECT COUNT(*) FROM comments AS c
         JOIN users AS commenter ON commenter.id = c.user_id AND commenter.status = 'active'
         WHERE c.idea_id = i.id AND c.status = 'visible') AS comments,
       (SELECT COUNT(*) FROM purchase_intents WHERE idea_id = i.id) AS interests,
       EXISTS(SELECT 1 FROM idea_likes WHERE idea_id = i.id AND user_id = ?) AS liked,
       EXISTS(SELECT 1 FROM saved_ideas WHERE idea_id = i.id AND user_id = ?) AS saved,
       EXISTS(SELECT 1 FROM purchase_intents WHERE idea_id = i.id AND user_id = ?) AS interested
     FROM ideas AS i
     JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
     WHERE i.id = ? AND i.status = 'approved' LIMIT 1`,
    [userId, userId, userId, ideaId],
  );
  const row = rows[0];
  if (!row) return null;
  const isOwner = String(row.user_id) === userId;
  return {
    ideaId: String(row.id),
    likes: Number(row.likes),
    comments: Number(row.comments),
    interests: Number(row.interests),
    liked: Boolean(Number(row.liked)),
    saved: Boolean(Number(row.saved)),
    interested: Boolean(Number(row.interested)),
    signedIn: Boolean(user),
    canComment: canComment(user?.role ?? null),
    canReact: canReact(user?.role ?? null, isOwner),
  };
}

/** Lock only the idea row while adding an interaction.
 * This serializes social writes with Admin's hide/moderation transaction;
 * the active owner is checked without locking unrelated user accounts.
 */
async function lockApprovedIdeaForWrite(
  connection: PoolConnection,
  ideaId: string,
  actorId: string,
  allowOwner: boolean,
) {
  const [rows] = await connection.execute<IdeaAccessRow[]>(
    `SELECT i.id, i.user_id FROM ideas AS i
       JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
      WHERE i.id = ? AND i.status = 'approved' LIMIT 1 FOR SHARE OF i`,
    [ideaId],
  );
  const idea = rows[0];
  if (!idea) throw new Error("این ایده برای تعامل در دسترس نیست.");
  if (!allowOwner && String(idea.user_id) === actorId) {
    throw new Error("برای ایده خودتان نمی‌توانید این اقدام را ثبت کنید.");
  }
}

export async function writeIdeaReaction(
  ideaId: string,
  kind: ReactionKind,
  active: boolean,
): Promise<void> {
  const user = await requireSocialUser();
  // Business save caps are a server-side entitlement, protected against concurrent inserts.
  if (kind === "save" && active && user.role === "business") {
    const connection = await getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [account] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM users WHERE id = ? AND role = 'business' AND status = 'active' FOR UPDATE",
        [user.id],
      );
      if (account.length !== 1) throw new Error("حساب کسب‌وکار فعال نیست.");
      await lockApprovedIdeaForWrite(connection, ideaId, user.id, false);
      const [existing] = await connection.execute<RowDataPacket[]>(
        "SELECT idea_id FROM saved_ideas WHERE user_id = ? AND idea_id = ? LIMIT 1",
        [user.id, ideaId],
      );
      if (!existing.length) {
        const { businessSaveLimitFor } = await import("./subscriptions.server");
        const limit = await businessSaveLimitFor(user.id);
        // Match the owner-scoped dashboard: hidden/rejected ideas and disabled
        // owners must not silently consume the business's usable save quota.
        const [counts] = await connection.execute<CountRow[]>(
          `SELECT COUNT(*) AS total FROM saved_ideas AS saved
             JOIN ideas AS i ON i.id = saved.idea_id AND i.status = 'approved'
             JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
            WHERE saved.user_id = ?`,
          [user.id],
        );
        if (Number(counts[0]?.total ?? 0) >= limit) {
          throw new Error(
            `سقف ذخیره این طرح ${limit} ایده است. برای افزایش ظرفیت اشتراک را ارتقا دهید.`,
          );
        }
        await connection.execute<ResultSetHeader>(
          "INSERT IGNORE INTO saved_ideas (idea_id, user_id) VALUES (?, ?)",
          [ideaId, user.id],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return;
  }
  // All reactions hold an idea-row shared lock through the SQL write so a
  // concurrent Admin hide cannot commit between visibility check and insert.
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await lockApprovedIdeaForWrite(connection, ideaId, user.id, false);
    // Table names are from a fixed allowlist, never from user-controlled SQL text.
    const table = reactionTables[kind];
    if (active) {
      await connection.execute<ResultSetHeader>(
        `INSERT IGNORE INTO ${table} (idea_id, user_id) VALUES (?, ?)`,
        [ideaId, user.id],
      );
    } else {
      await connection.execute<ResultSetHeader>(
        `DELETE FROM ${table} WHERE idea_id = ? AND user_id = ?`,
        [ideaId, user.id],
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function readIdeaComments(ideaId: string, page: number) {
  const viewer = await loadSessionUser();
  const { requireIdeaCatalogAccess } = await import("./business-access.server");
  await requireIdeaCatalogAccess(viewer);
  // The approval check is mandatory even for anonymous reads.
  await requireApprovedIdea(ideaId, "0", true);
  const [counts] = await getPool().execute<CountRow[]>(
    `SELECT COUNT(*) AS total FROM comments AS c
       JOIN users AS u ON u.id = c.user_id AND u.status = 'active'
      WHERE c.idea_id = ? AND c.status = 'visible'`,
    [ideaId],
  );
  const total = Number(counts[0]?.total ?? 0);
  const [rows] = await getPool().execute<CommentRow[]>(
    `SELECT c.id, c.user_id, c.body, c.created_at,
       COALESCE(ip.display_name, bp.business_name, 'کاربر ایده‌مارکت') AS author
       FROM comments AS c
       JOIN users AS u ON u.id = c.user_id AND u.status = 'active'
       LEFT JOIN individual_profiles AS ip ON ip.user_id = c.user_id
       LEFT JOIN business_profiles AS bp ON bp.user_id = c.user_id
      WHERE c.idea_id = ? AND c.status = 'visible'
      ORDER BY c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`,
    [ideaId, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  const items: IdeaComment[] = rows.map((row) => {
    const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
    return {
      id: String(row.id),
      author: row.author,
      text: row.body,
      createdAt: Number.isFinite(date.getTime()) ? date.toISOString() : "",
      canReport: canComment(viewer?.role ?? null) && String(row.user_id) !== viewer?.id,
    };
  });
  return { items, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

async function checkCommentLimit(connection: PoolConnection, userId: string) {
  // Lock the posting user's row to serialize simultaneous comment submissions.
  const [userRows] = await connection.execute<RowDataPacket[]>(
    "SELECT id FROM users WHERE id = ? AND status = 'active' FOR UPDATE",
    [userId],
  );
  if (!userRows.length) throw new Error("حساب کاربری فعال نیست.");
  const [counts] = await connection.execute<CountRow[]>(
    `SELECT COUNT(*) AS total FROM comments
      WHERE user_id = ? AND created_at > DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 MINUTE)`,
    [userId],
  );
  if (Number(counts[0]?.total ?? 0) >= COMMENT_PER_MINUTE) {
    throw new Error("تعداد نظرات زیاد است؛ یک دقیقه بعد دوباره تلاش کنید.");
  }
}

export async function writeIdeaComment(ideaId: string, rawBody: string): Promise<void> {
  const user = await requireSocialUser();
  const body = cleanComment(rawBody);
  if (body === null)
    throw new Error("متن نظر باید بین ۳ تا ۲۰۰۰ کاراکتر و بدون نویسه کنترلی باشد.");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await checkCommentLimit(connection, user.id);
    // Ensure Admin cannot hide the idea between this check and the comment insert.
    // Commenting on one's own approved idea is allowed.
    await lockApprovedIdeaForWrite(connection, ideaId, user.id, true);
    await connection.execute<ResultSetHeader>(
      "INSERT INTO comments (idea_id, user_id, body, status, created_at, updated_at) VALUES (?, ?, ?, 'visible', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))",
      [ideaId, user.id, body],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
