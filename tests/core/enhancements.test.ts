import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (file: string) => readFileSync(file, "utf8");

describe("E1 legacy profile safeguards (source checks; NOT live MySQL E2E)", () => {
  it("adds only additive schema fields and enables enterprise request without touching payments", () => {
    const sql = read("db/migrations/005_profiles_enterprise.sql");
    assert.match(sql, /ADD COLUMN industry VARCHAR\(160\)/);
    assert.match(sql, /ADD COLUMN avatar_path VARCHAR\(512\)/);
    assert.match(sql, /UPDATE subscription_plans SET enabled = TRUE WHERE code = 'enterprise'/);
    assert.doesNotMatch(sql, /DROP TABLE|DELETE FROM|TRUNCATE|UPDATE payments/);
    assert.match(
      read("src/server/subscriptions.server.ts"),
      /VALUES \(\?, \?, 'pending', \?, \?, \?\)/,
    );
  });
  it("retains private idea details for ideators/admin, with business access via directory", () => {
    const gate = read("src/server/business-access.server.ts");
    const directory = read("src/server/referrals.server.ts");
    assert.match(gate, /session\?\.role === "individual" \|\| session\?\.role === "admin"/);
    assert.match(directory, /requireRole\("business"\)/);
    assert.match(read("src/routes/api.idea-submissions.ts"), /current\.role !== "individual"/);
    assert.match(read("src/server/idea-create.server.ts"), /user\.role !== "individual"/);
  });
  it("gates catalog, details, image bytes, interactions and saved-ideas RPCs", () => {
    const ideas = read("src/server/ideas.functions.ts");
    const image = read("src/routes/api.idea-image.$id.ts");
    const social = read("src/server/idea-interactions.server.ts");
    const report = read("src/server/reports.server.ts");
    assert.ok((ideas.match(/mayViewIdeaCatalog/g) ?? []).length >= 3);
    assert.match(image, /mayViewIdeaCatalog\(user\)/);
    assert.ok((social.match(/requireIdeaCatalogAccess/g) ?? []).length >= 3);
    assert.match(report, /requireIdeaCatalogAccess\(user\)/);
    assert.match(read("src/routes/ideas.$id.tsx"), /getIdeaCatalogAccessFn/);
  });
  it("provides anonymous category-level interest pulse without titles and owner identifiers", () => {
    const source = read("src/server/profile-extras.server.ts");
    const pulse = source.slice(source.indexOf("export async function readBusinessInterestPulse"));
    assert.match(pulse, /GROUP BY cat\.id/);
    assert.match(pulse, /i\.status = 'approved'/);
    assert.match(pulse, /return rows\.map/);
    assert.doesNotMatch(pulse, /i\.title|i\.description|avatar_path|user\.email/);
  });
  it("derives recent activity from the logged-in user and existing event tables", () => {
    const source = read("src/server/profile-extras.server.ts");
    const activity = source.slice(
      source.indexOf("export async function readMyRecentActivity"),
      source.indexOf("interface PulseRow"),
    );
    for (const table of [
      "ideas",
      "idea_likes",
      "comments",
      "saved_ideas",
      "purchase_intents",
      "reports",
    ]) {
      assert.match(activity, new RegExp(`FROM ${table} AS`));
    }
    assert.match(activity, /\[user\.id, user\.id, user\.id, user\.id, user\.id, user\.id\]/);
    assert.match(read("src/routes/dashboard.tsx"), /getMyRecentActivityFn/);
  });
  it("requires password verification for email change and clears verification status", () => {
    const source = read("src/server/auth.functions.ts");
    const edit = source.slice(source.indexOf("export const updateProfileEmailFn"));
    assert.match(edit, /verifyPassword\(data\.currentPassword/);
    assert.match(edit, /checkAuthRateLimit/);
    assert.match(edit, /email_verified_at = NULL/);
    assert.match(edit, /token_hash <> \?/);
    assert.match(edit, /connection\.commit\(\)/);
  });
  it("protects avatar uploads with origin, size, MIME signature, private disk and own-session reads", () => {
    const route = read("src/routes/api.profile-avatar.ts");
    const server = read("src/server/profile-avatar.server.ts");
    assert.match(route, /isSameOriginRequest/);
    assert.match(route, /readLimitedBody/);
    assert.match(server, /validateIdeaImage/);
    assert.match(server, /profile-avatars/);
    assert.match(server, /user\.id !== requestedId/);
    assert.match(server, /Cache-Control": "private, no-store"/);
    assert.match(server, /avatarName\.test/);
  });
  it("uses real user counts instead of public ideas/categories on the homepage", () => {
    const src = read("src/routes/index.tsx");
    assert.match(src, /counts\.ideators/);
    assert.match(src, /counts\.businesses/);
    assert.doesNotMatch(src, /featured\.total\.toLocaleString/);
    assert.match(
      read("src/server/ideas.functions.ts"),
      /COUNT\(\*\) AS total FROM users WHERE role IN/,
    );
  });
  it("saves business industry and website through owner-scoped SQL", () => {
    const source = read("src/server/profile-extras.server.ts");
    const api = read("src/server/profile-extras.functions.ts");
    assert.match(
      source,
      /UPDATE business_profiles SET business_name = \?, industry = \?, website = \? WHERE user_id = \?/,
    );
    assert.match(api, /new URL\(value\)/);
    assert.match(api, /"http:"/);
    assert.match(api, /"https:"/);
    const business = read("src/routes/business.tsx");
    assert.match(business, /updateBusinessSettingsFn/);
    assert.match(business, /setIndustry/);
    assert.match(business, /setWebsite/);
  });
});
