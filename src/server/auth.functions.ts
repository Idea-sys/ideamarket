import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { getPool } from "./db.server";
import { checkAuthRateLimit } from "./rate-limit.server";
import {
  hashPassword,
  newSessionToken,
  normalizeEmail,
  sessionTokenHash,
  validatePublicRole,
  verifyPassword,
} from "./security";

const cookieName = process.env["NODE_ENV"] === "production" ? "__Host-im_session" : "im_session";
const cookieOptions = {
  httpOnly: true,
  secure: process.env["NODE_ENV"] === "production",
  sameSite: "lax" as const,
  path: "/",
};
const DEFAULT_SESSION_SECONDS = 60 * 60 * 12;
const REMEMBERED_SESSION_SECONDS = 60 * 60 * 24 * 30;

interface UserRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  role: "individual" | "business" | "admin";
  status: "active" | "disabled";
}

interface SessionRow extends RowDataPacket {
  id: string;
  email: string;
  role: UserRow["role"];
  profile_name: string | null;
  created_at: Date | string;
}

export interface SessionUser {
  id: string;
  email: string;
  role: UserRow["role"];
  displayName: string;
  createdAt: string | null;
}

function setLoginCookie(token: string, remembered: boolean): void {
  setCookie(
    cookieName,
    token,
    remembered ? { ...cookieOptions, maxAge: REMEMBERED_SESSION_SECONDS } : cookieOptions,
  );
}

async function createSession(userId: string, remembered = false): Promise<string> {
  const token = newSessionToken();
  const seconds = remembered ? REMEMBERED_SESSION_SECONDS : DEFAULT_SESSION_SECONDS;
  await getPool().execute(
    "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? SECOND))",
    [userId, sessionTokenHash(token), seconds],
  );
  return token;
}

async function loadSessionUser(): Promise<SessionUser | null> {
  const token = getCookie(cookieName);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [rows] = await getPool().execute<SessionRow[]>(
    `SELECT u.id, u.email, u.role, u.created_at,
            CASE WHEN u.role = 'individual' THEN ip.display_name
                 WHEN u.role = 'business' THEN bp.business_name
                 ELSE NULL END AS profile_name
       FROM sessions AS s INNER JOIN users AS u ON s.user_id = u.id
       LEFT JOIN individual_profiles AS ip ON ip.user_id = u.id AND u.role = 'individual'
       LEFT JOIN business_profiles AS bp ON bp.user_id = u.id AND u.role = 'business'
      WHERE s.token_hash = ? AND s.revoked_at IS NULL
        AND s.expires_at > UTC_TIMESTAMP(3) AND u.status = 'active' LIMIT 1`,
    [sessionTokenHash(token)],
  );
  const user = rows[0];
  if (!user) return null;
  const joinedAt = user.created_at instanceof Date ? user.created_at : new Date(user.created_at);
  return {
    id: String(user.id),
    email: user.email,
    role: user.role,
    displayName: user.profile_name?.trim() || (user.role === "admin" ? "مدیر" : user.email),
    createdAt: Number.isFinite(joinedAt.getTime()) ? joinedAt.toISOString() : null,
  };
}

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(async () => {
  return await loadSessionUser();
});

// A client cannot choose the target user or role: both come from the verified session.
export const updateProfileNameFn = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        displayName: z
          .string()
          .trim()
          .min(2)
          .max(180)
          // eslint-disable-next-line no-control-regex -- Rejecting ASCII control characters is intentional.
          .refine((name) => !/[\u0000-\u001f\u007f]/u.test(name), {
            message: "نام شامل کاراکتر نامعتبر است.",
          }),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const user = await loadSessionUser();
    if (!user) throw new Error("برای ویرایش پروفایل ابتدا وارد شوید.");
    if (user.role === "admin") {
      throw new Error("ویرایش پروفایل مدیر از این بخش مجاز نیست.");
    }
    if (user.role === "individual" && data.displayName.length > 120) {
      throw new Error("نام کاربری نباید بیشتر از ۱۲۰ کاراکتر باشد.");
    }
    if (data.displayName === user.displayName) return { displayName: user.displayName };

    const sql =
      user.role === "individual"
        ? "UPDATE individual_profiles SET display_name = ? WHERE user_id = ?"
        : "UPDATE business_profiles SET business_name = ? WHERE user_id = ?";
    try {
      const [result] = await getPool().execute<ResultSetHeader>(sql, [data.displayName, user.id]);
      if (result.affectedRows !== 1) throw new Error("PROFILE_ROW_MISSING");
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      console.error("Profile name update failed", {
        role: user.role,
        code: typeof code === "string" ? code : "UNKNOWN",
      });
      throw new Error("به‌روزرسانی نام انجام نشد؛ دوباره تلاش کنید.");
    }
    return { displayName: data.displayName };
  });

export const registerUserFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().max(254),
      password: z.string().min(8).max(256),
      name: z.string().trim().min(2).max(120),
      role: z.enum(["individual", "business"]),
    }),
  )
  .handler(async ({ data }) => {
    const role = validatePublicRole(data.role);
    const email = normalizeEmail(data.email);
    await checkAuthRateLimit("register", email);
    const passwordHash = await hashPassword(data.password);
    const connection = await getPool().getConnection();
    let id: string;
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute<ResultSetHeader>(
        "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
        [email, passwordHash, role],
      );
      id = String(result.insertId);
      if (role === "individual") {
        await connection.execute(
          "INSERT INTO individual_profiles (user_id, display_name) VALUES (?, ?)",
          [id, data.name.trim()],
        );
      } else {
        await connection.execute(
          "INSERT INTO business_profiles (user_id, business_name) VALUES (?, ?)",
          [id, data.name.trim()],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if ((error as { code?: string }).code === "ER_DUP_ENTRY")
        throw new Error("این ایمیل قبلاً ثبت شده است.");
      throw error;
    } finally {
      connection.release();
    }
    const token = await createSession(id!);
    setLoginCookie(token, false);
    return { role };
  });

export const loginUserFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().max(254),
      password: z.string().min(1).max(256),
      rememberMe: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const email = normalizeEmail(data.email);
    await checkAuthRateLimit("login", email);
    const [rows] = await getPool().execute<UserRow[]>(
      "SELECT id, email, role, status, password_hash FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const user = rows[0];
    const matches = user ? await verifyPassword(data.password, user.password_hash) : false;
    if (!user || !matches || user.status !== "active") {
      throw new Error("ایمیل یا رمز عبور نادرست است.");
    }
    const token = await createSession(String(user.id), data.rememberMe);
    setLoginCookie(token, data.rememberMe);
    return { role: user.role };
  });

export const logoutUserFn = createServerFn({ method: "POST" }).handler(async () => {
  const token = getCookie(cookieName);
  try {
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      await getPool().execute(
        "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE token_hash = ?",
        [sessionTokenHash(token)],
      );
    }
  } finally {
    // Remove the browser token even if the MySQL service becomes unavailable.
    deleteCookie(cookieName, cookieOptions);
  }
  return { ok: true };
});
