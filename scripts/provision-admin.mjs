// Server-only one-time admin provisioning. No admin self-registration exists.
// Run on a secure terminal: npm run db:provision-admin
import { createConnection } from "mysql2/promise";
import { createInterface } from "node:readline/promises";
import { hashPassword, normalizeEmail } from "../src/server/security.ts";

async function readHiddenPassword() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error(
      "Run provisioning from an interactive terminal; passwords are never accepted in command arguments.",
    );
  }
  process.stdout.write("New admin password (minimum 12 characters): ");
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let password = "";
    const onData = (chunk) => {
      const data = chunk.toString("utf8");
      for (const char of data) {
        if (char === "\r" || char === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(password);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          reject(new Error("Cancelled"));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          password = password.slice(0, -1);
          continue;
        }
        password += char;
      }
    };
    const cleanup = () => {
      process.stdin.off("data", onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  if (!DB_HOST || !DB_USER || DB_PASSWORD === undefined || !DB_NAME)
    throw new Error("Configure MySQL in .env first");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const email = normalizeEmail(await rl.question("Admin email: "));
  rl.close();
  const password = await readHiddenPassword();
  if (password.length < 12) throw new Error("Admin password must have at least 12 characters");
  const passwordHash = await hashPassword(password);
  const connection = await createConnection({
    host: DB_HOST,
    port: Number(DB_PORT || 3306),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    connectTimeout: 10_000,
    timezone: "Z",
  });
  try {
    await connection.beginTransaction();
    const [existing] = await connection.execute("SELECT id FROM users WHERE email = ? FOR UPDATE", [
      email,
    ]);
    if (existing.length)
      throw new Error("An account with this email already exists; provisioning did not modify it.");
    const [result] = await connection.execute(
      "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
      [email, passwordHash, "admin"],
    );
    await connection.execute(
      "INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id) VALUES (?, ?, ?, ?)",
      [result.insertId, "provision", "user", String(result.insertId)],
    );
    await connection.commit();
    console.log("Admin account created. No password was stored in plaintext.");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
