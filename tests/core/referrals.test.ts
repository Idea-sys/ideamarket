import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizePhone, validPhone } from "../../src/lib/contact-policy.ts";
import { splitStatements } from "../../scripts/migrate.mjs";

const read = (file: string) => readFileSync(file, "utf8");

describe("E2 referral workflow: source and unit safeguards (NOT live MySQL E2E)", () => {
  it("normalizes Persian and Arabic digits, preserving the leading local zero", () => {
    assert.equal(normalizePhone("۰۹۱۲-۳۴۵ ۶۷۸۹"), "09123456789");
    assert.equal(normalizePhone("٠٩١٢٣٤٥٦٧٨٩"), "09123456789");
    assert.equal(normalizePhone("+98 (912) 345-6789"), "+989123456789");
    assert.ok(validPhone("09123456789"));
    assert.ok(validPhone("+989123456789"));
    assert.equal(validPhone("foo"), false);
    assert.equal(validPhone("+1-555-123"), false);
    assert.equal(validPhone("++989123456789"), false);
  });

  it("adds only backward-compatible contact and introduction fields, not fabricated payments", () => {
    const sql = read("db/migrations/006_contact_referrals.sql");
    assert.equal(splitStatements(sql).length, 3);
    assert.match(sql, /ADD COLUMN phone VARCHAR\(20\) NULL/);
    assert.match(
      sql,
      /contact_preference ENUM\('none','email','phone','both'\) NOT NULL DEFAULT 'none'/,
    );
    assert.match(sql, /ownership_confirmed BOOLEAN NOT NULL DEFAULT FALSE/);
    assert.match(sql, /approved_email VARCHAR\(254\) NULL/);
    assert.match(sql, /approved_phone VARCHAR\(20\) NULL/);
    assert.match(sql, /responded_at DATETIME/);
    assert.doesNotMatch(
      sql,
      /DROP TABLE|TRUNCATE|DELETE FROM|UPDATE payments|INSERT INTO payments/,
    );
  });

  it("requires a phone at registration and lets existing users opt into contact channels", () => {
    const auth = read("src/server/auth.functions.ts");
    const form = read("src/routes/register.tsx");
    const contact = read("src/server/referrals.server.ts");
    assert.match(form, /name="phone"/);
    assert.match(form, /validPhone/);
    assert.match(auth, /phone: z\.string\(\)\.trim\(\)\.refine\(validPhone/);
    assert.match(auth, /INSERT INTO users \(email, password_hash, role, phone\)/);
    assert.match(contact, /contact_preference/);
    assert.match(contact, /preference === "phone" \|\| preference === "both"/);
  });

  it("never returns creator email, phone, owner ID or description from the business directory", () => {
    const src = read("src/server/referrals.server.ts");
    const catalog = src.slice(
      src.indexOf("export async function readBusinessIdeaDirectory"),
      src.indexOf("export async function readSentIntroductions"),
    );
    assert.match(catalog, /requireRole\("business"\)/);
    assert.match(catalog, /i\.status = 'approved'/);
    assert.match(catalog, /owner\.role = 'individual'/);
    assert.match(catalog, /INSTR\(i\.title, \?\)/);
    assert.match(catalog, /i\.category_id = \?/);
    assert.match(catalog, /likes DESC/);
    assert.match(catalog, /i\.created_at DESC/);
    assert.doesNotMatch(
      catalog,
      /i\.description|owner\.email|owner\.phone|approved_email|approved_phone|avatar_path/,
    );
  });

  it("requires an active business, approved idea, rate limit and duplicate protection for requests", () => {
    const src = read("src/server/referrals.server.ts");
    const request = src.slice(
      src.indexOf("export async function requestIntroduction"),
      src.indexOf("export async function answerIntroduction"),
    );
    assert.match(request, /requireRole\("business"\)/);
    assert.match(request, /await connection\.beginTransaction\(\)/);
    assert.match(request, /role = 'business' AND status = 'active' FOR UPDATE/);
    assert.match(request, /WHERE id = \? FOR UPDATE/);
    assert.match(request, /idea\.status !== "approved"/);
    assert.match(request, /business_user_id = \? AND idea_id = \? LIMIT 1/);
    assert.match(request, /INTERVAL 1 DAY/);
    assert.match(request, /INSERT INTO business_inquiries/);
    assert.match(request, /await connection\.commit\(\)/);
    assert.match(request, /await connection\.rollback\(\)/);
  });

  it("only the verified owner can accept and only accepted requests disclose a contact snapshot", () => {
    const src = read("src/server/referrals.server.ts");
    const accept = src.slice(
      src.indexOf("export async function answerIntroduction"),
      src.indexOf("export async function readMyContactSettings"),
    );
    const sent = src.slice(
      src.indexOf("export async function readSentIntroductions"),
      src.indexOf("export async function readReceivedIntroductions"),
    );
    const received = src.slice(
      src.indexOf("export async function readReceivedIntroductions"),
      src.indexOf("export async function requestIntroduction"),
    );
    assert.match(accept, /requireRole\("individual"\)/);
    assert.match(accept, /String\(inquiry\.owner_id\) !== owner\.id/);
    assert.match(accept, /inquiry\.status !== "pending"/);
    assert.match(accept, /choice\.contact_preference === "none"/);
    assert.match(accept, /approved_email = \?, approved_phone = \?/);
    assert.match(accept, /status = 'pending'/);
    assert.match(sent, /WHERE inquiry\.business_user_id = \?/);
    assert.match(sent, /row\.status === "answered"/);
    assert.match(sent, /: null/);
    assert.match(received, /WHERE i\.user_id = \?/);
    assert.match(received, /NULL AS approved_email, NULL AS approved_phone/);
  });

  it("lets only admins read referral status without claiming unverified revenue", () => {
    const backend = read("src/server/referrals.server.ts");
    const handler = backend.slice(backend.indexOf("export async function readAdminIntroductions"));
    const panel = read("src/components/im/AdminIntroductions.tsx");
    const admin = read("src/routes/admin.tsx");
    assert.match(handler, /admin\.role !== "admin"/);
    assert.match(handler, /introduction_fee_status/);
    assert.match(panel, /بدون صورتحساب/);
    assert.match(admin, /<AdminIntroductions \/>/);
    assert.doesNotMatch(handler, /UPDATE payments|INSERT INTO payments|UPDATE business_inquiries/);
  });

  it("hides subscription UI and paid business idea routes", () => {
    const nav = read("src/components/im/Layout.tsx");
    const business = read("src/routes/business.tsx");
    const gate = read("src/server/business-access.server.ts");
    const functions = read("src/server/subscriptions.functions.ts");
    assert.match(nav, /user\?\.role === "business"\s*\?\s*item\.to === "\/"/);
    assert.doesNotMatch(nav, /to="\/pricing"/);
    assert.doesNotMatch(business, /getMySubscriptionFn|getBusinessInsightsFn|\/checkout|\/pricing/);
    assert.match(business, /getBusinessIdeaDirectoryFn/);
    assert.match(business, /getSentIntroductionsFn/);
    assert.match(gate, /session\?\.role === "individual" \|\| session\?\.role === "admin"/);
    assert.match(functions, /ثبت اشتراک غیرفعال است/);
    assert.match(read("src/routes/pricing.tsx"), /throw redirect\(\{ to: "\/" \}\)/);
    assert.match(read("src/routes/checkout.tsx"), /throw redirect\(\{ to: "\/" \}\)/);
  });

  it("shows featured ideas only to registered users and changes homepage labels", () => {
    const home = read("src/routes/index.tsx");
    assert.match(home, /access\.role !== "guest" &&/);
    assert.match(home, /access\.role === "business"/);
    assert.match(home, /counts\.ideators/);
    assert.match(home, /counts\.businesses/);
    assert.match(home, /ایده‌پرداز\s*<\/span>/);
    assert.match(home, /کسب‌وکار\s*<\/span>/);
  });

  it("requires a claimed idea's owner tick both in browser and server upload", () => {
    const form = read("src/routes/ideas.new.tsx");
    const upload = read("src/routes/api.idea-submissions.ts");
    const service = read("src/server/idea-create.server.ts");
    assert.match(form, /<input\s+type="checkbox"\s+checked=\{ownershipConfirmed\}/);
    assert.match(form, /ownershipConfirmed[\s\S]*?String\(ownershipConfirmed\)/);
    assert.match(form, /!ownershipConfirmed/);
    assert.match(upload, /form\.get\("ownershipConfirmed"\) !== "true"/);
    assert.match(upload, /current\.role !== "individual"/);
    assert.match(service, /ownershipConfirmed: z\.literal\(true\)/);
    assert.match(service, /ownership_confirmed/);
    assert.match(service, /user\.role !== "individual"/);
  });
});
