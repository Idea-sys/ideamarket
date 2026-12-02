import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FREE_BUSINESS_SAVE_LIMIT,
  PREMIUM_BUSINESS_SAVE_LIMIT,
  PAID_REQUESTS_PER_DAY,
  PLAN_FEATURES,
  canStartOneTimeTrial,
  formatPlanMoney,
  isPremiumActive,
  hasVerifiedPremiumEntitlement,
  statusText,
} from "../../src/lib/subscription-policy.ts";

const read = (file: string) => readFileSync(file, "utf8");

describe("archived phase 6 subscription safeguards (inactive model; NOT MySQL/browser E2E)", () => {
  it("treats free business access as the default and only active unexpired premium as premium", () => {
    const future = new Date(Date.now() + 86400_000).toISOString();
    const past = new Date(Date.now() - 86400_000).toISOString();
    assert.equal(isPremiumActive("active", "trial-pro", future), true);
    assert.equal(isPremiumActive("active", "pro", future), true);
    assert.equal(isPremiumActive("active", "enterprise", future), true);
    assert.equal(isPremiumActive("pending", "pro", future), false);
    assert.equal(isPremiumActive("cancelled", "pro", future), false);
    assert.equal(isPremiumActive("active", "free", future), false);
    assert.equal(isPremiumActive("active", "trial-pro", past), false);
    assert.equal(isPremiumActive("active", "pro", null), false);
    assert.equal(hasVerifiedPremiumEntitlement("active", "pro", future, false), false);
    assert.equal(hasVerifiedPremiumEntitlement("active", "pro", future, true), true);
    assert.equal(hasVerifiedPremiumEntitlement("active", "trial-pro", future, false), true);
    assert.equal(FREE_BUSINESS_SAVE_LIMIT, 10);
    assert.equal(PREMIUM_BUSINESS_SAVE_LIMIT, 100);
    assert.equal(PAID_REQUESTS_PER_DAY, 3);
  });
  it("does not offer a repeat free trial or a trial while a request is pending", () => {
    assert.equal(canStartOneTimeTrial(false, false, false), true);
    assert.equal(canStartOneTimeTrial(true, false, false), false);
    assert.equal(canStartOneTimeTrial(false, true, false), false);
    assert.equal(canStartOneTimeTrial(false, false, true), false);
  });
  it("uses decimal-safe currency display and honest status labels", () => {
    assert.equal(formatPlanMoney("4900000.00", "IRR"), "۴۹۰٬۰۰۰ تومان");
    assert.equal(formatPlanMoney("0.00", "IRR"), "۰ تومان");
    assert.equal(formatPlanMoney(null, null), "قیمت تعیین نشده");
    assert.equal(statusText("pending"), "در انتظار پرداخت");
    assert.match(PLAN_FEATURES.enterprise.join(" "), /امکانات حرفه‌ای/);
    assert.doesNotMatch(PLAN_FEATURES.enterprise.join(" "), /Excel|تیمی/);
  });
  it("seeds plans in a separate non-destructive, auditable migration", () => {
    const sql = read("db/migrations/004_subscription_catalog.sql");
    assert.match(sql, /INSERT IGNORE INTO subscription_plans/);
    assert.match(sql, /ADD COLUMN quoted_amount/);
    assert.match(sql, /ADD COLUMN quoted_currency/);
    assert.match(sql, /ADD COLUMN quoted_duration_days/);
    assert.match(sql, /'trial-pro'/);
    assert.match(sql, /'pro'/);
    assert.match(sql, /'enterprise'/);
    assert.doesNotMatch(sql, /DELETE FROM|DROP TABLE|TRUNCATE|UPDATE payments/);
    assert.match(read("db/migrations/001_foundation.sql"), /CREATE TABLE payments/);
  });
  it("limits all writes to validated RPC handlers with server-only dynamic imports", () => {
    const rpc = read("src/server/subscriptions.functions.ts");
    assert.match(rpc, /z\.enum\(\["pro", "enterprise"\]\)/);
    assert.match(rpc, /await import\("\.\/subscriptions\.server"\)/);
    assert.match(rpc, /createServerFn\(\{ method: "POST" \}\)/);
    assert.doesNotMatch(rpc, /getPool\(|loadSessionUser\(|mysql2|INSERT INTO/);
  });
  it("rechecks role for all private reads and writes", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /user\.role !== "business"/);
    assert.match(src, /user\.role !== "admin"/);
    assert.match(
      src,
      /export async function readBusinessSubscription\([\s\S]*?requireBusiness\(\)/,
    );
    assert.match(
      src,
      /export async function readPremiumBusinessInsights\([\s\S]*?requireBusiness\(\)/,
    );
    assert.match(src, /export async function readAdminSubscriptions\([\s\S]*?requireAdmin\(\)/);
    assert.doesNotMatch(
      read("src/server/subscriptions.functions.ts"),
      /businessUserId\s*:\s*z|userId\s*:\s*z/,
    );
  });
  it("locks business accounts and rejects duplicate active or pending subscriptions", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /role = 'business' AND status = 'active' FOR UPDATE/);
    assert.match(src, /await assertNoCurrentSubscription\(connection, user\.id\)/);
    assert.match(src, /PAID_REQUESTS_PER_DAY/);
    assert.match(src, /INTERVAL 1 DAY/);
    assert.match(src, /await connection\.beginTransaction\(\)/);
    assert.match(src, /await connection\.commit\(\)/);
    assert.match(src, /await connection\.rollback\(\)/);
    assert.match(src, /connection\.release\(\)/);
  });
  it("starts only zero-priced one-use trials with an expiry and no payment record", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /p\.code = 'trial-pro'/);
    assert.match(src, /plan\.amount !== "0\.00"/);
    assert.match(src, /INTERVAL \? DAY/);
    assert.match(src, /quoted_duration_days, starts_at, expires_at/);
    assert.doesNotMatch(src, /INSERT INTO payments|UPDATE payments SET status = 'verified'/);
  });
  it("keeps paid subscriptions pending until a real verified payment integration exists", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /VALUES \(\?, \?, 'pending', \?, \?, \?\)/);
    assert.match(src, /s\.quoted_amount/);
    assert.match(src, /s\.quoted_currency/);
    assert.match(src, /pay\.status = 'verified'/);
    assert.match(src, /pay\.verified_at IS NOT NULL/);
    assert.match(src, /pay\.provider_reference IS NOT NULL/);
    assert.match(src, /hasVerifiedPremiumEntitlement/);
    assert.doesNotMatch(src, /'active'.*requestPaidSubscription/);
    const checkout = read("src/routes/checkout.tsx");
    assert.match(checkout, /redirect/);
    assert.doesNotMatch(checkout, /پرداخت موفق انجام شد/);
  });
  it("enforces free/premium saved-idea limits in a database transaction", () => {
    const src = read("src/server/idea-interactions.server.ts");
    assert.match(src, /kind === "save" && active && user\.role === "business"/);
    assert.match(src, /FOR UPDATE/);
    assert.match(src, /SELECT COUNT\(\*\) AS total FROM saved_ideas/);
    assert.match(src, /businessSaveLimitFor/);
    assert.match(src, />= limit/);
    assert.match(src, /await connection\.commit\(\)/);
  });
  it("protects premium analytics server side and allows only public approved ideas", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /if \(!state\.paidAccess\) throw new Error/);
    assert.match(src, /i\.status = 'approved'/);
    assert.match(src, /owner\.status = 'active'/);
    assert.match(src, /INTERVAL 30 DAY/);
  });
  it("restricts admin queue and audits cancellations without approval", () => {
    const src = read("src/server/subscriptions.server.ts");
    assert.match(src, /export async function cancelAdminPendingSubscription/);
    assert.match(src, /await requireAdmin\(\)/);
    assert.match(
      src,
      /SELECT id, status, business_user_id FROM subscriptions WHERE id = \? FOR UPDATE/,
    );
    assert.match(src, /INSERT INTO admin_audit_logs/);
    assert.match(src, /cancel_subscription_request/);
    assert.doesNotMatch(src, /adminApprovePayment|manuallyVerifyPayment/);
  });
  it("retires old subscription storefront and preserves legacy billing records", () => {
    assert.match(read("src/routes/pricing.tsx"), /throw redirect/);
    assert.match(read("src/routes/checkout.tsx"), /throw redirect/);
    assert.doesNotMatch(read("src/routes/business.tsx"), /getMySubscriptionFn/);
    assert.doesNotMatch(read("src/routes/admin.tsx"), /<AdminSubscriptions \/>/);
    const functions = read("src/server/subscriptions.functions.ts");
    assert.match(functions, /ثبت اشتراک غیرفعال است/);
    assert.match(functions, /دوره آزمایشی اشتراک غیرفعال شده است/);
  });
});
