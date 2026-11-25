import { describe, expect, it } from "vitest";
import { canModerateIdea, isValidRejectionReason } from "@/lib/moderation-policy";

describe("moderation policy", () => {
  it("restricts decisions to pending ideas", () => {
    expect(canModerateIdea("pending", "approved")).toBe(true);
    expect(canModerateIdea("pending", "rejected")).toBe(true);
    expect(canModerateIdea("approved", "rejected")).toBe(false);
    expect(canModerateIdea("rejected", "approved")).toBe(false);
    expect(canModerateIdea("hidden", "approved")).toBe(false);
  });
  it("validates the rejection rationale", () => {
    expect(isValidRejectionReason("نامشخص")).toBe(false);
    expect(isValidRejectionReason("توضیح کامل برای رد درخواست")).toBe(true);
    expect(isValidRejectionReason("valid text\nwith a newline")).toBe(false);
  });
});
