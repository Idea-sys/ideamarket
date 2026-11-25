/** MySQL-backed, fixed-window authentication throttling (shared across Node workers). */
import type { RowDataPacket } from "mysql2";
import { getPool } from "./db.server";

import { authRateLimitKey, type AuthAction } from "./rate-limit-key";
const MAX_ATTEMPTS = { login: 10, register: 4 } as const;

interface CountRow extends RowDataPacket {
  attempts: number;
}

/** Count *all* authentication attempts before verifying credentials. Failure to query MySQL fails closed. */
export async function checkAuthRateLimit(
  action: AuthAction,
  normalizedEmail: string,
): Promise<void> {
  const digest = authRateLimitKey(action, normalizedEmail);
  const pool = getPool();
  await pool.execute(
    `INSERT INTO auth_rate_limits (action, key_hash, attempts, expires_at)
     VALUES (?, ?, 1, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 16 MINUTE))
     ON DUPLICATE KEY UPDATE attempts = attempts + 1`,
    [action, digest],
  );
  const [rows] = await pool.execute<CountRow[]>(
    "SELECT attempts FROM auth_rate_limits WHERE action = ? AND key_hash = ? LIMIT 1",
    [action, digest],
  );
  if (!rows[0] || rows[0].attempts > MAX_ATTEMPTS[action]) {
    throw new Error("تعداد تلاش‌ها زیاد است. لطفاً ۱۵ دقیقه دیگر دوباره تلاش کنید.");
  }
}
