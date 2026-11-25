import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authRateLimitKey, AUTH_WINDOW_MS } from "../../src/server/rate-limit-key.ts";

const read = (name: string) => readFileSync(name, "utf8");

describe("authentication hardening - isolated tests / structural checks (not E2E)", () => {
  it("uses distinct fixed windows and private 32-byte database keys", () => {
    const a = authRateLimitKey("login", "test@example.com", AUTH_WINDOW_MS - 1);
    const b = authRateLimitKey("login", "test@example.com", AUTH_WINDOW_MS - 100);
    const later = authRateLimitKey("login", "test@example.com", AUTH_WINDOW_MS);
    const signup = authRateLimitKey("register", "test@example.com", AUTH_WINDOW_MS - 1);
    const other = authRateLimitKey("login", "other@example.com", AUTH_WINDOW_MS - 1);
    assert.equal(a.length, 32);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, later);
    assert.notDeepEqual(a, signup);
    assert.notDeepEqual(a, other);
    assert.ok(!a.toString("hex").includes("test@example.com"));
  });
  it("rejects an invalid action or time", () => {
    assert.throws(() => authRateLimitKey("reset" as "login", "test@example.com"));
    assert.throws(() => authRateLimitKey("login", "test@example.com", -1));
    assert.throws(() => authRateLimitKey("login", ""));
  });
  it("checks attempts before password verification and before expensive registration hashing", () => {
    const source = read("src/server/auth.functions.ts");
    assert.ok(
      source.indexOf('checkAuthRateLimit("register", email)') <
        source.indexOf("const passwordHash"),
    );
    assert.ok(
      source.indexOf('checkAuthRateLimit("login", email)') <
        source.indexOf("const [rows] =", source.indexOf("loginUserFn")),
    );
    assert.match(
      read("src/server/rate-limit.server.ts"),
      /ON DUPLICATE KEY UPDATE attempts = attempts \+ 1/,
    );
  });
  it("stores only hashes of random tokens, checks expiry and revocation, and deletes cookie on logout", () => {
    const source = read("src/server/auth.functions.ts");
    const session = read("src/server/auth-session.server.ts");
    assert.match(session, /s\.expires_at > UTC_TIMESTAMP\(3\)/);
    assert.match(session, /s\.revoked_at IS NULL/);
    assert.match(session, /sessionTokenHash\(token\)/);
    assert.match(source, /httpOnly: true/);
    assert.match(source, /secure: process\.env\["NODE_ENV"\] === "production"/);
    assert.match(source, /sameSite: "lax"/);
    assert.match(source, /finally \{[\s\S]*deleteCookie\(cookieName, cookieOptions\)/);
  });
  it("remember-me controls both the cookie lifetime and the database session lifetime", () => {
    const source = read("src/server/auth.functions.ts");
    const login = read("src/routes/login.tsx");
    assert.match(source, /data\.rememberMe/);
    assert.match(source, /REMEMBERED_SESSION_SECONDS/);
    assert.match(source, /DEFAULT_SESSION_SECONDS/);
    assert.match(login, /rememberMe: f\.get\("rememberMe"\) === "on"/);
  });
  it("loads the explicit CSRF middleware for server functions", () => {
    assert.match(read("src/start.ts"), /createCsrfMiddleware/);
    assert.match(read("src/start.ts"), /ctx\.handlerType === "serverFn"/);
  });
});
