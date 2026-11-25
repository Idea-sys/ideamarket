// Run: npm run db:migrate (with .env or exported DB_* variables)
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function splitStatements(sql) {
  // Project migrations do not use stored procedures / custom DELIMITER syntax.
  return sql
    .split(/;\s*(?:\r?\n|$)/g)
    .map((s) => s.trim())
    .filter((s) => s && !/^--[^\n]*$/.test(s));
}

async function main() {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined || !DB_NAME)
    throw new Error("DB_* variables are required.");
  const { createConnection } = await import("mysql2/promise");
  const db = await createConnection({
    host: DB_HOST,
    port: Number(DB_PORT || 3306),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: "utf8mb4",
    timezone: "Z",
    multipleStatements: false,
    connectTimeout: 10_000,
  });
  let locked = false;
  try {
    const [lockRows] = await db.query("SELECT GET_LOCK(?, 30) AS acquired", [
      "ideamarket_schema_migrations",
    ]);
    locked = lockRows[0]?.acquired === 1;
    if (!locked) throw new Error("Could not acquire MySQL migration lock");
    await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(180) NOT NULL PRIMARY KEY,
      sha256 CHAR(64) NOT NULL,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    const folder = resolve("db/migrations");
    for (const filename of (await readdir(folder))
      .filter((n) => /^\d+_[a-z\d_-]+\.sql$/.test(n))
      .sort()) {
      const sql = await readFile(resolve(folder, filename), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const [rows] = await db.execute("SELECT sha256 FROM schema_migrations WHERE filename = ?", [
        filename,
      ]);
      if (rows.length) {
        if (rows[0].sha256 !== checksum)
          throw new Error(`Migration modified after being applied: ${filename}`);
        console.log(`Already applied: ${filename}`);
        continue;
      }
      // MySQL DDL auto-commits. Do not silently resume a partial migration:
      // a table that exists without a matching recorded migration is ambiguous.
      const tableNames = [...sql.matchAll(/CREATE TABLE ([a-z_][a-z_0-9]*)\s*\(/gi)].map(
        (match) => match[1],
      );
      if (tableNames.length) {
        const [existing] = await db.query(
          `SELECT TABLE_NAME FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${tableNames.map(() => "?").join(", ")})`,
          [DB_NAME, ...tableNames],
        );
        if (existing.length) {
          throw new Error(
            `Migration ${filename} cannot safely run: untracked tables already exist. Investigate manually; no tables were deleted.`,
          );
        }
      }
      // A failed migration may create some tables; investigate rather than auto-drop.
      for (const statement of splitStatements(sql)) await db.query(statement);
      await db.execute("INSERT INTO schema_migrations (filename, sha256) VALUES (?, ?)", [
        filename,
        checksum,
      ]);
      console.log(`Applied: ${filename}`);
    }
  } finally {
    try {
      if (locked) await db.query("SELECT RELEASE_LOCK(?)", ["ideamarket_schema_migrations"]);
    } finally {
      await db.end();
    }
  }
}

// When imported by tests, do not connect to MySQL.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
