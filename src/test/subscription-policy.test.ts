import { describe, expect, it } from "vitest";
import {
  canStartOneTimeTrial,
  formatPlanMoney,
  isPremiumActive,
  hasVerifiedPremiumEntitlement,
} from "@/lib/subscription-policy";

describe("subscription policy", () => {
  it("never grants premium to pending payments or expired trials", () => {
    const future = new Date(Date.now() + 60000).toISOString();
    expect(isPremiumActive("pending", "pro", future)).toBe(false);
    expect(isPremiumActive("active", "trial-pro", new Date(Date.now() - 60000).toISOString())).toBe(
      false,
    );
    expect(isPremiumActive("active", "pro", future)).toBe(true);
    expect(hasVerifiedPremiumEntitlement("active", "pro", future, false)).toBe(false);
    expect(hasVerifiedPremiumEntitlement("active", "pro", future, true)).toBe(true);
  });
  it("enforces once-only trial and renders server decimal money safely", () => {
    expect(canStartOneTimeTrial(true, false, false)).toBe(false);
    expect(canStartOneTimeTrial(false, false, false)).toBe(true);
    expect(formatPlanMoney("14900000.00", "IRR")).toBe("۱٬۴۹۰٬۰۰۰ تومان");
  });
});
