/** Server-only subscription state, guarded writes and demo trial; no real payment capture. */
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";
import {
  FREE_BUSINESS_SAVE_LIMIT,
  PREMIUM_BUSINESS_SAVE_LIMIT,
  PAID_REQUESTS_PER_DAY,
  canStartOneTimeTrial,
  hasVerifiedPremiumEntitlement,
  type PlanCode,
  type SubscriptionStatus,
} from "@/lib/subscription-policy";
import type {
  AdminSubscriptionItem,
  BusinessSubscriptionState,
  SubscriptionPlan,
  SubscriptionRecord,
} from "./subscriptions.functions";

interface PlanRow extends RowDataPacket {
  id: string;
  code: PlanCode;
  title: string;
  amount: string | null;
  currency: string | null;
  duration_days: number | null;
  enabled: number;
}
interface SubscriptionRow extends RowDataPacket {
  id: string;
  code: PlanCode;
  title: string;
  amount: string | null;
  currency: string | null;
  duration_days: number | null;
  status: SubscriptionStatus;
  has_verified_payment: number | string;
  starts_at: Date | string | null;
  expires_at: Date | string | null;
  created_at: Date | string;
}
interface AdminSubscriptionRow extends SubscriptionRow {
  business_user_id: string;
  business_name: string;
  email: string;
}
interface CountRow extends RowDataPacket {
  total: number | string;
}
interface IdRow extends RowDataPacket {
  id: string;
}
interface InsightRow extends RowDataPacket {
  id: string;
  title: string;
  likes: number | string;
  comments: number | string;
  interests: number | string;
}

const PAGE_SIZE = 15;

function iso(value: Date | string | null): string | null {
  if (value === null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function toRecord(row: SubscriptionRow): SubscriptionRecord {
  const startsAt = iso(row.starts_at);
  const expiresAt = iso(row.expires_at);
  const effectiveStatus: SubscriptionStatus =
    row.status === "active" && expiresAt !== null && Date.parse(expiresAt) <= Date.now()
      ? "expired"
      : row.status;
  return {
    id: String(row.id),
    code: row.code,
    title: row.title,
    status: row.status,
    effectiveStatus,
    paymentVerified: Boolean(Number(row.has_verified_payment)),
    amount: row.amount,
    currency: row.currency,
    durationDays: row.duration_days === null ? null : Number(row.duration_days),
    startsAt,
    expiresAt,
    createdAt: iso(row.created_at) ?? "",
  };
}

async function requireBusiness() {
  const user = await loadSessionUser();
  if (!user || user.role !== "business")
    throw new Error("برای مدیریت اشتراک با حساب کسب‌وکار وارد شوید.");
  return user;
}
async function requireAdmin() {
  const user = await loadSessionUser();
  if (!user || user.role !== "admin") throw new Error("دسترسی مدیر الزامی است.");
  return user;
}

export async function readSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const [rows] = await getPool().execute<PlanRow[]>(
    "SELECT id, code, title, amount, currency, duration_days, enabled FROM subscription_plans WHERE code IN ('free','trial-pro','pro','enterprise') ORDER BY FIELD(code, 'free','trial-pro','pro','enterprise')",
  );
  return rows.map((r) => ({
    id: String(r.id),
    code: r.code,
    title: r.title,
    amount: r.amount,
    currency: r.currency,
    durationDays: r.duration_days === null ? null : Number(r.duration_days),
    enabled: Boolean(r.enabled),
  }));
}

const subscriptionSelect = `SELECT s.id, p.code, p.title,
  COALESCE(s.quoted_amount, p.amount) AS amount,
  COALESCE(s.quoted_currency, p.currency) AS currency,
  COALESCE(s.quoted_duration_days, p.duration_days) AS duration_days, s.status,
  EXISTS(SELECT 1 FROM payments AS pay WHERE pay.subscription_id = s.id
    AND pay.status = 'verified' AND pay.amount = COALESCE(s.quoted_amount, p.amount)
    AND pay.currency = COALESCE(s.quoted_currency, p.currency)
    AND pay.verified_at IS NOT NULL AND pay.provider_reference IS NOT NULL) AS has_verified_payment,
  s.starts_at, s.expires_at, s.created_at
  FROM subscriptions AS s JOIN subscription_plans AS p ON p.id = s.plan_id
  WHERE s.business_user_id = ?`;
const subscriptionsSql = `${subscriptionSelect} ORDER BY s.created_at DESC, s.id DESC LIMIT 50`;

async function readSubscriptionStateFor(userId: string): Promise<BusinessSubscriptionState> {
  const [rows] = await getPool().execute<SubscriptionRow[]>(subscriptionsSql, [userId]);
  const history = rows.map(toRecord);
  // Current entitlements are queried independently: a long history of cancelled
  // requests must never hide an older still-active subscription beyond LIMIT 50.
  const [currentRows] = await getPool().execute<SubscriptionRow[]>(
    `${subscriptionSelect} AND (s.status = 'pending' OR (s.status = 'active' AND s.expires_at > UTC_TIMESTAMP(3)))
      ORDER BY s.created_at DESC, s.id DESC LIMIT 5`,
    [userId],
  );
  const current = currentRows.map(toRecord);
  const active =
    current.find((entry) =>
      hasVerifiedPremiumEntitlement(
        entry.status,
        entry.code,
        entry.expiresAt,
        entry.paymentVerified,
      ),
    ) ?? null;
  const pending = current.find((entry) => entry.status === "pending") ?? null;
  // Once-only trial check must cover all historical rows, even beyond the history limit.
  const [counts] = await getPool().execute<CountRow[]>(
    `SELECT COUNT(*) AS total FROM subscriptions AS s
      JOIN subscription_plans AS p ON p.id = s.plan_id
      WHERE s.business_user_id = ? AND p.code = 'trial-pro'`,
    [userId],
  );
  const usedTrial = Number(counts[0]?.total ?? 0) > 0;
  const paidAccess = await (
    await import("./business-access.server")
  ).hasVerifiedPaidIdeaAccess(userId);
  return {
    active,
    pending,
    history,
    usedTrial,
    canStartTrial: canStartOneTimeTrial(usedTrial, active !== null, pending !== null),
    premium: active !== null,
    paidAccess,
    saveLimit: active ? PREMIUM_BUSINESS_SAVE_LIMIT : FREE_BUSINESS_SAVE_LIMIT,
  };
}

export async function readBusinessSubscription(): Promise<BusinessSubscriptionState> {
  const user = await requireBusiness();
  return readSubscriptionStateFor(user.id);
}

async function lockBusiness(connection: PoolConnection, businessId: string): Promise<void> {
  const [users] = await connection.execute<IdRow[]>(
    "SELECT id FROM users WHERE id = ? AND role = 'business' AND status = 'active' FOR UPDATE",
    [businessId],
  );
  if (users.length !== 1) throw new Error("حساب کسب‌وکار فعال نیست.");
  // Materialize expiry when next write is made. Entitlements do not depend on this job.
  await connection.execute<ResultSetHeader>(
    `UPDATE subscriptions SET status = 'expired'
       WHERE business_user_id = ? AND status = 'active' AND expires_at <= UTC_TIMESTAMP(3)`,
    [businessId],
  );
}

async function assertNoCurrentSubscription(connection: PoolConnection, businessId: string) {
  const [active] = await connection.execute<IdRow[]>(
    `SELECT id FROM subscriptions WHERE business_user_id = ?
       AND (status = 'pending' OR (status = 'active' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP(3))))
       LIMIT 1`,
    [businessId],
  );
  if (active.length)
    throw new Error("ابتدا درخواست باز را لغو کنید یا تا پایان اشتراک فعلی ادامه دهید.");
}

async function planForWrite(connection: PoolConnection, code: string): Promise<PlanRow> {
  const [rows] = await connection.execute<PlanRow[]>(
    "SELECT id, code, title, amount, currency, duration_days, enabled FROM subscription_plans WHERE code = ? LIMIT 1",
    [code],
  );
  const plan = rows[0];
  if (!plan || !plan.enabled) throw new Error("این طرح در حال حاضر قابل انتخاب نیست.");
  return plan;
}

export async function requestPaidSubscription(
  code: "pro" | "enterprise",
): Promise<BusinessSubscriptionState> {
  const user = await requireBusiness();
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await lockBusiness(connection, user.id);
    await assertNoCurrentSubscription(connection, user.id);
    const [recent] = await connection.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM subscriptions AS s
        JOIN subscription_plans AS p ON p.id = s.plan_id
        WHERE s.business_user_id = ? AND p.code IN ('pro', 'enterprise')
          AND s.created_at > DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 DAY)`,
      [user.id],
    );
    if (Number(recent[0]?.total ?? 0) >= PAID_REQUESTS_PER_DAY) {
      throw new Error("سقف ثبت درخواست اشتراک در ۲۴ ساعت گذشته تکمیل شده است.");
    }
    const plan = await planForWrite(connection, code);
    if (
      plan.amount === null ||
      BigInt(plan.amount.split(".")[0] ?? "0") <= 0n ||
      plan.currency === null ||
      !plan.duration_days
    ) {
      throw new Error("قیمت و مدت طرح باید توسط مدیر تنظیم شده باشد.");
    }
    // No payments row or paid entitlement is created without a real verified gateway.
    await connection.execute<ResultSetHeader>(
      `INSERT INTO subscriptions
        (business_user_id, plan_id, status, quoted_amount, quoted_currency, quoted_duration_days)
        VALUES (?, ?, 'pending', ?, ?, ?)`,
      [user.id, plan.id, plan.amount, plan.currency, plan.duration_days],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return readSubscriptionStateFor(user.id);
}

export async function startBusinessTrial(): Promise<BusinessSubscriptionState> {
  const user = await requireBusiness();
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await lockBusiness(connection, user.id);
    await assertNoCurrentSubscription(connection, user.id);
    const plan = await planForWrite(connection, "trial-pro");
    const [oldTrial] = await connection.execute<IdRow[]>(
      "SELECT s.id FROM subscriptions AS s JOIN subscription_plans AS p ON p.id = s.plan_id WHERE s.business_user_id = ? AND p.code = 'trial-pro' LIMIT 1",
      [user.id],
    );
    if (oldTrial.length) throw new Error("این حساب قبلاً از دوره آزمایشی استفاده کرده است.");
    if (
      plan.amount !== "0.00" ||
      plan.currency !== "IRR" ||
      !plan.duration_days ||
      plan.duration_days > 30
    ) {
      throw new Error("تنظیمات دوره آزمایشی معتبر نیست.");
    }
    await connection.execute<ResultSetHeader>(
      `INSERT INTO subscriptions
        (business_user_id, plan_id, status, quoted_amount, quoted_currency, quoted_duration_days, starts_at, expires_at)
        VALUES (?, ?, 'active', ?, ?, ?, UTC_TIMESTAMP(3), DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? DAY))`,
      [user.id, plan.id, plan.amount, plan.currency, plan.duration_days, plan.duration_days],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return readSubscriptionStateFor(user.id);
}

export async function cancelMyPendingSubscription(
  subscriptionId: string,
): Promise<BusinessSubscriptionState> {
  const user = await requireBusiness();
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    await lockBusiness(connection, user.id);
    const [result] = await connection.execute<ResultSetHeader>(
      "UPDATE subscriptions SET status = 'cancelled' WHERE id = ? AND business_user_id = ? AND status = 'pending'",
      [subscriptionId, user.id],
    );
    if (result.affectedRows !== 1) throw new Error("درخواست قابل لغو پیدا نشد.");
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return readSubscriptionStateFor(user.id);
}

export async function readPremiumBusinessInsights() {
  const user = await requireBusiness();
  const state = await readSubscriptionStateFor(user.id);
  if (!state.paidAccess) throw new Error("این گزارش فقط با اشتراک پولی تأییدشده در دسترس است.");
  const [rows] = await getPool().execute<InsightRow[]>(
    `SELECT i.id, i.title,
      (SELECT COUNT(*) FROM idea_likes WHERE idea_id = i.id) AS likes,
      (SELECT COUNT(*) FROM comments AS c JOIN users AS cu ON cu.id = c.user_id AND cu.status = 'active'
         WHERE c.idea_id = i.id AND c.status = 'visible') AS comments,
      (SELECT COUNT(*) FROM purchase_intents WHERE idea_id = i.id) AS interests
     FROM ideas AS i JOIN users AS owner ON owner.id = i.user_id AND owner.status = 'active'
     WHERE i.status = 'approved' AND i.created_at >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 30 DAY)
     ORDER BY interests DESC, likes DESC, i.id DESC LIMIT 10`,
  );
  return rows.map((r) => ({
    id: String(r.id),
    title: r.title,
    likes: Number(r.likes),
    comments: Number(r.comments),
    interests: Number(r.interests),
  }));
}

export async function readAdminSubscriptions(filter: {
  status: "all" | SubscriptionStatus;
  search: string;
  page: number;
}) {
  await requireAdmin();
  const where: string[] = [];
  const args: Array<string | number> = [];
  const effectiveSql =
    "(CASE WHEN s.status = 'active' AND s.expires_at <= UTC_TIMESTAMP(3) THEN 'expired' ELSE s.status END)";
  if (filter.status !== "all") {
    where.push(`${effectiveSql} = ?`);
    args.push(filter.status);
  }
  if (filter.search) {
    where.push("(INSTR(u.email, ?) > 0 OR INSTR(bp.business_name, ?) > 0)");
    args.push(filter.search, filter.search);
  }
  const cond = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const joins = `FROM subscriptions AS s JOIN subscription_plans AS p ON p.id = s.plan_id
    JOIN users AS u ON u.id = s.business_user_id JOIN business_profiles AS bp ON bp.user_id = u.id`;
  const [counts] = await getPool().execute<CountRow[]>(
    `SELECT COUNT(*) AS total ${joins} ${cond}`,
    args,
  );
  const total = Number(counts[0]?.total ?? 0);
  const [rows] = await getPool().execute<AdminSubscriptionRow[]>(
    `SELECT s.id, s.business_user_id, bp.business_name, u.email, p.code, p.title,
       COALESCE(s.quoted_amount, p.amount) AS amount,
       COALESCE(s.quoted_currency, p.currency) AS currency,
       COALESCE(s.quoted_duration_days, p.duration_days) AS duration_days,
       EXISTS(SELECT 1 FROM payments AS pay WHERE pay.subscription_id = s.id
         AND pay.status = 'verified' AND pay.amount = COALESCE(s.quoted_amount, p.amount)
         AND pay.currency = COALESCE(s.quoted_currency, p.currency)
    AND pay.verified_at IS NOT NULL AND pay.provider_reference IS NOT NULL) AS has_verified_payment,
       s.status, s.starts_at, s.expires_at, s.created_at ${joins} ${cond}
       ORDER BY s.created_at DESC, s.id DESC LIMIT ? OFFSET ?`,
    [...args, PAGE_SIZE, (filter.page - 1) * PAGE_SIZE],
  );
  const items: AdminSubscriptionItem[] = rows.map((row) => ({
    ...toRecord(row),
    businessUserId: String(row.business_user_id),
    businessName: row.business_name,
    email: row.email,
  }));
  return { items, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function cancelAdminPendingSubscription(input: { id: string; reason: string }) {
  const admin = await requireAdmin();
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<
      (RowDataPacket & { id: string; status: SubscriptionStatus; business_user_id: string })[]
    >("SELECT id, status, business_user_id FROM subscriptions WHERE id = ? FOR UPDATE", [input.id]);
    if (!rows[0] || rows[0].status !== "pending")
      throw new Error("فقط درخواست در انتظار پرداخت قابل رد است.");
    const [result] = await connection.execute<ResultSetHeader>(
      "UPDATE subscriptions SET status = 'cancelled' WHERE id = ? AND status = 'pending'",
      [input.id],
    );
    if (result.affectedRows !== 1) throw new Error("درخواست هم‌زمان تغییر کرده است.");
    await connection.execute<ResultSetHeader>(
      `INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details)
       VALUES (?, 'cancel_subscription_request', 'subscription', ?, ?)`,
      [
        admin.id,
        input.id,
        JSON.stringify({ businessUserId: String(rows[0].business_user_id), reason: input.reason }),
      ],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return { ok: true as const };
}

/** Used by the business 'save' write path. Only server-side checks grant access. */
export async function businessSaveLimitFor(userId: string): Promise<number> {
  const [rows] = await getPool().execute<
    (RowDataPacket & { code: string; expires_at: Date | string | null })[]
  >(
    `SELECT p.code, s.expires_at FROM subscriptions AS s JOIN subscription_plans AS p ON p.id = s.plan_id
      WHERE s.business_user_id = ? AND s.status = 'active'
        AND s.expires_at > UTC_TIMESTAMP(3)
        AND (p.code = 'trial-pro' OR
          (p.code IN ('pro','enterprise') AND EXISTS(
            SELECT 1 FROM payments AS pay
            WHERE pay.subscription_id = s.id AND pay.status = 'verified'
              AND pay.amount = COALESCE(s.quoted_amount, p.amount)
              AND pay.currency = COALESCE(s.quoted_currency, p.currency)
              AND pay.verified_at IS NOT NULL AND pay.provider_reference IS NOT NULL
          ))) LIMIT 1`,
    [userId],
  );
  return rows.length ? PREMIUM_BUSINESS_SAVE_LIMIT : FREE_BUSINESS_SAVE_LIMIT;
}
