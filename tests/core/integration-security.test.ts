import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hardenHttpResponse } from "../../src/lib/http-security.ts";

const read = (path: string) => readFileSync(path, "utf8");

describe("phase 7B integration and security (isolated; not MySQL E2E)", () => {
  it("preserves streaming responses, cookies, status and existing cache controls", async () => {
    const original = new Response("private", {
      status: 201,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "set-cookie": "im_session=opaque; Path=/; HttpOnly; SameSite=Lax",
      },
    });
    const hardened = hardenHttpResponse(original, "http://localhost:3000/private", false);
    assert.equal(hardened.status, 201);
    assert.equal(await hardened.text(), "private");
    assert.equal(hardened.headers.get("set-cookie"), original.headers.get("set-cookie"));
    assert.equal(hardened.headers.get("cache-control"), "private, no-store");
    assert.equal(hardened.headers.get("x-frame-options"), "DENY");
    assert.equal(hardened.headers.get("x-content-type-options"), "nosniff");
    assert.equal(hardened.headers.get("referrer-policy"), "no-referrer");
    assert.match(hardened.headers.get("permissions-policy") ?? "", /camera=\(\)/);
    assert.equal(hardened.headers.get("strict-transport-security"), null);
  });

  it("adds HSTS only for HTTPS production, leaves explicit image cache unchanged", () => {
    const imageResponse = new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=10" },
    });
    const hardened = hardenHttpResponse(
      imageResponse,
      "https://example.test/api/idea-image/1",
      true,
    );
    assert.equal(hardened.headers.get("cache-control"), "private, max-age=10");
    assert.equal(hardened.headers.get("strict-transport-security"), "max-age=31536000");
    assert.equal(
      hardenHttpResponse(new Response("x"), "http://example.test/", true).headers.get(
        "strict-transport-security",
      ),
      null,
    );
  });

  it("applies the hardening wrapper both to normal routes and to fatal errors", () => {
    const src = read("src/server.ts");
    assert.match(src, /hardenHttpResponse\(\s*await normalizeCatastrophicSsrResponse\(response\)/);
    assert.match(src, /return hardenHttpResponse\(\s*new Response\(renderErrorPage\(\)/);
  });

  it("guards all interaction writes against concurrent moderation of an idea", () => {
    const src = read("src/server/idea-interactions.server.ts");
    assert.match(src, /async function lockApprovedIdeaForWrite\(/);
    assert.match(src, /i\.status = 'approved' LIMIT 1 FOR SHARE OF i/);
    assert.ok(
      (src.match(/await lockApprovedIdeaForWrite\(connection, ideaId,/g) ?? []).length >= 3,
    );
    assert.match(
      src,
      /await connection\.beginTransaction\(\);\s*await lockApprovedIdeaForWrite\(connection, ideaId, user\.id, false\)/,
    );
    assert.match(src, /await lockApprovedIdeaForWrite\(connection, ideaId, user\.id, true\)/);
  });

  it("counts only public saved ideas belonging to active owners against business quota", () => {
    const src = read("src/server/idea-interactions.server.ts");
    assert.match(
      src,
      /FROM saved_ideas AS saved\s+JOIN ideas AS i ON i\.id = saved\.idea_id AND i\.status = 'approved'/,
    );
    assert.match(src, /JOIN users AS owner ON owner\.id = i\.user_id AND owner\.status = 'active'/);
    assert.match(src, /WHERE saved\.user_id = \?/);
    const ownerView = read("src/server/ideas.functions.ts");
    assert.match(
      ownerView,
      /JOIN saved_ideas AS saved ON saved\.idea_id = i\.id AND saved\.user_id = \?/,
    );
  });

  it("offers a non-destructive read-only test database audit with a hard safety guard", () => {
    const src = read("scripts/audit-readonly.mjs");
    assert.match(src, /\(\?:\^test_\|_test\$\)/);
    assert.match(src, /START TRANSACTION READ ONLY/);
    assert.match(src, /await db\.query\(["']ROLLBACK["']\)/);
    assert.doesNotMatch(
      src,
      /db\.(execute|query)\(['`"](?:INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER|CREATE)/i,
    );
    assert.match(src, /pay\.status = 'verified'/);
  });
});
