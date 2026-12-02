/** Session lookup is server-only. Never export this through a client-imported module. */
import { getCookie } from "@tanstack/react-start/server";
import type { RowDataPacket } from "mysql2";
import { getPool } from "./db.server";
import { sessionTokenHash } from "./security";
import type { SessionUser } from "./auth.functions";

const cookieName = process.env["NODE_ENV"] === "production" ? "__Host-im_session" : "im_session";

interface SessionRow extends RowDataPacket {
  id: string;
  email: string;
  role: SessionUser["role"];
  profile_name: string | null;
  avatar_path: string | null;
  phone: string | null;
  contact_preference: "none" | "email" | "phone" | "both";
  created_at: Date | string;
}

export async function loadSessionUser(): Promise<SessionUser | null> {
  const token = getCookie(cookieName);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [rows] = await getPool().execute<SessionRow[]>(
    `SELECT u.id, u.email, u.role, u.created_at, u.phone, u.contact_preference,
            CASE WHEN u.role = 'individual' THEN ip.display_name
                 WHEN u.role = 'business' THEN bp.business_name
                 ELSE NULL END AS profile_name,
            CASE WHEN u.role = 'individual' THEN ip.avatar_path
                 WHEN u.role = 'business' THEN bp.avatar_path
                 ELSE NULL END AS avatar_path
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
    avatarUrl: user.avatar_path ? `/api/profile-avatar/${user.id}` : null,
    phone: user.phone ?? null,
    contactPreference: user.contact_preference,
  };
}
