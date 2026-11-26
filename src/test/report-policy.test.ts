import { describe, it, expect } from "vitest";
import {
  canSubmitReport,
  cleanReportDetails,
  reportReason,
  validReviewAction,
} from "@/lib/report-policy";

describe("report policy", () => {
  it("accepts valid accounts and sanitizes bounded report details", () => {
    expect(canSubmitReport("business")).toBe(true);
    expect(canSubmitReport("admin")).toBe(false);
    expect(cleanReportDetails("  توضیح گزارش  ")).toBe("توضیح گزارش");
    expect(cleanReportDetails("bad\u0000value")).toBeNull();
    expect(cleanReportDetails("x".repeat(501))).toBeNull();
  });
  it("only allows reviewed outcomes with explicit actions", () => {
    expect(validReviewAction("resolved", "hide")).toBe(true);
    expect(validReviewAction("dismissed", "none")).toBe(true);
    expect(validReviewAction("resolved", "none")).toBe(false);
    expect(reportReason("misleading", "")).toBe("اطلاعات گمراه‌کننده");
  });
});
