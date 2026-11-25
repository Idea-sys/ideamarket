import mysql, { type Pool } from "mysql2/promise";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (pool) return pool;
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined || !DB_NAME) {
    throw new Error(
      "MySQL configuration is missing. Set DB_HOST, DB_USER, DB_PASSWORD and DB_NAME.",
    );
  }
  const port = Number(DB_PORT || "3306");
  const connectionLimit = Number(process.env["DB_CONNECTION_LIMIT"] || "10");
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !Number.isInteger(connectionLimit) ||
    connectionLimit < 1
  ) {
    throw new Error("Invalid MySQL connection settings");
  }
  pool = mysql.createPool({
    host: DB_HOST,
    port,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: "utf8mb4",
    timezone: "Z",
    connectionLimit,
    connectTimeout: 10_000,
    waitForConnections: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
    multipleStatements: false,
  });
  return pool;
}
