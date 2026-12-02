/** Legacy paid subscriptions are no longer part of the active product model.
 * Creators/Admin access full idea details. Businesses see restricted idea metrics
 * only through the referral directory, which never returns creator contact data.
 */
import type { SessionUser } from "./auth.functions";
import { loadSessionUser } from "./auth-session.server";

export async function mayViewIdeaCatalog(user?: SessionUser | null): Promise<boolean> {
  const session = user === undefined ? await loadSessionUser() : user;
  return session?.role === "individual" || session?.role === "admin";
}

export async function requireIdeaCatalogAccess(user?: SessionUser | null): Promise<void> {
  if (!(await mayViewIdeaCatalog(user))) {
    throw new Error("مشاهده جزئیات کامل ایده‌ها برای این نقش مجاز نیست.");
  }
}

/** Compatibility for historical subscription read code. Never unlocks catalog. */
export async function hasVerifiedPaidIdeaAccess(_businessUserId: string): Promise<boolean> {
  return false;
}
