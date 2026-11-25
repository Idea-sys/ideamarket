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

export type SessionUser = Pick<UserRow, "id" | "email" | "role">;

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
  const [rows] = await getPool().execute<UserRow[]>(
    `SELECT u.id, u.email, u.role, u.status
       FROM sessions AS s INNER JOIN users AS u ON s.user_id = u.id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL
        AND s.expires_at > UTC_TIMESTAMP(3) AND u.status = 'active' LIMIT 1`,
    [sessionTokenHash(token)],
  );
  const u = rows[0];
  return u ? { id: String(u.id), email: u.email, role: u.role } : null;
}

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(async () => {
  return await loadSessionUser();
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
