/** Business introductions: explicit creator consent before disclosing contact details. */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";
import { normalizePhone, type ContactPreference } from "@/lib/contact-policy";

const PAGE_SIZE = 8;
const DAILY_REQUEST_LIMIT = 10;

type CountRow = RowDataPacket & { total: number | string };
type DirectoryRow = RowDataPacket & {
  id: string;
  title: string;
  category_name: string;
  created_at: Date | string;
  likes: number | string;
  interests: number | string;
};
type InquiryRow = RowDataPacket & {
  id: string;
  idea_id: string;
  title: string;
  status: "pending" | "answered" | "declined" | "closed";
  created_at: Date | string;
  body: string;
  business_name: string;
  approved_email: string | null;
  approved_phone: string | null;
};
type IdeaLockRow = RowDataPacket & {
  id: string;
  user_id: string;
  status: string;
};
type LockedInquiry = RowDataPacket & {
  id: string;
  status: InquiryRow["status"];
  idea_status: string;
  owner_id: string;
};
type ContactRow = RowDataPacket & {
  email: string;
  phone: string | null;
  contact_preference: ContactPreference;
};

function dateIso(value: Date | string): string {
  const time = value instanceof Date ? value : new Date(value);
  return Number.isFinite(time.getTime()) ? time.toISOString() : "";
}

async function requireRole(role: "business" | "individual") {
  const user = await loadSessionUser();
  if (!user || user.role !== role) throw new Error("دسترسی این بخش برای نقش فعلی مجاز نیست.");
  return user;
}

/** Business-only directory: NEVER returns idea description, creator identity, email, phone or image. */
export async function readBusinessIdeaDirectory(filter: {
  search: string;
  categoryId: string | null;
  sort: "popular" | "newest";
  page: number;
}) {
  await requireRole("business");
  const conditions = [
    "i.status = 'approved'",
    "owner.status = 'active'",
    "owner.role = 'individual'",
  ];
  const args: Array<string | number> = [];
  if (filter.categoryId) {
    conditions.push("i.category_id = ?");
    args.push(filter.categoryId);
  }
  if (filter.search) {
    conditions.push("INSTR(i.title, ?) > 0");
    args.push(filter.search);
  }
  const where = conditions.join(" AND ");
  const base = `FROM ideas AS i
    JOIN users AS owner ON owner.id = i.user_id
    JOIN categories AS c ON c.id = i.category_id
    WHERE ${where}`;
  const [counts] = await getPool().execute<CountRow[]>(`SELECT COUNT(*) AS total ${base}`, args);
  const total = Number(counts[0]?.total ?? 0);
  const sortBy =
    filter.sort === "popular"
      ? "likes DESC, interests DESC, i.created_at DESC, i.id DESC"
      : "i.created_at DESC, i.id DESC";
  const [rows] = await getPool().execute<DirectoryRow[]>(
    `SELECT i.id, i.title, c.name AS category_name, i.created_at,
       (SELECT COUNT(*) FROM idea_likes AS likes WHERE likes.idea_id = i.id) AS likes,
       (SELECT COUNT(*) FROM purchase_intents AS pi WHERE pi.idea_id = i.id) AS interests
      ${base} ORDER BY ${sortBy} LIMIT ? OFFSET ?`,
    [...args, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  return {
    items: rows.map((row) => ({
      id: String(row.id),
      title: row.title,
      category: row.category_name,
      createdAt: dateIso(row.created_at),
      likes: Number(row.likes),
      interests: Number(row.interests),
    })),
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function readSentIntroductions() {
  const user = await requireRole("business");
  const [rows] = await getPool().execute<InquiryRow[]>(
    `SELECT inquiry.id, inquiry.idea_id, inquiry.body, inquiry.status, inquiry.created_at,
            inquiry.approved_email, inquiry.approved_phone, i.title, '' AS business_name
       FROM business_inquiries AS inquiry
       JOIN ideas AS i ON i.id = inquiry.idea_id
      WHERE inquiry.business_user_id = ?
      ORDER BY inquiry.created_at DESC, inquiry.id DESC LIMIT 100`,
    [user.id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    ideaId: String(row.idea_id),
    title: row.title,
    message: row.body,
    status: row.status,
    createdAt: dateIso(row.created_at),
    // Contact snapshots are returned ONLY to the requesting business, AFTER acceptance.
    contact:
      row.status === "answered" ? { email: row.approved_email, phone: row.approved_phone } : null,
  }));
}

export async function readReceivedIntroductions() {
  const user = await requireRole("individual");
  const [rows] = await getPool().execute<InquiryRow[]>(
    `SELECT inquiry.id, inquiry.idea_id, inquiry.body, inquiry.status, inquiry.created_at,
            NULL AS approved_email, NULL AS approved_phone, i.title,
            bp.business_name
       FROM business_inquiries AS inquiry
       JOIN ideas AS i ON i.id = inquiry.idea_id
       JOIN business_profiles AS bp ON bp.user_id = inquiry.business_user_id
      WHERE i.user_id = ?
      ORDER BY inquiry.created_at DESC, inquiry.id DESC LIMIT 100`,
    [user.id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    title: row.title,
    businessName: row.business_name,
    message: row.body,
    status: row.status,
    createdAt: dateIso(row.created_at),
  }));
}

export async function requestIntroduction(ideaId: string, message: string) {
  const business = await requireRole("business");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [activeBusinesses] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role = 'business' AND status = 'active' FOR UPDATE",
      [business.id],
    );
    if (!activeBusinesses[0]) throw new Error("حساب کسب‌وکار فعال نیست.");
    // Lock the idea to serialize concurrent requests about the same target.
    const [ideas] = await connection.execute<IdeaLockRow[]>(
      "SELECT id, user_id, status FROM ideas WHERE id = ? FOR UPDATE",
      [ideaId],
    );
    const idea = ideas[0];
    if (!idea || idea.status !== "approved")
      throw new Error("این ایده برای درخواست معرفی در دسترس نیست.");
    const [owners] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role = 'individual' AND status = 'active' LIMIT 1",
      [idea.user_id],
    );
    if (!owners[0] || String(idea.user_id) === business.id) {
      throw new Error("امکان ارسال درخواست برای این ایده وجود ندارد.");
    }
    const [existing] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM business_inquiries WHERE business_user_id = ? AND idea_id = ? LIMIT 1",
      [business.id, ideaId],
    );
    if (existing.length) throw new Error("شما قبلاً برای این ایده درخواست معرفی ثبت کرده‌اید.");
    const [daily] = await connection.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM business_inquiries
        WHERE business_user_id = ? AND created_at >= UTC_TIMESTAMP(3) - INTERVAL 1 DAY`,
      [business.id],
    );
    if (Number(daily[0]?.total ?? 0) >= DAILY_REQUEST_LIMIT) {
      throw new Error("سقف درخواست‌های معرفی در ۲۴ ساعت گذشته تکمیل شده است.");
    }
    const [inserted] = await connection.execute<ResultSetHeader>(
      "INSERT INTO business_inquiries (business_user_id, idea_id, body, status) VALUES (?, ?, ?, 'pending')",
      [business.id, ideaId, message.trim()],
    );
    await connection.commit();
    return { id: String(inserted.insertId), status: "pending" as const };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function answerIntroduction(inquiryId: string, decision: "accept" | "decline") {
  const owner = await requireRole("individual");
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<LockedInquiry[]>(
      `SELECT inquiry.id, inquiry.status, i.status AS idea_status, i.user_id AS owner_id
         FROM business_inquiries AS inquiry
         JOIN ideas AS i ON i.id = inquiry.idea_id
        WHERE inquiry.id = ? FOR UPDATE`,
      [inquiryId],
    );
    const inquiry = rows[0];
    if (!inquiry || String(inquiry.owner_id) !== owner.id || inquiry.status !== "pending") {
      throw new Error("این درخواست در انتظار تأیید شما نیست.");
    }
    if (decision === "accept" && inquiry.idea_status !== "approved") {
      throw new Error("تا زمان انتشار ایده نمی‌توان اطلاعات تماس را به اشتراک گذاشت.");
    }
    let email: string | null = null;
    let phone: string | null = null;
    if (decision === "accept") {
      const [contacts] = await connection.execute<ContactRow[]>(
        "SELECT email, phone, contact_preference FROM users WHERE id = ? AND status = 'active' LIMIT 1",
        [owner.id],
      );
      const choice = contacts[0];
      if (!choice || choice.contact_preference === "none") {
        throw new Error("قبل از تأیید درخواست، روش ارتباطی خود را در پنل انتخاب کنید.");
      }
      email =
        choice.contact_preference === "email" || choice.contact_preference === "both"
          ? choice.email
          : null;
      phone =
        choice.contact_preference === "phone" || choice.contact_preference === "both"
          ? choice.phone
          : null;
      if (!email && !phone) throw new Error("روش ارتباطی انتخاب‌شده هنوز تکمیل نشده است.");
    }
    const [updated] = await connection.execute<ResultSetHeader>(
      `UPDATE business_inquiries
          SET status = ?, approved_email = ?, approved_phone = ?, responded_at = UTC_TIMESTAMP(3)
        WHERE id = ? AND status = 'pending'`,
      [decision === "accept" ? "answered" : "declined", email, phone, inquiryId],
    );
    if (updated.affectedRows !== 1) throw new Error("وضعیت درخواست تغییر کرده است.");
    await connection.commit();
    return {
      id: inquiryId,
      status: decision === "accept" ? ("answered" as const) : ("declined" as const),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function readMyContactSettings() {
  const user = await loadSessionUser();
  if (!user || user.role === "admin") throw new Error("برای تنظیم اطلاعات تماس وارد شوید.");
  const [rows] = await getPool().execute<ContactRow[]>(
    "SELECT email, phone, contact_preference FROM users WHERE id = ? AND status = 'active' LIMIT 1",
    [user.id],
  );
  const current = rows[0];
  if (!current) throw new Error("حساب کاربری پیدا نشد.");
  return {
    email: current.email,
    phone: current.phone ?? "",
    contactPreference: current.contact_preference,
  };
}

export async function writeMyContactSettings(phoneValue: string, preference: ContactPreference) {
  const user = await loadSessionUser();
  if (!user || user.role === "admin") throw new Error("برای تنظیم اطلاعات تماس وارد شوید.");
  const phone = phoneValue ? normalizePhone(phoneValue) : null;
  if ((preference === "phone" || preference === "both") && !phone) {
    throw new Error("برای انتخاب تماس تلفنی، شماره تماس الزامی است.");
  }
  await getPool().execute<ResultSetHeader>(
    "UPDATE users SET phone = ?, contact_preference = ? WHERE id = ? AND status = 'active'",
    [phone, preference, user.id],
  );
  return { phone: phone ?? "", contactPreference: preference };
}

/** Administrative overview: no automatic invoicing, amounts, or invented paid events. */
export async function readAdminIntroductions() {
  const admin = await loadSessionUser();
  if (!admin || admin.role !== "admin") throw new Error("دسترسی مدیر الزامی است.");
  const [rows] = await getPool().execute<
    (RowDataPacket & {
      id: string;
      title: string;
      business_name: string;
      creator_name: string;
      status: InquiryRow["status"];
      introduction_fee_status: "unbilled" | "invoiced" | "paid";
      created_at: Date | string;
    })[]
  >(
    `SELECT inquiry.id, i.title, bp.business_name, ip.display_name AS creator_name,
            inquiry.status, inquiry.introduction_fee_status, inquiry.created_at
       FROM business_inquiries AS inquiry
       JOIN ideas AS i ON i.id = inquiry.idea_id
       JOIN business_profiles AS bp ON bp.user_id = inquiry.business_user_id
       JOIN individual_profiles AS ip ON ip.user_id = i.user_id
      ORDER BY inquiry.created_at DESC, inquiry.id DESC LIMIT 100`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    title: row.title,
    businessName: row.business_name,
    creatorName: row.creator_name,
    status: row.status,
    feeStatus: row.introduction_fee_status,
    createdAt: dateIso(row.created_at),
  }));
}
