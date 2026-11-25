import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

it("independent Node runtime is configured and secrets are excluded", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.match(pkg.scripts.start, /scripts\/start\.mjs/);
  const launcher = readFileSync("scripts/start.mjs", "utf8");
  assert.match(launcher, /\.output\/server\/index\.mjs/);
  assert.match(launcher, /process\.env\.NODE_ENV = ["']production["']/);
  assert.ok(pkg.dependencies.mysql2);
  assert.ok(!pkg.devDependencies["@lovable.dev/vite-tanstack-config"]);
  assert.ok(!pkg.dependencies["@supabase/supabase-js"]);
  assert.match(readFileSync("vite.config.ts", "utf8"), /preset: "node-server"/);
  assert.match(readFileSync(".gitignore", "utf8"), /^\.env$/m);
  // Developers need a local .env for MySQL; the safety condition is exclusion from Git/ZIP, not local absence.
});

it("admin UI requires server side session check", () => {
  const code = readFileSync("src/routes/admin.tsx", "utf8");
  assert.match(code, /beforeLoad: async/);
  assert.match(code, /await getCurrentUserFn\(\)/);
  assert.match(code, /user\?\.role !== "admin"/);
  const nav = readFileSync("src/components/im/Layout.tsx", "utf8");
  assert.ok(!nav.includes('<Link to="/admin">'));
  for (const [route, role] of [
    ["dashboard", "individual"],
    ["business", "business"],
  ]) {
    const protectedCode = readFileSync(`src/routes/${route}.tsx`, "utf8");
    assert.match(protectedCode, /beforeLoad: async/);
    assert.ok(protectedCode.includes(`user?.role !== "${role}"`));
  }
});
