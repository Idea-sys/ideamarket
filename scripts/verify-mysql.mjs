/** Destructive-test guard: verify reads, writes, sessions and rollback on a dedicated test database ONLY. */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";
import { getPool } from "../src/server/db.server.ts";
import { hashPassword, newSessionToken, sessionTokenHash } from "../src/server/security.ts";

const { DB_NAME, DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD } = process.env;
if (!DB_NAME || !/(?:^test_|_test$)/.test(DB_NAME)) {
  throw new Error("Refusing to write test data: DB_NAME must start with test_ or end with _test.");
}
if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined)
  throw new Error("Missing DB_HOST/DB_USER/DB_PASSWORD");
const db = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  charset: "utf8mb4",
  timezone: "Z",
  connectTimeout: 10_000,
  multipleStatements: false,
});
let inTransaction = false;
try {
  const [[versionRow]] = await db.query("SELECT VERSION() AS version");
  console.log(`MySQL responded: ${String(versionRow.version)}`);
  const schema = readFileSync(
    new URL("../db/migrations/001_foundation.sql", import.meta.url),
    "utf8",
  );
  const baseTables = [...schema.matchAll(/CREATE TABLE ([a-z_]+) \(/g)].map((m) => m[1]);
  const expected = [...baseTables, "auth_rate_limits", "schema_migrations"];
  const [tables] = await db.execute(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?",
    [DB_NAME],
  );
  const available = new Set(tables.map((row) => row.TABLE_NAME));
  for (const name of expected) {
    if (!available.has(name))
      throw new Error(`Missing table ${name}. Run migrations in the isolated test DB first.`);
  }
  console.log(`Required tables present: ${expected.length}`);
  const pool = getPool();
  try {
    const [[ping]] = await pool.execute("SELECT 1 AS ok");
    if (Number(ping.ok) !== 1) throw new Error("Connection pool SELECT 1 failed");
    console.log("MySQL connection pool: PASS");
  } finally {
    await pool.end();
  }
  const email = `verify-${randomUUID()}@example.invalid`;
  const hash = await hashPassword("not-a-real-password-for-db-verification");
  const sessionHash = sessionTokenHash(newSessionToken());
  await db.beginTransaction();
  inTransaction = true;
  const [result] = await db.execute(
    "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
    [email, hash, "individual"],
  );
  const userId = String(result.insertId);
  await db.execute("INSERT INTO individual_profiles (user_id, display_name) VALUES (?, ?)", [
    userId,
    "Ø¢Ø²Ù…Ø§ÛŒØ´ Ø§ÛŒÙ…Ù†",
  ]);
  await db.execute(
    "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 1 HOUR))",
    [userId, sessionHash],
  );
  const [[user]] = await db.execute("SELECT role, email FROM users WHERE id = ?", [userId]);
  if (user.role !== "individual" || user.email !== email) throw new Error("Inserted user mismatch");
  const [[session]] = await db.execute(
    "SELECT COUNT(*) AS active FROM sessions WHERE user_id = ? AND token_hash = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(3)",
    [userId, sessionHash],
  );
  if (session.active !== 1) throw new Error("Session was not readable");
  await db.execute("UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ?", [userId]);
  const [[revoked]] = await db.execute(
    "SELECT COUNT(*) AS active FROM sessions WHERE user_id = ? AND revoked_at IS NULL",
    [userId],
  );
  if (revoked.active !== 0) throw new Error("Revoked session is active");
  await db.rollback();
  inTransaction = false;
  const [[postRollback]] = await db.execute("SELECT COUNT(*) AS total FROM users WHERE email = ?", [
    email,
  ]);
  if (postRollback.total !== 0) throw new Error("Rollback failed; test user remains");
  console.log("Read/write, profile, session validity/revocation and rollback: PASS");
} finally {
  if (inTransaction) await db.rollback();
  await db.end();
}
