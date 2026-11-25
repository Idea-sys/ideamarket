import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  validatePublicRole,
  newSessionToken,
  sessionTokenHash,
  normalizeEmail,
} from "../../src/server/security.ts";

describe("security primitives", () => {
  it("never allows public admin registration", () => {
    assert.equal(validatePublicRole("individual"), "individual");
    assert.equal(validatePublicRole("business"), "business");
    for (const role of ["admin", "Admin", "owner", "", null, 1]) {
      assert.throws(() => validatePublicRole(role));
    }
  });
  it("normalizes email and rejects malformed emails", () => {
    assert.equal(normalizeEmail("  Person@Example.com  "), "person@example.com");
    assert.throws(() => normalizeEmail("not-an-email"));
  });
  it("hashes and verifies passwords without storing plaintext", async () => {
    const hash = await hashPassword("secure-password-901");
    assert.match(hash, /^scrypt\$16384\$/);
    assert.ok(!hash.includes("secure-password-901"));
    assert.equal(await verifyPassword("secure-password-901", hash), true);
    assert.equal(await verifyPassword("wrong-password", hash), false);
    assert.equal(await verifyPassword("secure-password-901", "broken"), false);
    assert.notEqual(hash, await hashPassword("secure-password-901"));
    await assert.rejects(hashPassword("short"));
  });
  it("issues high entropy opaque session tokens and stores only hashes", () => {
    const first = newSessionToken();
    const second = newSessionToken();
    assert.match(first, /^[a-f0-9]{64}$/);
    assert.notEqual(first, second);
    const digest = sessionTokenHash(first);
    assert.equal(digest.length, 32);
    assert.notEqual(digest.toString("hex"), first);
    assert.throws(() => sessionTokenHash("invalid"));
  });
});
