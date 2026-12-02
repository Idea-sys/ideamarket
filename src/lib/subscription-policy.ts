/** Pure subscription policy shared by UI, server and tests. Only the server can grant entitlements. */
export type PlanCode = "free" | "trial-pro" | "pro" | "enterprise";
export type SubscriptionStatus = "pending" | "active" | "expired" | "cancelled";
export const FREE_BUSINESS_SAVE_LIMIT = 10;
export const PREMIUM_BUSINESS_SAVE_LIMIT = 100;
export const PAID_REQUESTS_PER_DAY = 3;

export const PLAN_FEATURES: Record<PlanCode, readonly string[]> = {
  free: ["مشاهده شاخص تجمیعی علاقه مخاطبان", "مدیریت پروفایل کسب‌وکار"],
  "trial-pro": ["دوره آزمایشی ۱۴ روزه", "نمایش شاخص علاقه مخاطبان"],
  pro: ["مشاهده ایده‌های منتخب و جزئیات", "آمار تحلیلی ۳۰ روزه", "ذخیره تا ۱۰۰ ایده"],
  enterprise: [
    "تمام امکانات حرفه‌ای فعلی",
    "مشاهده جزئیات ایده‌ها",
    "آمار تحلیلی و مدیریت ایده‌های ذخیره‌شده",
  ],
};

export function isPremiumActive(
  status: SubscriptionStatus,
  code: string,
  expiresAt: string | null,
  now = Date.now(),
): boolean {
  return (
    status === "active" &&
    ["trial-pro", "pro", "enterprise"].includes(code) &&
    expiresAt !== null &&
    Number.isFinite(Date.parse(expiresAt)) &&
    Date.parse(expiresAt) > now
  );
}

/** Paid plans require verified provider evidence, not merely status='active' in SQL. */
export function hasVerifiedPremiumEntitlement(
  status: SubscriptionStatus,
  code: string,
  expiresAt: string | null,
  paymentVerified: boolean,
  now = Date.now(),
): boolean {
  return isPremiumActive(status, code, expiresAt, now) && (code === "trial-pro" || paymentVerified);
}

export function canStartOneTimeTrial(
  usedTrial: boolean,
  hasActive: boolean,
  hasPending: boolean,
): boolean {
  return !usedTrial && !hasActive && !hasPending;
}

export function formatPlanMoney(amount: string | null, currency: string | null): string {
  if (amount === null || currency === null) return "قیمت تعیین نشده";
  // Decimal(18,2) from MySQL: do not use floating point to represent money.
  if (!/^\d{1,16}\.\d{2}$/.test(amount)) return "قیمت نامعتبر";
  const [integer, fraction] = amount.split(".") as [string, string];
  if (currency === "IRR") {
    const rials = BigInt(integer);
    if (fraction !== "00" || rials % 10n !== 0n) return `${rials.toLocaleString("fa-IR")} ریال`;
    return `${(rials / 10n).toLocaleString("fa-IR")} تومان`;
  }
  return `${BigInt(integer).toLocaleString("fa-IR")} ${currency}`;
}

export function statusText(status: SubscriptionStatus): string {
  return { pending: "در انتظار پرداخت", active: "فعال", expired: "منقضی", cancelled: "لغوشده" }[
    status
  ];
}
