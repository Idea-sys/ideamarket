import { describe, expect, it } from "vitest";
import { persianMembershipDate, profileInitial } from "@/lib/profile-format";

describe("profile presentation", () => {
  it("derives the initial from the authenticated display name", () => {
    expect(profileInitial("آرین سوری", "arin@example.com")).toBe("آ");
    expect(profileInitial("", "arin@example.com")).toBe("A");
    expect(profileInitial("", "")).toBe("؟");
  });
  it("uses Persian calendar dates and handles invalid input", () => {
    expect(persianMembershipDate("2026-11-25T12:00:00Z")).not.toBe("نامشخص");
    expect(persianMembershipDate(null)).toBe("نامشخص");
    expect(persianMembershipDate("bad-date")).toBe("نامشخص");
  });
});
