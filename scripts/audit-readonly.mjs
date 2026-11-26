/**
 * Phase 7B integration audit: only SELECT queries inside a read-only transaction.
 * Usage (PowerShell): $env:DB_NAME='ideamarket_test'; node --env-file-if-exists=.env scripts/audit-readonly.mjs
 * NEVER point this tool at the live IdeaMarket database.
 */
const { DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD, DB_NAME } = process.env;
if (!DB_NAME || !/(?:^test_|_test$)/.test(DB_NAME)) {
  throw new Error(
    "Read-only audit is limited to explicitly named test databases (test_* or *_test).",
  );
}
if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined) {
  throw new Error("DB_HOST, DB_USER and DB_PASSWORD must be configured.");
}

const { createConnection } = await import("mysql2/promise");
const db = await createConnection({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  charset: "utf8mb4",
  timezone: "Z",
  multipleStatements: false,
  connectTimeout: 10_000,
});
let started = false;
try {
  await db.query("START TRANSACTION READ ONLY");
  started = true;
  const [tables] = await db.execute(
    `SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
    [DB_NAME],
  );
  const tableNames = new Set(tables.map((row) => row.name));
  const required = [
    "users",
    "ideas",
    "comments",
    "saved_ideas",
    "reports",
    "subscriptions",
    "subscription_plans",
    "payments",
    "admin_audit_logs",
    "schema_migrations",
  ];
  const missing = required.filter((name) => !tableNames.has(name));
  if (missing.length) throw new Error(`Missing required tables: ${missing.join(", ")}`);

  const [migrations] = await db.query("SELECT filename FROM schema_migrations");
  const applied = new Set(migrations.map((row) => row.filename));
  for (const name of [
    "001_foundation.sql",
    "002_auth_rate_limits.sql",
    "003_default_categories.sql",
    "004_subscription_catalog.sql",
  ]) {
    if (!applied.has(name)) throw new Error(`Missing migration record: ${name}`);
  }

  const checks = [
    {
      label: "Multiple one-time trials for one business",
      sql: `SELECT COUNT(*) AS total FROM (
        SELECT s.business_user_id FROM subscriptions AS s
          JOIN subscription_plans AS p ON p.id = s.plan_id
         WHERE p.code = 'trial-pro' GROUP BY s.business_user_id HAVING COUNT(*) > 1
       ) AS duplicated`,
    },
    {
      label: "Multiple pending subscriptions for one business",
      sql: `SELECT COUNT(*) AS total FROM (
        SELECT business_user_id FROM subscriptions
         WHERE status = 'pending' GROUP BY business_user_id HAVING COUNT(*) > 1
       ) AS duplicated`,
    },
    {
      label: "Active paid subscription without verified matching payment (data consistency)",
      sql: `SELECT COUNT(*) AS total FROM subscriptions AS s
        JOIN subscription_plans AS p ON p.id = s.plan_id
       WHERE s.status = 'active' AND p.code IN ('pro', 'enterprise')
         AND NOT EXISTS (SELECT 1 FROM payments AS pay
           WHERE pay.subscription_id = s.id AND pay.status = 'verified'
             AND pay.amount = COALESCE(s.quoted_amount, p.amount)
             AND pay.currency = COALESCE(s.quoted_currency, p.currency)
             AND pay.verified_at IS NOT NULL AND pay.provider_reference IS NOT NULL)`,
    },
    {
      label: "Reports without exactly one target",
      sql: `SELECT COUNT(*) AS total FROM reports
            WHERE (idea_id IS NULL AND comment_id IS NULL)
               OR (idea_id IS NOT NULL AND comment_id IS NOT NULL)`,
    },
  ];

  let failed = 0;
  for (const check of checks) {
    const [rows] = await db.query(check.sql);
    const total = Number(rows[0]?.total ?? NaN);
    if (!Number.isSafeInteger(total)) throw new Error(`Invalid count for ${check.label}`);
    console.log(`${total === 0 ? "PASS" : "REVIEW"}: ${check.label}: ${total}`);
    if (total > 0) failed++;
  }

  const [snapshot] = await db.query(`SELECT
    (SELECT COUNT(*) FROM ideas WHERE status = 'approved') AS public_ideas,
    (SELECT COUNT(*) FROM reports WHERE status = 'open') AS open_reports,
    (SELECT COUNT(*) FROM subscriptions WHERE status = 'pending') AS pending_subscriptions,
    (SELECT COUNT(*) FROM saved_ideas AS si JOIN ideas AS i ON i.id = si.idea_id
      WHERE i.status <> 'approved') AS nonpublic_saves`);
  console.log(
    "Snapshot (counts only; nonpublic saves are retained but NOT visible or quota-counted):",
    snapshot[0],
  );
  if (failed > 0)
    throw new Error(`${failed} integration consistency checks require review; no data changed.`);
  console.log("PHASE7B READ-ONLY AUDIT PASSED");
} finally {
  try {
    if (started) await db.query("ROLLBACK");
  } finally {
    await db.end();
  }
}
