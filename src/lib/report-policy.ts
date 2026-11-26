/** Shared presentation and input policy. Database permissions are always enforced server-side. */
export const REPORT_CATEGORIES = [
  { value: "spam", label: "هرزنامه یا تبلیغات" },
  { value: "harassment", label: "توهین یا آزار" },
  { value: "misleading", label: "اطلاعات گمراه‌کننده" },
  { value: "copyright", label: "نقض حقوق مالکیت فکری" },
  { value: "other", label: "سایر موارد" },
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number]["value"];
export type ReportTarget = "idea" | "comment";
export type ReportStatus = "open" | "resolved" | "dismissed";
export const REPORT_DETAIL_MAX = 500;
export const REPORTS_PER_DAY = 10;

export function reportCategoryLabel(category: ReportCategory): string {
  return REPORT_CATEGORIES.find((item) => item.value === category)!.label;
}

/** Empty details are allowed, but controls and overlong content are not. */
export function cleanReportDetails(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length > REPORT_DETAIL_MAX) return null;
  for (const char of trimmed) {
    const code = char.charCodeAt(0);
    if ((code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127) return null;
  }
  return trimmed;
}

export function canSubmitReport(role: string | null): boolean {
  return role === "individual" || role === "business";
}

export function reportReason(category: ReportCategory, detail: string): string {
  const label = reportCategoryLabel(category);
  return detail ? `${label}\n${detail}` : label;
}

export function validReviewAction(decision: ReportStatus, action: "none" | "hide"): boolean {
  return (
    (decision === "dismissed" && action === "none") ||
    (decision === "resolved" && action === "hide")
  );
}
