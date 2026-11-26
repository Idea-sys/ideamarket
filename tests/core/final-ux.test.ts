import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paginationPages } from "../../src/lib/pagination.ts";

const read = (name: string) => readFileSync(name, "utf8");

describe("final quality pass (structural and isolated, not browser E2E)", () => {
  it("bounds pagination for large result sets and preserves first/last/current", () => {
    for (const p of [1, 2, 30, 500, 999, 1000]) {
      const pages = paginationPages(p, 1000);
      assert.ok(pages.length <= 7);
      assert.equal(pages[0], 1);
      assert.equal(pages.at(-1), 1000);
      assert.ok(pages.includes(p));
    }
    assert.deepEqual(paginationPages(1, 0), []);
  });
  it("uses real idea data only and gives filters accessible selection state", () => {
    const ui = read("src/components/im/ui.tsx");
    assert.doesNotMatch(ui, /from "@\/data\/sample"/);
    assert.match(ui, /aria-pressed=\{value === null\}/);
    assert.match(ui, /aria-pressed=\{value === Number\(c\.id\)\}/);
    assert.match(ui, /paginationPages\(page, total\)/);
  });
  it("keeps category selection in route search and not in stale local component state", () => {
    const route = read("src/routes/ideas.index.tsx");
    assert.match(route, /const category = cat \?\? null/);
    assert.match(route, /navigate\(\{\s*to: "\/ideas",\s*search:/);
    assert.doesNotMatch(route, /setCategory\(/);
  });
  it("does not claim fake contact info, mock data, or real gateway availability", () => {
    const shell = read("src/components/im/Layout.tsx");
    const home = read("src/routes/index.tsx");
    const recovery = read("src/routes/forgot-password.tsx");
    assert.doesNotMatch(shell, /info@ideamarket\.ir|im-proto-note|آمار هنوز نمایشی/);
    assert.doesNotMatch(home, /ارتباط مستقیم با ایده‌پرداز/);
    assert.match(recovery, /ارسال نمی‌شود/);
    assert.doesNotMatch(recovery, /setSent\(|new FormData/);
  });
  it("has a Persian recovery path for page errors and keyboard-visible navigation", () => {
    assert.match(read("src/routes/__root.tsx"), /بارگذاری صفحه انجام نشد/);
    assert.match(read("src/components/im/Layout.tsx"), /onClick=\{\(\) => setOpen\(false\)\}/);
    assert.match(read("src/styles.css"), /prefers-reduced-motion/);
  });
});
