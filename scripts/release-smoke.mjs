/**
 * Phase 7C: safe, unauthenticated, read-only HTTP smoke checks.
 * It never submits a form, follows login, or sends cookies/credentials.
 * Run against a locally started server using the isolated ideamarket_test DB.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SMOKE_PATHS = Object.freeze(["/", "/ideas", "/pricing", "/login", "/register"]);

export function validateSmokeBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid smoke-test base URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Smoke test requires HTTP(S).");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error(
      "Smoke test is restricted to a local server; remote targets are not supported.",
    );
  }
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Smoke base URL must have no credentials, path, query or fragment.");
  }
  return url;
}

export function validateSmokeResponse(path, status, headers, body) {
  const issues = [];
  if (status !== 200) issues.push(`expected HTTP 200, got ${status}`);
  const contentType = headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("text/html")) issues.push("HTML content type is missing");
  if (headers.get("x-content-type-options")?.toLowerCase() !== "nosniff") {
    issues.push("X-Content-Type-Options is missing or incorrect");
  }
  if (headers.get("x-frame-options")?.toUpperCase() !== "DENY") {
    issues.push("X-Frame-Options is missing or incorrect");
  }
  if (headers.get("referrer-policy") !== "no-referrer") {
    issues.push("Referrer-Policy is missing or incorrect");
  }
  if (!(headers.get("permissions-policy") ?? "").includes("camera=()")) {
    issues.push("Permissions-Policy is missing or incorrect");
  }
  if (!headers.get("cache-control")?.toLowerCase().includes("no-store")) {
    issues.push("No-store caching policy is missing");
  }
  if (!/<html\b[^>]*\blang=["']fa["']/i.test(body)) issues.push("Persian HTML language is missing");
  if (!/<html\b[^>]*\bdir=["']rtl["']/i.test(body)) issues.push("RTL HTML direction is missing");
  // Never include the response body in logs (it may contain user content).
  return { path, issues };
}

/** Follow only same-origin redirects. Never let a local server redirect the probe to the internet. */
export async function fetchLocal(base, path, request = fetch) {
  let target = new URL(path, base);
  for (let count = 0; count <= 3; count++) {
    const response = await request(target, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
      headers: { accept: "text/html" },
    });
    if (response.status < 300 || response.status >= 400) return response;
    const location = response.headers.get("location");
    if (!location) return response;
    const next = new URL(location, target);
    await response.body?.cancel();
    if (next.origin !== base.origin || !["http:", "https:"].includes(next.protocol)) {
      throw new Error("HTTP smoke test refused a redirect outside the local origin.");
    }
    target = next;
  }
  throw new Error("Too many local redirects.");
}

export async function runReleaseSmoke(baseUrl = "http://localhost:3000/") {
  const base = validateSmokeBaseUrl(baseUrl);
  let failed = 0;
  for (const path of SMOKE_PATHS) {
    try {
      const response = await fetchLocal(base, path);
      const body = await response.text();
      const { issues } = validateSmokeResponse(path, response.status, response.headers, body);
      if (issues.length) {
        failed++;
        console.error(`FAIL ${path}: ${issues.join("; ")}`);
      } else {
        console.log(`PASS ${path}: HTML 200, security headers, Persian RTL`);
      }
    } catch (error) {
      failed++;
      console.error(`FAIL ${path}: ${error instanceof Error ? error.name : "request error"}`);
    }
  }
  // Explicitly invalid image identifier: no need to know any private image ID.
  try {
    const response = await fetchLocal(base, "/api/idea-image/0");
    if (response.status !== 404) {
      failed++;
      console.error(`FAIL private image rejection: expected HTTP 404, got ${response.status}`);
    } else {
      console.log("PASS invalid image ID: HTTP 404");
    }
    await response.body?.cancel();
  } catch (error) {
    failed++;
    console.error(
      `FAIL invalid image ID: ${error instanceof Error ? error.name : "request error"}`,
    );
  }
  if (failed > 0)
    throw new Error(`${failed} release smoke checks failed. No application data changed.`);
  console.log("PHASE7C LOCAL HTTP SMOKE PASSED");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runReleaseSmoke(process.argv[2] || "http://localhost:3000/").catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
