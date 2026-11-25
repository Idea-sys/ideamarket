import { describe, expect, it } from "vitest";
import { persianIdeaDate } from "@/lib/idea-format";

describe("date formatting", () => {
  it("formats a real UTC timestamp in the Persian calendar", () => {
    expect(persianIdeaDate("2026-11-25T12:00:00.000Z")).toContain("۱۴۰۵");
  });
  it("does not crash when the timestamp is missing", () => {
    expect(persianIdeaDate("")).toBe("تاریخ نامشخص");
    expect(persianIdeaDate("invalid-date")).toBe("تاریخ نامشخص");
  });
});
