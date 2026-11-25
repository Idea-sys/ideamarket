import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitStatements } from "../../scripts/migrate.mjs";

const sql = readFileSync("db/migrations/001_foundation.sql", "utf8");
const rateLimitSql = readFileSync("db/migrations/002_auth_rate_limits.sql", "utf8");

describe("MySQL migration", () => {
  it("creates essential tables and primary uniqueness constraints", () => {
    for (const name of [
      "users",
      "sessions",
      "ideas",
      "categories",
      "idea_likes",
      "saved_ideas",
      "purchase_intents",
      "payments",
      "admin_audit_logs",
    ]) {
      assert.match(sql, new RegExp(`CREATE TABLE ${name} \\(`));
    }
    assert.match(sql, /PRIMARY KEY \(idea_id, user_id\)/);
    assert.match(sql, /FOREIGN KEY \(user_id\)/);
    assert.match(sql, /DEFAULT 'pending'/);
    assert.match(sql, /utf8mb4/);
  });
  it("splits migration statements without requiring multiStatements mode", () => {
    const statements = splitStatements(sql);
    assert.equal(statements.length, 18);
    assert.ok(statements.every((statement) => /CREATE TABLE/.test(statement)));
  });
  it("adds atomic MySQL-backed authentication throttling as a separate migration", () => {
    assert.equal(splitStatements(rateLimitSql).length, 1);
    assert.match(rateLimitSql, /CREATE TABLE auth_rate_limits/);
    assert.match(rateLimitSql, /PRIMARY KEY \(action, key_hash\)/);
    assert.match(rateLimitSql, /expires_at DATETIME/);
  });
  it("ensures there is no privileged signup or mock successful payment", () => {
    assert.doesNotMatch(sql, /DEFAULT 'verified'/);
    assert.doesNotMatch(sql, /DEFAULT 'admin'/);
  });
});
