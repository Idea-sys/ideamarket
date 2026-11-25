import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { persianMembershipDate, profileInitial } from "../../src/lib/profile-format.ts";

const source = (path: string) => readFileSync(path, "utf8");

describe("authenticated identity integration (unit/structural, not database E2E)", () => {
  it("uses the actual Persian name for the avatar initial", () => {
    assert.equal(profileInitial("آرین سوری", "arin@example.com"), "آ");
    assert.equal(profileInitial("  شرکت الف", "business@example.com"), "ش");
  });
  it("uses account email only when the profile name is absent", () => {
    assert.equal(profileInitial("", "sara@example.com"), "S");
    assert.equal(profileInitial("  ", "  "), "؟");
  });
  it("formats real UTC membership dates in the Persian calendar", () => {
    const formatted = persianMembershipDate("2026-11-25T12:00:00.000Z");
    assert.equal(
      formatted,
      new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(new Date("2026-11-25T12:00:00.000Z")),
    );
    assert.notEqual(formatted, "نامشخص");
  });
  it("handles missing/invalid dates safely", () => {
    assert.equal(persianMembershipDate(null), "نامشخص");
    assert.equal(persianMembershipDate("invalid"), "نامشخص");
  });
  it("reads actual role-specific profile names via session-scoped SQL", () => {
    const code = source("src/server/auth.functions.ts");
    assert.match(code, /LEFT JOIN individual_profiles AS ip ON ip\.user_id = u\.id/);
    assert.match(code, /LEFT JOIN business_profiles AS bp ON bp\.user_id = u\.id/);
    assert.match(code, /THEN ip\.display_name/);
    assert.match(code, /THEN bp\.business_name/);
    assert.match(code, /s\.token_hash = \?/);
    assert.match(code, /s\.revoked_at IS NULL/);
    assert.match(code, /s\.expires_at > UTC_TIMESTAMP\(3\)/);
    assert.match(code, /u\.status = 'active'/);
    assert.match(code, /sessionTokenHash\(token\)/);
    assert.match(code, /createdAt: Number\.isFinite/);
    assert.doesNotMatch(
      code.slice(
        code.indexOf("async function loadSessionUser"),
        code.indexOf("export const getCurrentUserFn"),
      ),
      /password_hash/,
    );
  });
  it("updates only the logged-in role's record using bound parameters", () => {
    const code = source("src/server/auth.functions.ts");
    const edit = code.slice(
      code.indexOf("export const updateProfileNameFn"),
      code.indexOf("export const registerUserFn"),
    );
    assert.match(edit, /const user = await loadSessionUser\(\)/);
    assert.match(edit, /z\s*\.object\([\s\S]*\)\s*\.strict\(\)/);
    assert.match(edit, /user\.role === "admin"/);
    assert.match(edit, /UPDATE individual_profiles SET display_name = \? WHERE user_id = \?/);
    assert.match(edit, /UPDATE business_profiles SET business_name = \? WHERE user_id = \?/);
    assert.match(edit, /\[data\.displayName, user\.id\]/);
    assert.doesNotMatch(edit, /data\.userId|data\.user_id/);
  });
  it("dashboard identity is never taken from sample content", () => {
    const dashboard = source("src/routes/dashboard.tsx");
    assert.doesNotMatch(dashboard, /@\/data\/sample|سارا محمدی|sara@example\.com/);
    assert.match(dashboard, /currentUser\.email/);
    assert.match(dashboard, /profileInitial\(displayName, currentUser\.email\)/);
    assert.match(dashboard, /persianMembershipDate\(currentUser\.createdAt\)/);
    assert.match(dashboard, /updateProfileNameFn/);
  });
  it("business settings and navigation show authenticated names, not fake identity", () => {
    const business = source("src/routes/business.tsx");
    const nav = source("src/components/im/Layout.tsx");
    assert.doesNotMatch(business, /defaultValue="نوآوران سبز"|defaultValue="info@novavaran\.ir"/);
    assert.match(business, /currentUser\.displayName/);
    assert.match(business, /value=\{currentUser\.email\}\s+readOnly/);
    assert.match(nav, /user\.displayName/);
    assert.match(nav, /user\.role === "admin"\s*\?\s*"\/admin"/);
  });
});
