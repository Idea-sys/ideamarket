/**
 * Phase 7C: non-destructive configuration and build artifact preflight.
 * Checks only local configuration; it does not connect to MySQL or modify files.
 * Modes: test (ideamarket_test), production (explicit non-test database).
 */
import { existsSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

function inside(root, candidate) {
  const rel = relative(resolve(root), resolve(candidate));
  return (
    rel === "" ||
    (rel !== ".." &&
      !rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) &&
      !isAbsolute(rel))
  );
}

export function validateReleaseConfiguration(env, mode, workingDirectory, outputExists) {
  const errors = [];
  if (mode !== "test" && mode !== "production") errors.push("Mode must be test or production");
  const required = ["DB_HOST", "DB_USER", "DB_NAME"];
  for (const key of required) if (!env[key]?.trim()) errors.push(`${key} is missing`);
  if (env["DB_PASSWORD"] === undefined) errors.push("DB_PASSWORD is missing");
  const db = env["DB_NAME"] ?? "";
  const testName = /(?:^test_|_test$)/.test(db);
  if (mode === "test" && !testName) errors.push("Test mode requires DB_NAME=test_* or *_test");
  if (mode === "production" && testName)
    errors.push("Production mode must not point to a test database");
  for (const [name, minimum, maximum] of [
    ["DB_PORT", 1, 65535],
    ["PORT", 1, 65535],
    ["DB_CONNECTION_LIMIT", 1, 100],
  ]) {
    const raw = env[name];
    if (
      raw !== undefined &&
      (!/^\d+$/.test(raw) || Number(raw) < minimum || Number(raw) > maximum)
    ) {
      errors.push(`${name} is invalid`);
    }
  }
  const privateDir = resolve(workingDirectory, env["IDEA_UPLOAD_DIR"] || "var/idea-images");
  if (
    inside(resolve(workingDirectory, "public"), privateDir) ||
    inside(resolve(workingDirectory, ".output/public"), privateDir)
  ) {
    errors.push("Private uploads directory must not be inside public assets");
  }
  if (!outputExists) errors.push("Production build missing: run bun run build");
  return errors;
}

export function runReleasePreflight(
  mode = "test",
  env = process.env,
  workingDirectory = process.cwd(),
) {
  const outputExists = existsSync(resolve(workingDirectory, ".output/server/index.mjs"));
  const errors = validateReleaseConfiguration(env, mode, workingDirectory, outputExists);
  if (errors.length) {
    for (const issue of errors) console.error(`FAIL: ${issue}`);
    throw new Error(`${errors.length} release configuration issues found; no files/data changed.`);
  }
  console.log(
    `PHASE7C ${mode.toUpperCase()} PREFLIGHT PASSED (config + build only, no DB connection)`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runReleasePreflight(process.argv[2] || "test");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
