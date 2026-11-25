import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canModerateIdea, isValidRejectionReason } from "../../src/lib/moderation-policy.ts";

const read = (path: string) => readFileSync(path, "utf8");

describe("phase 3 admin moderation (unit and source checks, not MySQL E2E)", () => {
  it("allows approving or rejecting only pending ideas", () => {
    assert.equal(canModerateIdea("pending", "approved"), true);
    assert.equal(canModerateIdea("pending", "rejected"), true);
    for (const status of ["approved", "rejected", "hidden"] as const) {
      assert.equal(canModerateIdea(status, "approved"), false);
      assert.equal(canModerateIdea(status, "rejected"), false);
    }
  });
  it("requires a meaningful and bounded rejection reason", () => {
    assert.equal(isValidRejectionReason("   "), false);
    assert.equal(isValidRejectionReason("کوتاه"), false);
    assert.equal(isValidRejectionReason("توضیح معتبر برای دلیل رد"), true);
    assert.equal(isValidRejectionReason("a".repeat(501)), false);
    assert.equal(isValidRejectionReason("a".repeat(500)), true);
    assert.equal(isValidRejectionReason("valid reason\ncode"), false);
  });
  it("exposes typed RPC wrappers, not a database endpoint to the client", () => {
    const wrapper = read("src/server/admin.functions.ts");
    assert.match(wrapper, /createServerFn\(\{ method: "GET" \}\)/);
    assert.match(wrapper, /createServerFn\(\{ method: "POST" \}\)/);
    assert.match(wrapper, /\.validator\(decisionSchema\)/);
    assert.match(wrapper, /z\.discriminatedUnion\("decision"/);
    assert.match(wrapper, /await import\("\.\/admin-moderation\.server"\)/);
    assert.doesNotMatch(wrapper, /getPool|loadSessionUser|FROM ideas|UPDATE ideas/);
  });
  it("rechecks active admin session for every protected read and write", () => {
    const source = read("src/server/admin-moderation.server.ts");
    assert.match(source, /user\.role !== "admin"/);
    assert.match(source, /loadSessionUser\(\)/);
    assert.equal((source.match(/await requireAdmin\(\)/g) ?? []).length, 3);
    const ui = read("src/routes/admin.tsx");
    assert.match(ui, /user\?\.role !== "admin"/);
    assert.doesNotMatch(ui, /from "@\/server\/admin-moderation\.server"/);
  });
  it("takes a row lock, conditionally updates only pending rows, and writes the audit in one transaction", () => {
    const source = read("src/server/admin-moderation.server.ts");
    const start = source.indexOf("export async function moderatePendingIdea");
    const change = source.slice(start);
    assert.ok(start >= 0);
    assert.match(change, /await connection\.beginTransaction\(\)/);
    assert.match(change, /SELECT status FROM ideas WHERE id = \? FOR UPDATE/);
    assert.match(change, /canModerateIdea\(rows\[0\]!\.status, input\.decision\)/);
    assert.match(change, /UPDATE ideas SET status = \? WHERE id = \? AND status = 'pending'/);
    assert.match(change, /update\.affectedRows !== 1/);
    assert.match(change, /INSERT INTO admin_audit_logs/);
    assert.match(change, /await connection\.commit\(\)/);
    assert.match(change, /await connection\.rollback\(\)/);
    assert.match(change, /connection\.release\(\)/);
    assert.ok(
      change.indexOf("INSERT INTO admin_audit_logs") < change.indexOf("await connection.commit()"),
    );
  });
  it("keeps filters parameterized and removes fabricated admin figures", () => {
    const db = read("src/server/admin-moderation.server.ts");
    assert.match(db, /INSTR\(i\.title, \?\)/);
    assert.match(db, /i\.status = \?/);
    assert.match(db, /LIMIT \? OFFSET \?/);
    const ui = read("src/routes/admin.tsx");
    assert.doesNotMatch(ui, /@\/data\/sample|const reports = \[|const subs = \[/);
    assert.match(ui, /getAdminOverviewFn\(\)/);
    assert.match(ui, /moderateIdeaFn\(/);
  });
  it("lets admins inspect pending images without making them public to guests", () => {
    const route = read("src/routes/api.idea-image.$id.ts");
    assert.match(route, /loadSessionUser\(\)/);
    assert.match(route, /i\.status = 'approved' OR i\.user_id = \? OR \? = 'admin'/);
    assert.match(route, /user\?\.role \?\? ""/);
    assert.match(route, /Cache-Control": "private, no-store"/);
  });
  it("reuses existing audit log table without a new migration", () => {
    const foundation = read("db/migrations/001_foundation.sql");
    assert.match(foundation, /CREATE TABLE admin_audit_logs/);
    assert.match(foundation, /details JSON NULL/);
  });
});
