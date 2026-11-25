// Safe to run periodically. Deletes only expired throttling windows.
import mysql from "mysql2/promise";

const { DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD, DB_NAME } = process.env;
if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined || !DB_NAME) {
  throw new Error("DB_HOST, DB_USER, DB_PASSWORD, DB_NAME are required");
}
const db = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  connectTimeout: 10_000,
  timezone: "Z",
});
try {
  const [result] = await db.execute(
    "DELETE FROM auth_rate_limits WHERE expires_at < UTC_TIMESTAMP(3)",
  );
  console.log(`Expired rate-limit windows removed: ${result.affectedRows}`);
} finally {
  await db.end();
}
