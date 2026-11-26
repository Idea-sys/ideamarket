import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateSmokeBaseUrl,
  validateSmokeResponse,
  fetchLocal,
  SMOKE_PATHS,
} from "../../scripts/release-smoke.mjs";
import { validateReleaseConfiguration } from "../../scripts/release-preflight.mjs";

const headers = new Headers({
  "content-type": "text/html; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cache-control": "private, no-store",
});
const html = '<!doctype html><html lang="fa" dir="rtl"><head></head><body></body></html>';
const env = {
  DB_NAME: "ideamarket_test",
  DB_HOST: "127.0.0.1",
  DB_USER: "ideamarket",
  DB_PASSWORD: "",
  DB_PORT: "3306",
  PORT: "3000",
};

describe("phase 7C release readiness (isolated; never starts server or touches MySQL)", () => {
  it("limits HTTP smoke tests to local web servers without credentials", () => {
    assert.equal(validateSmokeBaseUrl("http://localhost:3000/").hostname, "localhost");
    assert.equal(validateSmokeBaseUrl("http://127.0.0.1:3000/").hostname, "127.0.0.1");
    for (const bad of [
      "https://ideamarket.example/",
      "http://user:pass@localhost:3000/",
      "file:///tmp",
      "http://localhost:3000/admin",
      "http://localhost:3000/?token=1",
    ]) {
      assert.throws(() => validateSmokeBaseUrl(bad));
    }
    assert.deepEqual(SMOKE_PATHS, ["/", "/ideas", "/pricing", "/login", "/register"]);
  });

  it("never follows a local server redirect to a remote URL", async () => {
    const base = validateSmokeBaseUrl("http://localhost:3000/");
    const seen: string[] = [];
    const requester = async (target: URL) => {
      seen.push(target.pathname);
      if (target.pathname === "/local") {
        return new Response(null, { status: 302, headers: { location: "/ok" } });
      }
      if (target.pathname === "/remote") {
        return new Response(null, { status: 302, headers: { location: "https://example.com/" } });
      }
      return new Response(html, { status: 200, headers });
    };
    assert.equal((await fetchLocal(base, "/local", requester)).status, 200);
    await assert.rejects(fetchLocal(base, "/remote", requester), /outside the local origin/);
    assert.deepEqual(seen, ["/local", "/ok", "/remote"]);
  });

  it("checks response headers, RTL language and correct HTML status", () => {
    assert.deepEqual(validateSmokeResponse("/", 200, headers, html).issues, []);
    assert.ok(validateSmokeResponse("/", 500, headers, html).issues.length > 0);
    assert.ok(validateSmokeResponse("/", 200, new Headers(), html).issues.length > 0);
    assert.ok(validateSmokeResponse("/", 200, headers, '<html lang="en">').issues.length > 0);
  });

  it("requires explicit test DB and production build without exposing secrets", () => {
    assert.deepEqual(validateReleaseConfiguration(env, "test", "/tmp/ideamarket", true), []);
    assert.ok(
      validateReleaseConfiguration(
        { ...env, DB_NAME: "ideamarket" },
        "test",
        "/tmp/ideamarket",
        true,
      ).length > 0,
    );
    assert.ok(validateReleaseConfiguration(env, "production", "/tmp/ideamarket", true).length > 0);
    assert.deepEqual(
      validateReleaseConfiguration(
        { ...env, DB_NAME: "ideamarket" },
        "production",
        "/tmp/ideamarket",
        true,
      ),
      [],
    );
    assert.ok(validateReleaseConfiguration(env, "test", "/tmp/ideamarket", false).length > 0);
  });

  it("rejects exposed image directories and invalid port configuration", () => {
    assert.ok(
      validateReleaseConfiguration(
        { ...env, IDEA_UPLOAD_DIR: "public/idea-images" },
        "test",
        "/tmp/ideamarket",
        true,
      ).some((x: string) => x.includes("uploads")),
    );
    assert.ok(
      validateReleaseConfiguration(
        { ...env, DB_PORT: "3306; DROP TABLE users" },
        "test",
        "/tmp/ideamarket",
        true,
      ).some((x: string) => x.includes("DB_PORT")),
    );
    assert.ok(
      validateReleaseConfiguration({ ...env, PORT: "0" }, "test", "/tmp/ideamarket", true).some(
        (x: string) => x.includes("PORT"),
      ),
    );
  });
});
