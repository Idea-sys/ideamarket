import { createHash } from "node:crypto";

export const AUTH_WINDOW_MS = 15 * 60 * 1000;
export type AuthAction = "login" | "register";

// A stable fingerprint for an email *in a specific 15-minute UTC window*.
// This is a deterministic server-side key, not a substitute for protecting the DB.
export function authRateLimitKey(
  action: AuthAction,
  normalizedEmail: string,
  at = Date.now(),
): Buffer {
  if (action !== "login" && action !== "register") throw new Error("Invalid authentication action");
  if (!Number.isFinite(at) || at < 0) throw new Error("Invalid timestamp");
  if (typeof normalizedEmail !== "string" || !normalizedEmail) throw new Error("Invalid email");
  const windowNumber = Math.floor(at / AUTH_WINDOW_MS);
  return createHash("sha256").update(`${action}\0${normalizedEmail}\0${windowNumber}`).digest();
}
