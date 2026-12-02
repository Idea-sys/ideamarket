import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateIdeaImage, MAX_IDEA_IMAGE_BYTES } from "../../src/server/idea-image-policy.ts";
import {
  isSameOriginRequest,
  readLimitedBody,
  MAX_IDEA_REQUEST_BYTES,
} from "../../src/server/idea-upload-policy.ts";
import { splitStatements } from "../../scripts/migrate.mjs";

const read = (filename: string) => readFileSync(filename, "utf8");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WDv8ioAAAAASUVORK5CYII=",
  "base64",
);

describe("phase 2 idea submission: independent checks (not MySQL E2E)", () => {
  it("accepts a valid small PNG and returns validated MIME", () => {
    const actual = validateIdeaImage(png, "image/png");
    assert.equal(actual.mimeType, "image/png");
    assert.equal(actual.extension, "png");
    assert.deepEqual(actual.bytes, png);
  });
  it("rejects incorrect MIME, unknown type, and empty images", () => {
    assert.throws(() => validateIdeaImage(png, "image/jpeg"));
    assert.throws(() => validateIdeaImage(png, "text/html"));
    assert.throws(() => validateIdeaImage(Buffer.alloc(0), "image/png"));
  });
  it("rejects a file larger than 2 MiB", () => {
    assert.equal(MAX_IDEA_IMAGE_BYTES, 2 * 1024 * 1024);
    assert.throws(() => validateIdeaImage(Buffer.alloc(MAX_IDEA_IMAGE_BYTES + 1), "image/png"));
  });
  it("checks same-origin requests and rejects cross-origin and missing origin metadata", () => {
    assert.equal(
      isSameOriginRequest(
        "https://example.test/api/idea-submissions",
        "https://example.test",
        null,
      ),
      true,
    );
    assert.equal(
      isSameOriginRequest("https://example.test/api/idea-submissions", "https://evil.test", null),
      false,
    );
    assert.equal(
      isSameOriginRequest(
        "https://example.test/api/idea-submissions",
        null,
        "https://example.test/dashboard",
      ),
      true,
    );
    assert.equal(
      isSameOriginRequest("https://example.test/api/idea-submissions", null, null),
      false,
    );
  });
  it("bounds request streams before parsing multipart content", async () => {
    assert.equal(MAX_IDEA_REQUEST_BYTES, 2_500_000);
    const good = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]));
        controller.close();
      },
    });
    assert.deepEqual(await readLimitedBody(good, 3), new Uint8Array([1, 2, 3]));
    const tooBig = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3, 4]));
        controller.close();
      },
    });
    await assert.rejects(readLimitedBody(tooBig, 3));
  });
  it("parses a size-bounded multipart request in standard Node.js", async () => {
    const form = new FormData();
    form.set("title", "Test idea");
    form.set("image", new File([png], "sample.png", { type: "image/png" }));
    const original = new Request("http://localhost:3000/api/idea-submissions", {
      method: "POST",
      body: form,
    });
    const body = await readLimitedBody(original.body);
    const parsed = await new Request(original.url, {
      method: "POST",
      headers: { "content-type": original.headers.get("content-type")! },
      body,
    }).formData();
    const file = parsed.get("image");
    assert.ok(file instanceof File);
    assert.equal(parsed.get("title"), "Test idea");
    assert.equal(file.type, "image/png");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
  });
  it("creates a pending idea only for individuals after ownership confirmation", () => {
    const code = read("src/server/idea-create.server.ts");
    assert.match(code, /const user = await loadSessionUser\(\)/);
    assert.match(code, /user\.role !== "individual"/);
    assert.match(code, /ownershipConfirmed: z\.literal\(true\)/);
    assert.match(
      code,
      /\[user\.id, data\.data\.title, data\.data\.description, data\.data\.categoryId\]/,
    );
    assert.match(code, /'pending'/);
    assert.match(code, /ownership_confirmed/);
    assert.match(code, /await connection\.beginTransaction\(\)/);
    assert.match(code, /await connection\.rollback\(\)/);
    assert.match(code, /connection\.release\(\)/);
    assert.doesNotMatch(
      code.slice(code.indexOf("const dataSchema"), code.indexOf("export async function")),
      /userId/,
    );
  });
  it("limits public reads to approved ideas and owner-scopes private reads and images", () => {
    const fn = read("src/server/ideas.functions.ts");
    const api = read("src/routes/api.idea-image.$id.ts");
    assert.match(fn, /i\.status = 'approved'/);
    assert.match(fn, /i\.user_id = \?/);
    assert.match(api, /i\.status = 'approved' OR i\.user_id = \?/);
    assert.match(api, /Cache-Control": "private, no-store"/);
    assert.match(api, /X-Content-Type-Options": "nosniff"/);
    assert.match(read(".gitignore"), /^\/var\/$/m);
  });
  it("keeps session SQL only in server-only code, never as a public auth export", () => {
    const auth = read("src/server/auth.functions.ts");
    const session = read("src/server/auth-session.server.ts");
    const ideas = read("src/server/ideas.functions.ts");
    assert.doesNotMatch(auth, /export\s+(?:async\s+)?function\s+loadSessionUser/);
    assert.match(session, /export async function loadSessionUser/);
    assert.match(session, /import \{ getPool \} from "\.\/db\.server"/);
    assert.match(session, /const cookieName = process\.env\["NODE_ENV"\] === "production"/);
    assert.match(auth, /const cookieName = process\.env\["NODE_ENV"\] === "production"/);
    assert.match(auth, /await import\("\.\/auth-session\.server"\)/);
    assert.match(ideas, /await import\("\.\/auth-session\.server"\)/);
    assert.doesNotMatch(ideas, /import \{ loadSessionUser \} from "\.\/auth\.functions"/);
    assert.match(read("src/server/idea-create.server.ts"), /from "\.\/auth-session\.server"/);
    assert.match(
      read("src/routes/api.idea-image.$id.ts"),
      /import\("@\/server\/auth-session\.server"\)/,
    );
    assert.match(
      read("src/routes/api.idea-submissions.ts"),
      /import\("@\/server\/auth-session\.server"\)/,
    );
  });
  it("adds default categories non-destructively without overwriting existing slugs", () => {
    const statements = splitStatements(read("db/migrations/003_default_categories.sql"));
    assert.equal(statements.length, 6);
    for (const statement of statements) {
      assert.match(statement, /INSERT INTO categories/);
      assert.match(statement, /WHERE NOT EXISTS/);
      assert.doesNotMatch(statement, /\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i);
    }
  });
});
