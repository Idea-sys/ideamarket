import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  canComment,
  canReact,
  cleanComment,
  COMMENT_MAX_LENGTH,
  COMMENT_PER_MINUTE,
} from "../../src/lib/interaction-policy.ts";

const read = (path: string) => readFileSync(path, "utf8");

describe("phase 4 social interactions (isolated / structural, not MySQL E2E)", () => {
  it("permits only individual and business accounts to comment", () => {
    assert.equal(canComment("individual"), true);
    assert.equal(canComment("business"), true);
    assert.equal(canComment("admin"), false);
    assert.equal(canComment(null), false);
  });
  it("blocks reactions on own ideas and disallows guests/admin", () => {
    assert.equal(canReact("individual", false), true);
    assert.equal(canReact("business", false), true);
    assert.equal(canReact("individual", true), false);
    assert.equal(canReact("business", true), false);
    assert.equal(canReact("admin", false), false);
    assert.equal(canReact(null, false), false);
  });
  it("trims comments, enforces limits, allows Persian and line breaks", () => {
    assert.equal(cleanComment("   نظر مفید    "), "نظر مفید");
    assert.equal(cleanComment("   "), null);
    assert.equal(cleanComment("ab"), null);
    assert.equal(cleanComment("a".repeat(COMMENT_MAX_LENGTH)), "a".repeat(COMMENT_MAX_LENGTH));
    assert.equal(cleanComment("a".repeat(COMMENT_MAX_LENGTH + 1)), null);
    assert.equal(cleanComment("خط اول\nخط دوم"), "خط اول\nخط دوم");
    assert.equal(cleanComment("hello\u0000world"), null);
    assert.equal(cleanComment("hello\u007fworld"), null);
  });
  it("does not expose database or cookie access to client imports", () => {
    const wrappers = read("src/server/idea-interactions.functions.ts");
    assert.match(wrappers, /createServerFn\(\{ method: "GET" \}\)/);
    assert.match(wrappers, /createServerFn\(\{ method: "POST" \}\)/);
    assert.match(wrappers, /await import\("\.\/idea-interactions\.server"\)/);
    assert.doesNotMatch(wrappers, /getPool|loadSessionUser|mysql2|INSERT INTO|DELETE FROM/);
    const ui = read("src/components/im/IdeaInteractions.tsx");
    assert.doesNotMatch(ui, /from "@\/server\/idea-interactions\.server"/);
    assert.match(ui, /getIdeaInteractionFn/);
    assert.match(ui, /addIdeaCommentFn/);
  });
  it("binds authenticated actor and fixed SQL identifiers, never accepts a userId", () => {
    const source = read("src/server/idea-interactions.server.ts");
    assert.match(source, /const user = await loadSessionUser\(\)/);
    assert.match(source, /const reactionTables: Record<ReactionKind,/);
    assert.match(source, /INSERT IGNORE INTO \$\{table\} \(idea_id, user_id\) VALUES \(\?, \?\)/);
    assert.match(source, /DELETE FROM \$\{table\} WHERE idea_id = \? AND user_id = \?/);
    assert.match(source, /\[ideaId, user\.id\]/);
    const wrapper = read("src/server/idea-interactions.functions.ts");
    assert.doesNotMatch(wrapper, /authorId|userId|actorId/);
    assert.match(wrapper, /\.strict\(\)/);
  });
  it("restricts all social reads to approved ideas with active owners", () => {
    const source = read("src/server/idea-interactions.server.ts");
    assert.ok((source.match(/i\.status = 'approved'/g) ?? []).length >= 3);
    assert.ok((source.match(/owner\.status = 'active'/g) ?? []).length >= 2);
    assert.match(source, /c\.status = 'visible'/);
    assert.match(source, /u\.status = 'active'/);
  });
  it("enforces a per-account comment throttle under a MySQL row lock and transaction", () => {
    const source = read("src/server/idea-interactions.server.ts");
    assert.equal(COMMENT_PER_MINUTE, 5);
    assert.match(source, /await connection\.beginTransaction\(\)/);
    assert.match(source, /FOR UPDATE/);
    assert.match(source, /DATE_SUB\(UTC_TIMESTAMP\(3\), INTERVAL 1 MINUTE\)/);
    assert.match(source, /await connection\.commit\(\)/);
    assert.match(source, /await connection\.rollback\(\)/);
    assert.match(source, /connection\.release\(\)/);
  });
  it("never presents purchase intent as an order/payment and uses persisted counts", () => {
    const ui = read("src/components/im/IdeaInteractions.tsx");
    assert.match(ui, /پرداخت یا قرارداد محسوب\s+نمی‌شود/);
    assert.match(ui, /setIdeaReactionFn/);
    assert.match(ui, /client\.setQueryData/);
    const controls = read("src/components/im/ui.tsx");
    assert.doesNotMatch(controls, /علاقه ثبت شد \(نمایشی\)/);
    const foundation = read("db/migrations/001_foundation.sql");
    for (const name of ["idea_likes", "comments", "saved_ideas", "purchase_intents"]) {
      assert.match(foundation, new RegExp(`CREATE TABLE ${name}\\s*\\(`));
    }
  });
  it("saves are owner-scoped and do not reveal pending/rejected ideas", () => {
    const source = read("src/server/ideas.functions.ts");
    const scoped = source.slice(
      source.indexOf("export const getSavedIdeasFn"),
      source.indexOf("const searchSchema"),
    );
    assert.match(scoped, /saved\.user_id = \?/);
    assert.match(scoped, /i\.status = 'approved'/);
    assert.match(scoped, /user\.id/);
    const dashboard = read("src/routes/dashboard.tsx");
    const business = read("src/routes/business.tsx");
    assert.match(dashboard, /getSavedIdeasFn\(\)/);
    assert.doesNotMatch(business, /getSavedIdeasFn\(\)/);
    assert.match(business, /getBusinessIdeaDirectoryFn/);
    assert.doesNotMatch(business, /@\/data\/sample/);
  });
});
